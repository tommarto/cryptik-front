import type { ImageGenerationOptions } from '../../types/workflow'

export enum ImageModel {
  GptImage25 = 'GPT_IMAGE_2_5',
  GptImage26 = 'GPT_IMAGE_2_6',
  NanoBananaPro = 'NANO_BANANA_PRO',
  Seedream55 = 'SEEDREAM_5_5',
}

export enum AspectRatio {
  Auto = 'auto',
  Square = '1:1',
  Portrait23 = '2:3',
  Landscape32 = '3:2',
  Portrait34 = '3:4',
  Landscape43 = '4:3',
  Portrait45 = '4:5',
  Landscape54 = '5:4',
  Portrait916 = '9:16',
  Landscape169 = '16:9',
  Ultrawide = '21:9',
}

export const ASPECT_RATIO_LABEL: Record<AspectRatio, string> = {
  [AspectRatio.Auto]: 'Auto',
  [AspectRatio.Square]: '1:1',
  [AspectRatio.Portrait23]: '2:3',
  [AspectRatio.Landscape32]: '3:2',
  [AspectRatio.Portrait34]: '3:4',
  [AspectRatio.Landscape43]: '4:3',
  [AspectRatio.Portrait45]: '4:5',
  [AspectRatio.Landscape54]: '5:4',
  [AspectRatio.Portrait916]: '9:16',
  [AspectRatio.Landscape169]: '16:9',
  [AspectRatio.Ultrawide]: '21:9',
}

export enum Resolution {
  OneK = '1K',
  TwoK = '2K',
  FourK = '4K',
}

export enum Quality {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  XHigh = 'xhigh',
  Max = 'max',
}

export const QUALITY_LABEL: Record<Quality, string> = {
  [Quality.Low]: 'Baja',
  [Quality.Medium]: 'Media',
  [Quality.High]: 'Alta',
  [Quality.XHigh]: 'Muy alta',
  [Quality.Max]: 'Máxima',
}

export type ImageModelSpec = {
  label: string
  provider: string
  maxReferences: number
  aspectRatios: AspectRatio[]
  resolutions: Resolution[]
  qualities?: Quality[]
  transparent?: (resolution: Resolution) => boolean
  defaultOptions: ImageGenerationOptions
}

const ALL_RATIOS = Object.values(AspectRatio)
const ALL_RESOLUTIONS = Object.values(Resolution)
const GPT_QUALITIES = Object.values(Quality)

export const IMAGE_MODELS: Record<ImageModel, ImageModelSpec> = {
  [ImageModel.GptImage25]: {
    label: 'GPT Image 2.5 Sunburst',
    provider: 'OpenAI',
    maxReferences: 16,
    aspectRatios: ALL_RATIOS,
    resolutions: ALL_RESOLUTIONS,
    qualities: GPT_QUALITIES,
    transparent: () => true,
    defaultOptions: { quality: Quality.High },
  },
  [ImageModel.GptImage26]: {
    label: 'GPT Image 2.6 Sunburst',
    provider: 'OpenAI',
    maxReferences: 16,
    aspectRatios: ALL_RATIOS,
    resolutions: ALL_RESOLUTIONS,
    qualities: GPT_QUALITIES,
    transparent: (resolution) => resolution === Resolution.OneK,
    defaultOptions: { quality: Quality.High },
  },
  [ImageModel.NanoBananaPro]: {
    label: 'Nano Banana Pro',
    provider: 'Google',
    maxReferences: 14,
    aspectRatios: ALL_RATIOS,
    resolutions: ALL_RESOLUTIONS,
    defaultOptions: {},
  },
  [ImageModel.Seedream55]: {
    label: 'Seedream 5.5',
    provider: 'BytePlus',
    maxReferences: 10,
    aspectRatios: ALL_RATIOS,
    resolutions: ALL_RESOLUTIONS,
    transparent: () => true,
    defaultOptions: {},
  },
}

export type ImageSettings = {
  model: ImageModel
  aspectRatio: AspectRatio
  resolution: Resolution
  options: Record<ImageModel, ImageGenerationOptions>
}

export const DEFAULT_SETTINGS: ImageSettings = {
  model: ImageModel.NanoBananaPro,
  aspectRatio: AspectRatio.Auto,
  resolution: Resolution.TwoK,
  options: {
    [ImageModel.GptImage25]: IMAGE_MODELS[ImageModel.GptImage25].defaultOptions,
    [ImageModel.GptImage26]: IMAGE_MODELS[ImageModel.GptImage26].defaultOptions,
    [ImageModel.NanoBananaPro]: IMAGE_MODELS[ImageModel.NanoBananaPro].defaultOptions,
    [ImageModel.Seedream55]: IMAGE_MODELS[ImageModel.Seedream55].defaultOptions,
  },
}

export function withModel(settings: ImageSettings, model: ImageModel): ImageSettings {
  const spec = IMAGE_MODELS[model]
  return {
    ...settings,
    model,
    aspectRatio: spec.aspectRatios.includes(settings.aspectRatio) ? settings.aspectRatio : AspectRatio.Auto,
    resolution: spec.resolutions.includes(settings.resolution) ? settings.resolution : DEFAULT_SETTINGS.resolution,
  }
}

export function requestOptions(settings: ImageSettings): ImageGenerationOptions {
  const spec = IMAGE_MODELS[settings.model]
  const options = settings.options[settings.model]
  return {
    quality: spec.qualities ? options.quality : undefined,
    transparent: spec.transparent?.(settings.resolution) ? options.transparent : undefined,
  }
}

export function isImageModel(value: unknown): value is ImageModel {
  return typeof value === 'string' && value in IMAGE_MODELS
}

export const ACCEPTED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'].join(',')

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

export function fileRejectionReason(file: File): string | null {
  if (!file.type.startsWith('image/')) return `"${file.name}": solo se aceptan imágenes.`
  if (file.size > MAX_UPLOAD_BYTES) return `"${file.name}" supera el máximo de 30 MB.`
  return null
}
