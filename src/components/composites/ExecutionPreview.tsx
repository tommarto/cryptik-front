import { useState } from 'react'
import { Download, Loader2, ScanFace, Sparkles, TriangleAlert } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Spinner } from '../ui/Spinner'
import { ButtonSize, ButtonVariant } from '../../constants/ui'
import { useElapsed } from '../../hooks/useElapsed'
import { useVideoUrl } from '../../hooks/useVideoUrl'
import { DownloadState, useVideoDownload } from '../../hooks/useVideoDownload'
import { ExecutionStatus, MediaType, type WorkflowExecution } from '../../types/workflow'
import { CreateFaceModal } from './CreateFaceModal'
import { LoadedImage } from './LoadedImage'
import { formatElapsed } from '../../utils/time'

export function ExecutionPreview({
  execution,
  className,
}: {
  execution: WorkflowExecution
  className?: string
}) {
  const elapsed = useElapsed(execution.startedAt, execution.finishedAt)
  const isDone = execution.status === ExecutionStatus.Completed
  const isImage = execution.resultMediaType === MediaType.Image
  const { data: videoUrl, isPending: loadingUrl } = useVideoUrl(
    execution.id,
    isDone && Boolean(execution.context.s3_path),
  )
  const [faceOpen, setFaceOpen] = useState(false)
  const mediaId = execution.context.media_id

  const title = [`#${execution.id.slice(0, 8)}`, execution.context.model_name, 'Vista Previa']
    .filter(Boolean)
    .join(' · ')

  return (
    <Card
      title={title}
      action={
        isDone && videoUrl ? (
          <div className="flex items-center gap-1">
            {isImage && mediaId && (
              <Button
                variant={ButtonVariant.Ghost}
                size={ButtonSize.Icon}
                aria-label="Usar como cara"
                title="Usar como cara"
                onClick={() => setFaceOpen(true)}
                icon={<ScanFace className="size-4" />}
              />
            )}
            <DownloadAction executionId={execution.id} />
          </div>
        ) : undefined
      }
      className={className}
      bodyClassName="p-0"
    >
      <div
        className={`flex h-full flex-col items-center justify-center bg-slate-950/40 text-center ${
          isDone && videoUrl ? '' : 'px-6 py-10'
        }`}
      >
        {execution.status === ExecutionStatus.Error ? (
          <>
            <p className="text-sm font-medium text-red-300">La generación falló</p>
            <p className="mt-2 max-w-sm text-xs text-slate-500">
              {execution.errorMessage ?? 'El proveedor no devolvió un detalle.'}
            </p>
          </>
        ) : isDone ? (
          loadingUrl ? (
            <Spinner />
          ) : videoUrl && isImage ? (
            <a href={videoUrl} target="_blank" rel="noreferrer" className="flex size-full items-center justify-center">
              <LoadedImage
                key={videoUrl}
                src={videoUrl}
                alt={execution.context.name ?? ''}
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            </a>
          ) : videoUrl ? (
            <video
              src={videoUrl}
              controls
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          ) : (
            <p className="text-xs text-slate-500">
              {isImage ? 'No se pudo cargar la imagen.' : 'No se pudo cargar el video.'}
            </p>
          )
        ) : (
          <>
            <Spinner>
              <Sparkles className="size-5 text-indigo-400" />
            </Spinner>

            <p className="mt-4 text-sm font-medium text-slate-200">
              Generando Contenido...
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isImage ? 'Componiendo la imagen' : 'Sintetizando audio y renderizando frames'}
            </p>

            <p className="mt-5 font-mono text-lg text-slate-300">
              {formatElapsed(elapsed)}
            </p>
            <p className="text-[11px] text-slate-600">Tiempo transcurrido</p>
          </>
        )}
      </div>

      {isImage && mediaId && faceOpen && (
        <CreateFaceModal
          open={faceOpen}
          onClose={() => setFaceOpen(false)}
          mediaId={mediaId}
          imageUrl={videoUrl}
          defaultName={execution.context.name ?? ''}
        />
      )}
    </Card>
  )
}

function DownloadAction({ executionId }: { executionId: string }) {
  const { download, state } = useVideoDownload(executionId)

  const Icon =
    state === DownloadState.Loading
      ? Loader2
      : state === DownloadState.Error
        ? TriangleAlert
        : Download

  return (
    <Button
      variant={ButtonVariant.Ghost}
      size={ButtonSize.Icon}
      aria-label="Descargar"
      title={
        state === DownloadState.Error
          ? 'No se pudo descargar. Reintentar.'
          : 'Descargar'
      }
      onClick={() => void download()}
      icon={
        <Icon
          className={`size-4 ${state === DownloadState.Loading ? 'animate-spin' : ''} ${
            state === DownloadState.Error ? 'text-red-300' : ''
          }`}
        />
      }
    />
  )
}
