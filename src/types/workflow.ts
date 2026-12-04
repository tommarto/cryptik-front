import type { AssetKind } from './media'

export enum MediaType {
  Image = 'image',
  Video = 'video',
  Audio = 'audio',
}

export enum ExecutionStatus {
  Queued = 'QUEUED',
  Processing = 'PROCESSING',
  Completed = 'COMPLETED',
  Error = 'ERROR',
}

export type LipsyncContext = {
  name?: string | null
  prompt?: string | null
  s3_path?: string | null
  delayTime?: number | null
  executionTime?: number | null
  image_media_id?: string | null
  audio_media_id?: string | null
  awaiting_faces?: boolean
}

export type ExecutionContext = LipsyncContext & {
  model_name?: string | null
  media_id?: string | null
}

export enum WorkflowTypeCode {
  Lipsync = 'LIPSYNC',
  Video = 'VIDEO',
  Image = 'IMAGE',
}

export type WorkflowExecution = {
  id: string
  userId?: string
  status: ExecutionStatus
  resultMediaType: MediaType
  workflowTypeCode?: string
  context: ExecutionContext
  errorMessage: string | null
  requestedAt: string
  startedAt: string | null
  finishedAt: string | null
}

export type ReuseExecutionState = { reuseExecution: WorkflowExecution }

export type CreateLipsyncPayload = {
  image: File
  audio: File
  prompt: string
  taskName: string
}

export type CreateVideoPayload = {
  model: string
  prompt: string
  taskName: string
  references: GenerationReference[]
  duration: number
  aspectRatio: string
  resolution: string
  dynamicRange?: string
  sourceExecutionId?: string
}

export type GenerationReference = {
  kind: AssetKind
  id: string
}

export type VideoContext = {
  name?: string | null
  prompt?: string
  model?: string
  references?: GenerationReference[]
  asset_media_ids?: string[]
  awaiting_faces?: boolean
  duration?: number
  aspect_ratio?: string
  resolution?: string
  dynamic_range?: string
}

export type ImageGenerationOptions = {
  quality?: string
  transparent?: boolean
}

export type CreateImagePayload = {
  prompt: string
  taskName: string
  model: string
  references: GenerationReference[]
  aspectRatio: string
  resolution: string
  options: ImageGenerationOptions
  sourceExecutionId?: string
}

export type ImageContext = {
  name?: string | null
  prompt?: string
  model?: string
  model_name?: string
  references?: GenerationReference[]
  aspect_ratio?: string
  resolution?: string
  options?: ImageGenerationOptions
}
