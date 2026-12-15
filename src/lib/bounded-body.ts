import { NextResponse } from 'next/server'

const MiB = 1024 * 1024
export const MODEL_REQUEST_LIMIT = 4 * MiB
export const MODEL_RESPONSE_LIMIT = 12 * MiB
export const DATASET_REQUEST_LIMIT = 10 * MiB

export class BodyTooLargeError extends Error {}

export async function readBoundedBody(message: Request | Response, limit: number): Promise<string> {
  return new TextDecoder().decode(await readBoundedBytes(message, limit))
}

export async function readBoundedBytes(message: Request | Response, limit: number): Promise<Uint8Array> {
  const stream = message.body
  if (!stream) return new Uint8Array(0)
  if (Number(message.headers.get('content-length')) > limit) {
    void stream.cancel().catch(() => {})
    throw new BodyTooLargeError()
  }

  const reader = stream.getReader()
  let bytes = new Uint8Array(0)
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const nextSize = size + value.byteLength
      if (nextSize > limit) throw new BodyTooLargeError()
      if (nextSize > bytes.byteLength) {
        const expanded = new Uint8Array(Math.min(limit, Math.max(nextSize, 4096, bytes.byteLength * 2)))
        expanded.set(bytes.subarray(0, size))
        bytes = expanded
      }
      bytes.set(value, size)
      size = nextSize
    }
    return bytes.subarray(0, size)
  } catch (error) {
    void reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}

export function jsonBodyError(error: unknown): Response {
  if (error instanceof BodyTooLargeError) {
    return NextResponse.json({ error: 'Request body is too large.' }, { status: 413 })
  }
  return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
}

const MAX_BUFFERED_REQUESTS = 8
const worker = globalThis as typeof globalThis & { __palamaBufferedRequests?: number }

// Admit work before reading its body. The cap applies to this worker only.
export async function withBufferedRequestSlot(run: () => Promise<Response>): Promise<Response> {
  const active = worker.__palamaBufferedRequests ?? 0
  if (active >= MAX_BUFFERED_REQUESTS) {
    return NextResponse.json({ code: 'gateway_busy', error: 'Palama is busy. Please retry shortly.' }, {
      status: 503,
      headers: { 'Retry-After': '2' },
    })
  }
  worker.__palamaBufferedRequests = active + 1
  try {
    return await run()
  } finally {
    worker.__palamaBufferedRequests = (worker.__palamaBufferedRequests ?? 1) - 1
  }
}
