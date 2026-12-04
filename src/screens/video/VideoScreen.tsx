import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bot, Clock, Frame, Gem, Sun } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { AssetPickerModal } from '../../components/composites/AssetPickerModal'
import { AssetStrip } from '../../components/composites/AssetStrip'
import { PromptWithMentions } from '../../components/composites/PromptWithMentions'
import {
  SettingOption,
  SettingPill,
} from '../../components/composites/SettingPill'
import { ToggleChip } from '../../components/composites/ToggleChip'
import { GenerationLayout } from '../../components/layout/GenerationLayout'
import { Spinner } from '../../components/ui/Spinner'
import { ButtonVariant } from '../../constants/ui'
import { useCreateVideo } from '../../hooks/useExecutions'
import {
  WorkflowTypeCode,
  type ReuseExecutionState,
  type VideoContext,
  type WorkflowExecution,
} from '../../types/workflow'
import { AssetKind, countByType, type LibraryAsset } from '../../types/media'
import { useFaces } from '../../hooks/useFaces'
import { mediaService } from '../../services/mediaService'
import { labelAssets } from '../../utils/assetLabels'
import {
  ACCEPTED_UPLOAD_TYPES,
  ASPECT_RATIO_LABEL,
  AspectRatio,
  DEFAULT_SETTINGS,
  Duration,
  DynamicRange,
  RESOLUTION_LABEL,
  Resolution,
  VIDEO_MODELS,
  VideoModel,
  assetIssues,
  assetLimitReason,
  durationLabel,
  fileRejectionReason,
  hdrAvailable,
  isVideoModel,
  withModel,
} from './videoModels'

