import { MediaType } from '../../types/workflow'
import { assetKey, type LibraryAsset } from '../../types/media'

export enum VideoModel {
  Seedance25 = 'SEEDANCE_2_5',
  Kling40 = 'KLING_4_0',
}

export enum Duration {
  Auto = 'auto',
}

export type DurationValue = Duration.Auto | number

export enum AspectRatio {
  Adaptive = 'adaptive',
  Landscape = '16:9',
  Portrait = '9:16',
  Classic = '4:3',
  ClassicPortrait = '3:4',
  Square = '1:1',
  Ultrawide = '21:9',
}

export const ASPECT_RATIO_LABEL: Record<AspectRatio, string> = {
  [AspectRatio.Adaptive]: 'Auto',
  [AspectRatio.Landscape]: '16:9',
  [AspectRatio.Portrait]: '9:16',
  [AspectRatio.Classic]: '4:3',
  [AspectRatio.ClassicPortrait]: '3:4',
  [AspectRatio.Square]: '1:1',
  [AspectRatio.Ultrawide]: '21:9',
}

export enum Resolution {
  SD = '480p',
  HD = '720p',
  FullHD = '1080p',
  UHD = '4k',
}

export const RESOLUTION_LABEL: Record<Resolution, string> = {
  [Resolution.SD]: '480p',
  [Resolution.HD]: '720p',
  [Resolution.FullHD]: '1080p',
  [Resolution.UHD]: '4K',
}

export enum DynamicRange {
  Sdr = 'sdr',
  Hdr = 'hdr',
}

export type VideoModelSpec = {
  label: string
  provider: string
  minDuration: number
  maxDuration: number
  aspectRatios: AspectRatio[]
  resolutions: Resolution[]
  defaultResolution: Resolution
  hdrResolutions: Resolution[]
  maxTotal: number
  maxByType: Record<MediaType, number>
  imageContentTypes?: string[]
  minVideoSide?: number
  syncsFaces: boolean
}

const ALL_RATIOS = Object.values(AspectRatio)

export const VIDEO_MODELS: Record<VideoModel, VideoModelSpec> = {
  [VideoModel.Seedance25]: {
    label: 'Seedance 2.5',
    provider: 'BytePlus',
    minDuration: 4,
    maxDuration: 30,
    aspectRatios: ALL_RATIOS,
    resolutions: [Resolution.SD, Resolution.HD, Resolution.FullHD],
    defaultResolution: Resolution.HD,
    hdrResolutions: [],
    maxTotal: 50,
    maxByType: {
      [MediaType.Image]: 30,
      [MediaType.Video]: 10,
      [MediaType.Audio]: 10,
    },
    syncsFaces: true,
  },
  [VideoModel.Kling40]: {
    label: 'Kling 4.0',
    provider: 'Kling',
    minDuration: 3,
    maxDuration: 30,
    aspectRatios: [
      AspectRatio.Adaptive,
      AspectRatio.Ultrawide,
      AspectRatio.Landscape,
      AspectRatio.Portrait,
      AspectRatio.Square,
    ],
    resolutions: [Resolution.HD, Resolution.FullHD, Resolution.UHD],
    defaultResolution: Resolution.FullHD,
    hdrResolutions: [Resolution.FullHD, Resolution.UHD],
    maxTotal: 15,
    maxByType: {
      [MediaType.Image]: 10,
      [MediaType.Video]: 5,
      [MediaType.Audio]: 0,
    },
    imageContentTypes: ['image/jpeg', 'image/png'],
    minVideoSide: 700,
    syncsFaces: false,
  },
}

export const DEFAULT_MODEL = VideoModel.Seedance25

export type VideoSettings = {
  model: VideoModel
  duration: DurationValue
  aspectRatio: AspectRatio
  resolution: Resolution
  hdr: boolean
}

export const DEFAULT_SETTINGS: VideoSettings = {
  model: DEFAULT_MODEL,
  duration: Duration.Auto,
  aspectRatio: AspectRatio.Adaptive,
  resolution: VIDEO_MODELS[DEFAULT_MODEL].defaultResolution,
  hdr: false,
}

export function isVideoModel(value: unknown): value is VideoModel {
  return typeof value === 'string' && value in VIDEO_MODELS
}

