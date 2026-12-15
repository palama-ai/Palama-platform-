import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import ffmpeg from 'ffmpeg-static'
import { createFile, MP4BoxBuffer } from 'mp4box'

const run = promisify(execFile)
let processing = false

// Derive visual samples from the actual clip on the server. Include both
// endpoints and spread the remaining samples across the whole video track.
export async function videoFrames(bytes: Buffer): Promise<string[]> {
  if (!ffmpeg || processing) throw Error('Moderation unavailable')
  if (bytes.toString('ascii', 4, 8) !== 'ftyp') throw Error('Invalid video')
  processing = true
  let dir: string | undefined
  try {
    const mp4 = createFile(false)
    const buffer = new MP4BoxBuffer(bytes.length)
    new Uint8Array(buffer).set(bytes)
    buffer.fileStart = 0
    mp4.appendBuffer(buffer)
    mp4.flush()
    const info = mp4.getInfo()
    const track = info.videoTracks[0]
    if (info.videoTracks.length !== 1 || !track?.video || !track.nb_samples ||
        track.nb_samples > 18000 || track.video.width * track.video.height > 16777216)
      throw Error('Unsupported video')
    const count = Math.min(12, track.nb_samples)
    const select = Array.from({ length: count }, (_, i) =>
      'eq(n\\,' + Math.round(i * (track.nb_samples - 1) / Math.max(1, count - 1)) + ')').join('+')
    dir = await mkdtemp(join(tmpdir(), 'palama-frames-'))
    await writeFile(join(dir, 'clip.mp4'), bytes, { mode: 0o600 })
    await run(ffmpeg, [
      '-nostdin', '-v', 'error', '-xerror', '-threads', '1', '-filter_threads', '1',
      '-protocol_whitelist', 'file', '-f', 'mov', '-enable_drefs', '0',
      '-max_pixels', '16777216', '-i', 'clip.mp4', '-map', '0:v:0', '-an', '-sn', '-dn',
      '-vf', 'select=' + select + ',scale=640:640:force_original_aspect_ratio=decrease',
      '-vsync', '0', '-frames:v', String(count), '-threads', '1', '-q:v', '3', '%02d.jpg',
    ], { cwd: dir, env: { NODE_ENV: process.env.NODE_ENV }, windowsHide: true,
      timeout: 20000, killSignal: 'SIGKILL', maxBuffer: 65536 })
    const frames: string[] = []
    for (let i = 1; i <= count; i++) {
      const frame = await readFile(join(dir, String(i).padStart(2, '0') + '.jpg'))
      if (frame.length < 4 || frame.readUInt16BE(0) !== 0xffd8) throw Error('Invalid image')
      frames.push('data:image/jpeg;base64,' + frame.toString('base64'))
    }
    return frames
  } finally {
    processing = false
    if (dir) await rm(dir, { recursive: true, force: true })
  }
}