export function VideoScreen() {
  const [taskName, setTaskName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [assets, setAssets] = useState<LibraryAsset[]>([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sourceExecutionId, setSourceExecutionId] = useState<string>()

  const createVideo = useCreateVideo()
  const spec = VIDEO_MODELS[settings.model]
  const counts = countByType(assets)
  const issues = assetIssues(settings.model, assets)
  const blocked = Object.keys(issues).length > 0
  const hdrEnabled = hdrAvailable(settings)

  const hasFaces = assets.some((asset) => asset.kind === AssetKind.Face)
  const { data: faceLibrary } = useFaces(hasFaces)
  const liveStatus = new Map(
    (faceLibrary?.faces ?? []).map((face) => [face.id, face.syncStatus]),
  )

  const labeled = labelAssets(
    assets.map((asset) =>
      asset.kind === AssetKind.Face && spec.syncsFaces
        ? { ...asset, syncStatus: liveStatus.get(asset.id) ?? asset.syncStatus }
        : asset.kind === AssetKind.Face
          ? { ...asset, syncStatus: undefined }
          : asset,
    ),
  )

  async function generate() {
    if (!prompt.trim() || blocked) return

    setError(null)
    try {
      const execution = await createVideo.mutateAsync({
        model: settings.model,
        prompt,
        taskName,
        references: assets.map((asset) => ({
          kind: asset.kind ?? AssetKind.Media,
          id: asset.id,
        })),
        duration: settings.duration === Duration.Auto ? -1 : settings.duration,
        aspectRatio: settings.aspectRatio,
        resolution: settings.resolution,
        dynamicRange: spec.hdrResolutions.length
          ? hdrEnabled && settings.hdr
            ? DynamicRange.Hdr
            : DynamicRange.Sdr
          : undefined,
        sourceExecutionId,
      })
      setSelectedId(execution.id)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No se pudo iniciar la generación.',
      )
    }
  }

  function toggleAsset(asset: LibraryAsset) {
    setAssets((current) => {
      if (current.some((item) => item.id === asset.id)) {
        return current.filter((item) => item.id !== asset.id)
      }

      const reason = assetLimitReason(settings.model, countByType(current), asset.mediaType)
      if (reason) {
        setError(reason)
        return current
      }

      return [...current, asset]
    })
  }

  async function load(execution: WorkflowExecution) {
    const context = execution.context as VideoContext
    const model = isVideoModel(context.model) ? context.model : DEFAULT_SETTINGS.model

    setError(null)
    setTaskName(context.name ?? '')
    setPrompt(context.prompt ?? '')
    setSettings((current) => {
      const base = withModel(current, model)
      return {
        ...base,
        duration: context.duration === -1 || context.duration === undefined ? Duration.Auto : context.duration,
        aspectRatio: VIDEO_MODELS[model].aspectRatios.includes(context.aspect_ratio as AspectRatio)
          ? (context.aspect_ratio as AspectRatio)
          : DEFAULT_SETTINGS.aspectRatio,
        resolution: (context.resolution as Resolution) ?? VIDEO_MODELS[model].defaultResolution,
        hdr: context.dynamic_range === DynamicRange.Hdr,
      }
    })

    setSourceExecutionId(execution.id)
    const expected =
      context.references?.length ?? context.asset_media_ids?.length ?? 0
    try {
      const loaded = await mediaService.byExecution(execution.id)
      setAssets(loaded)
      const missing = expected - loaded.length
      if (missing > 0) {
        setError(
          missing === 1
            ? 'Una referencia ya no está disponible.'
            : `${missing} referencias ya no están disponibles.`,
        )
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No se pudo cargar el contenido.',
      )
    }
  }

  const location = useLocation()
  const navigate = useNavigate()
  const reused = useRef(false)

  useEffect(() => {
    const execution = (location.state as ReuseExecutionState | null)
      ?.reuseExecution
    if (!execution || reused.current) return

    reused.current = true
    void navigate(location.pathname, { replace: true, state: null })
    void load(execution)
  }, [location.state, location.pathname, navigate])

  function clear() {
    setTaskName('')
    setPrompt('')
    setAssets([])
    setSourceExecutionId(undefined)
    setSettings((current) => withModel({ ...DEFAULT_SETTINGS, model: current.model }, current.model))
    setError(null)
  }

  return (
    <>
      <AssetPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        workflowTypeCode={WorkflowTypeCode.Video}
        selectedIds={assets.map((asset) => asset.id)}
        onToggle={toggleAsset}
        disabledReason={(asset) => assetLimitReason(settings.model, counts, asset.mediaType)}
        acceptedTypes={ACCEPTED_UPLOAD_TYPES}
        fileRejectionReason={fileRejectionReason}
        facesEnabled
        syncNewFaces={spec.syncsFaces}
      />

      <GenerationLayout
        title="Cryptik - Generación de video"
        subtitle="Genera video a partir de un prompt y contenido de referencia."
        workflowTypeCode={WorkflowTypeCode.Video}
        emptyQueueMessage="Todavía no generaste nada. Escribí un prompt para empezar."
        error={error}
        onDismissError={() => setError(null)}
        selectedId={selectedId}
        onSelectExecution={setSelectedId}
        onLoadExecution={(execution) => void load(execution)}
        footer={
          <>
            <Button
              variant={ButtonVariant.Ghost}
              onClick={clear}
              disabled={createVideo.isPending}
            >
              Limpiar
            </Button>
            <Button
              onClick={generate}
              disabled={!prompt.trim() || blocked || createVideo.isPending}
              title={blocked ? 'Hay referencias o ajustes que este modelo no acepta.' : undefined}
            >
              {createVideo.isPending ? 'Encolando…' : 'Generar →'}
              {createVideo.isPending && <Spinner className="size-4" />}
            </Button>
          </>
        }
      >
        <Input
          label="Nombre"
          value={taskName}
          onChange={(event) => setTaskName(event.target.value)}
          placeholder="Opcional — con qué nombre querés encontrarlo después"
          maxLength={120}
        />

        <SettingPill icon={<Bot className="size-3.5" />} value={spec.label} label="Modelo">
          {(close) => (
            <div className="w-full">
              {Object.values(VideoModel).map((model) => (
                <SettingOption
                  key={model}
                  label={`${VIDEO_MODELS[model].label} · ${VIDEO_MODELS[model].provider}`}
                  selected={settings.model === model}
                  onSelect={() => {
                    setSettings((current) => withModel(current, model))
                    close()
                  }}
                />
              ))}
            </div>
          )}
        </SettingPill>

        <AssetStrip
          assets={labeled}
          total={spec.maxTotal}
          issues={issues}
          onAdd={() => setPickerOpen(true)}
          onRemove={(assetId) =>
            setAssets((current) =>
              current.filter((asset) => asset.id !== assetId),
            )
          }
        />

        <div className="grid grid-cols-3 gap-2">
          <SettingPill
            icon={<Clock className="size-3.5" />}
            value={durationLabel(settings.duration)}
            label="Duración"
          >
            {() => (
              <div className="w-56 max-w-[70vw] p-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Duración</span>
                  <span className="font-mono text-xs text-slate-400">
                    {durationLabel(settings.duration)}
                  </span>
                </div>

                <input
                  type="range"
                  min={spec.minDuration}
                  max={spec.maxDuration}
                  step={1}
                  value={
                    settings.duration === Duration.Auto
                      ? spec.minDuration
                      : settings.duration
                  }
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      duration: Number(event.target.value),
                    }))
                  }
                  aria-label="Segundos"
                  className="h-1 w-full cursor-pointer accent-indigo-500"
                />

                <SettingOption
                  label="Auto"
                  selected={settings.duration === Duration.Auto}
                  onSelect={() =>
                    setSettings((current) => ({
                      ...current,
                      duration: Duration.Auto,
                    }))
                  }
                />
              </div>
            )}
          </SettingPill>

          <SettingPill
            icon={<Frame className="size-3.5" />}
            value={ASPECT_RATIO_LABEL[settings.aspectRatio]}
            label="Formato"
          >
            {(close) => (
              <div className="max-h-56 w-full overflow-y-auto">
                {spec.aspectRatios.map((ratio) => (
                  <SettingOption
                    key={ratio}
                    label={ASPECT_RATIO_LABEL[ratio]}
                    selected={settings.aspectRatio === ratio}
                    onSelect={() => {
                      setSettings((current) => ({
                        ...current,
                        aspectRatio: ratio,
                      }))
                      close()
                    }}
                  />
                ))}
              </div>
            )}
          </SettingPill>

          <SettingPill
            icon={<Gem className="size-3.5" />}
            value={RESOLUTION_LABEL[settings.resolution]}
            label="Calidad"
          >
            {(close) => (
              <div className="w-full">
                {spec.resolutions.map((resolution) => (
                  <SettingOption
                    key={resolution}
                    label={RESOLUTION_LABEL[resolution]}
                    selected={settings.resolution === resolution}
                    onSelect={() => {
                      setSettings((current) => ({ ...current, resolution }))
                      close()
                    }}
                  />
                ))}
              </div>
            )}
          </SettingPill>
        </div>

        {spec.hdrResolutions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <ToggleChip
              icon={<Sun className="size-3.5" />}
              label="HDR"
              checked={hdrEnabled && settings.hdr}
              disabled={!hdrEnabled}
              title={hdrEnabled ? undefined : 'Solo en 1080p o 4K.'}
              onChange={(hdr) => setSettings((current) => ({ ...current, hdr }))}
            />
          </div>
        )}

        <PromptWithMentions
          label="Prompt"
          value={prompt}
          onChange={setPrompt}
          assets={labeled}
          rows={12}
          placeholder="Describí la escena: qué pasa, con qué encuadre, con qué luz y en qué estilo..."
        />
      </GenerationLayout>
    </>
  )
}
