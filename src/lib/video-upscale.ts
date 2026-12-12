import { createFile, MP4BoxBuffer } from 'mp4box'

const MODEL = 'black-forest-labs/flux-video-upscale'
const PREFIX = 'data:video/mp4;base64,'

// Price the precise mode from the uploaded clip on the server. Do not trust
// client-supplied durations, dimensions, costs or external media URLs.
export function prepareUpscale(input: { model?: unknown; video?: unknown; upscale_factor?: unknown }) {
  const { model, video, upscale_factor: scale } = input
  if (model !== MODEL || typeof scale !== 'number' || !Number.isFinite(scale) || scale < 1.5 || scale > 3 ||
      typeof video !== 'string' || !video.startsWith(PREFIX) || video.length > PREFIX.length + 4_000_000) {
    throw new Error('Invalid upscale request')
  }
  const bytes = Buffer.from(video.slice(PREFIX.length), 'base64')
  if (bytes.toString('ascii', 4, 8) !== 'ftyp' || bytes.toString('base64') !== video.slice(PREFIX.length)) {
    throw new Error('Invalid MP4')
  }
  const mp4 = createFile(false)
  const buffer = new MP4BoxBuffer(bytes.length)
  new Uint8Array(buffer).set(bytes)
  buffer.fileStart = 0
  mp4.appendBuffer(buffer)
  const info = mp4.getInfo()
  const track = info.videoTracks[0]
  if (!info.hasMoov || info.isFragmented || info.videoTracks.length !== 1 || !track?.video || !track.nb_samples) {
    throw new Error('Expected one video track')
  }
  const width = Math.ceil(Math.max(track.video.width, track.track_width) * scale)
  const height = Math.ceil(Math.max(track.video.height, track.track_height) * scale)
  const seconds = Math.max(info.duration / info.timescale, track.duration / track.timescale,
    track.samples_duration / track.timescale)
  if (![width, height, seconds].every(v => Number.isFinite(v) && v > 0)) throw new Error('Invalid dimensions')
  // OpenRouter FLUX precise mode, USD per output megapixel-second.
  const cost = Math.ceil(width * height * seconds * 35 / 1000) / 1_000_000
  return { body: JSON.stringify({ model, video, upscale_factor: scale }), cost }
}