function clampDuration(duration: DurationValue, spec: VideoModelSpec): DurationValue {
  if (duration === Duration.Auto) return duration
  return Math.min(spec.maxDuration, Math.max(spec.minDuration, duration))
}

export function withModel(settings: VideoSettings, model: VideoModel): VideoSettings {
  const spec = VIDEO_MODELS[model]
  return {
    ...settings,
    model,
    duration: clampDuration(settings.duration, spec),
    aspectRatio: spec.aspectRatios.includes(settings.aspectRatio) ? settings.aspectRatio : AspectRatio.Adaptive,
    resolution: model === settings.model ? settings.resolution : spec.defaultResolution,
  }
}

export function hdrAvailable(settings: VideoSettings): boolean {
  return VIDEO_MODELS[settings.model].hdrResolutions.includes(settings.resolution)
}

export function durationLabel(duration: DurationValue) {
  return duration === Duration.Auto ? 'Auto' : `${duration}s`
}

const TYPE_LABEL: Record<MediaType, string> = {
  [MediaType.Image]: 'imágenes',
  [MediaType.Video]: 'videos',
  [MediaType.Audio]: 'audios',
}

export function assetLimitReason(
  model: VideoModel,
  counts: Record<string, number>,
  mediaType: MediaType,
): string | null {
  const spec = VIDEO_MODELS[model]
  const limit = spec.maxByType[mediaType]
  if (limit === 0) return `${spec.label} no acepta ${TYPE_LABEL[mediaType]} de referencia.`

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  if (total >= spec.maxTotal) return `Máximo ${spec.maxTotal} referencias en total.`

  if ((counts[mediaType] ?? 0) >= limit) return `Máximo ${limit} ${TYPE_LABEL[mediaType]}.`

  return null
}

function ownIssue(spec: VideoModelSpec, asset: LibraryAsset): string | null {
  if (spec.maxByType[asset.mediaType] === 0) {
    return `${spec.label} no acepta ${TYPE_LABEL[asset.mediaType]}. Pasalo como video.`
  }

  if (
    asset.mediaType === MediaType.Image &&
    spec.imageContentTypes &&
    asset.contentType &&
    !spec.imageContentTypes.includes(asset.contentType)
  ) {
    return `${spec.label} solo acepta imágenes JPG o PNG.`
  }

  if (
    asset.mediaType === MediaType.Video &&
    spec.minVideoSide &&
    asset.width &&
    asset.height &&
    Math.min(asset.width, asset.height) < spec.minVideoSide
  ) {
    return `${spec.label} pide videos de al menos ${spec.minVideoSide} px de lado.`
  }

  return null
}

export function assetIssues(model: VideoModel, assets: LibraryAsset[]): Record<string, string> {
  const spec = VIDEO_MODELS[model]
  const issues: Record<string, string> = {}
  const counts = new Map<MediaType, number>()

  assets.forEach((asset, index) => {
    const position = (counts.get(asset.mediaType) ?? 0) + 1
    counts.set(asset.mediaType, position)

    const limit = spec.maxByType[asset.mediaType]
    const issue =
      ownIssue(spec, asset) ??
      (position > limit ? `Máximo ${limit} ${TYPE_LABEL[asset.mediaType]}.` : null) ??
      (index >= spec.maxTotal ? `Máximo ${spec.maxTotal} referencias en total.` : null)

    if (issue) issues[assetKey(asset)] = issue
  })

  return issues
}

export const FILE_LIMITS: Record<string, { maxBytes: number; label: string }> = {
  image: { maxBytes: 30 * 1024 * 1024, label: '30 MB' },
  video: { maxBytes: 200 * 1024 * 1024, label: '200 MB' },
  audio: { maxBytes: 15 * 1024 * 1024, label: '15 MB' },
}

export const ACCEPTED_UPLOAD_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'audio/wav',
  'audio/mpeg',
].join(',')

export function fileRejectionReason(file: File): string | null {
  const kind = file.type.startsWith('image/')
    ? 'image'
    : file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
        ? 'audio'
        : null

  if (!kind) return `"${file.name}": formato no soportado.`

  const limit = FILE_LIMITS[kind]
  if (file.size > limit.maxBytes) {
    return `"${file.name}" supera el máximo de ${limit.label}.`
  }

  return null
}
