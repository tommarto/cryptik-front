import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bot, Frame, Gem, Layers, Sparkles } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Spinner } from '../../components/ui/Spinner'
import { AssetPickerModal } from '../../components/composites/AssetPickerModal'
import { AssetStrip } from '../../components/composites/AssetStrip'
import { PromptWithMentions } from '../../components/composites/PromptWithMentions'
import { SettingOption, SettingPill } from '../../components/composites/SettingPill'
import { GenerationLayout } from '../../components/layout/GenerationLayout'
import { ButtonVariant } from '../../constants/ui'
import { useCreateImage } from '../../hooks/useExecutions'
import { mediaService } from '../../services/mediaService'
import { AssetKind, type LibraryAsset } from '../../types/media'
import {
  MediaType,
  WorkflowTypeCode,
  type ImageContext,
  type ImageGenerationOptions,
  type ReuseExecutionState,
  type WorkflowExecution,
} from '../../types/workflow'
import { labelAssets } from '../../utils/assetLabels'
import {
  ACCEPTED_UPLOAD_TYPES,
  ASPECT_RATIO_LABEL,
  AspectRatio,
  DEFAULT_SETTINGS,
  IMAGE_MODELS,
  ImageModel,
  QUALITY_LABEL,
  Quality,
  Resolution,
  fileRejectionReason,
  isImageModel,
  requestOptions,
  withModel,
  type ImageSettings,
} from './imageModels'

const IMAGE_ONLY = [MediaType.Image]

export function ImageScreen() {
  const [taskName, setTaskName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [assets, setAssets] = useState<LibraryAsset[]>([])
  const [settings, setSettings] = useState<ImageSettings>(DEFAULT_SETTINGS)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sourceExecutionId, setSourceExecutionId] = useState<string>()

  const createImage = useCreateImage()
  const spec = IMAGE_MODELS[settings.model]
  const options = settings.options[settings.model]
  const labeled = labelAssets(assets)
  const overLimit = assets.length > spec.maxReferences
  const transparentAvailable = spec.transparent?.(settings.resolution) ?? false

  function updateOptions(changes: ImageGenerationOptions) {
    setSettings((current) => ({
      ...current,
      options: {
        ...current.options,
        [current.model]: { ...current.options[current.model], ...changes },
      },
    }))
  }

  async function generate() {
    if (!prompt.trim() || overLimit) return

    setError(null)
    try {
      const execution = await createImage.mutateAsync({
        prompt,
        taskName,
        model: settings.model,
        references: assets.map((asset) => ({
          kind: asset.kind ?? AssetKind.Media,
          id: asset.id,
        })),
        aspectRatio: settings.aspectRatio,
        resolution: settings.resolution,
        options: requestOptions(settings),
        sourceExecutionId,
      })
      setSelectedId(execution.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo iniciar la generación.')
    }
  }

  function toggleAsset(asset: LibraryAsset) {
    setAssets((current) => {
      if (current.some((item) => item.id === asset.id)) {
        return current.filter((item) => item.id !== asset.id)
      }
      if (current.length >= spec.maxReferences) {
        setError(`${spec.label} acepta hasta ${spec.maxReferences} imágenes de referencia.`)
        return current
      }
      return [...current, asset]
    })
  }

  async function load(execution: WorkflowExecution) {
    const context = execution.context as ImageContext
    const model = isImageModel(context.model) ? context.model : DEFAULT_SETTINGS.model

    setError(null)
    setTaskName(context.name ?? '')
    setPrompt(context.prompt ?? '')
    setSettings((current) =>
      withModel(
        {
          ...current,
          aspectRatio: (context.aspect_ratio as AspectRatio) ?? DEFAULT_SETTINGS.aspectRatio,
          resolution: (context.resolution as Resolution) ?? DEFAULT_SETTINGS.resolution,
          options: { ...current.options, [model]: { ...current.options[model], ...context.options } },
        },
        model,
      ),
    )

    setSourceExecutionId(execution.id)
    const expected = context.references?.length ?? 0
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
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar el contenido.')
    }
  }

  const location = useLocation()
  const navigate = useNavigate()
  const reused = useRef(false)

  useEffect(() => {
    const execution = (location.state as ReuseExecutionState | null)?.reuseExecution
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
    setSettings(DEFAULT_SETTINGS)
    setError(null)
  }

  return (
    <>
      <AssetPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        workflowTypeCode={WorkflowTypeCode.Image}
        selectedIds={assets.map((asset) => asset.id)}
        onToggle={toggleAsset}
        disabledReason={() =>
          assets.length >= spec.maxReferences
            ? `Máximo ${spec.maxReferences} imágenes para ${spec.label}.`
            : null
        }
        acceptedTypes={ACCEPTED_UPLOAD_TYPES}
        fileRejectionReason={fileRejectionReason}
        mediaTypes={IMAGE_ONLY}
        facesEnabled
      />

      <GenerationLayout
        title="Cryptik - Imágenes"
        subtitle="Genera imágenes a partir de un prompt y, si querés, imágenes de referencia."
        workflowTypeCode={WorkflowTypeCode.Image}
        emptyQueueMessage="Todavía no generaste ninguna imagen. Escribí un prompt para empezar."
        error={error}
        onDismissError={() => setError(null)}
        selectedId={selectedId}
        onSelectExecution={setSelectedId}
        onLoadExecution={(execution) => void load(execution)}
        footer={
          <>
            <Button variant={ButtonVariant.Ghost} onClick={clear} disabled={createImage.isPending}>
              Limpiar
            </Button>
            <Button onClick={generate} disabled={!prompt.trim() || overLimit || createImage.isPending}>
              {createImage.isPending ? 'Encolando…' : 'Generar →'}
              {createImage.isPending && <Spinner className="size-4" />}
            </Button>
          </>
        }
      >
        <Input
          label="Nombre"
          value={taskName}
          onChange={(event) => setTaskName(event.target.value)}
          placeholder="Opcional — con qué nombre querés encontrarla después"
          maxLength={120}
        />

        <SettingPill icon={<Bot className="size-3.5" />} value={spec.label} label="Modelo">
          {(close) => (
            <div className="w-full">
              {Object.values(ImageModel).map((model) => (
                <SettingOption
                  key={model}
                  label={`${IMAGE_MODELS[model].label} · ${IMAGE_MODELS[model].provider}`}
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
          total={spec.maxReferences}
          onAdd={() => setPickerOpen(true)}
          onRemove={(assetId) =>
            setAssets((current) => current.filter((asset) => asset.id !== assetId))
          }
        />

        {overLimit && (
          <p className="-mt-2 text-xs text-amber-300">
            {spec.label} acepta hasta {spec.maxReferences} imágenes. Sacá{' '}
            {assets.length - spec.maxReferences} para poder generar.
          </p>
        )}

        <div className={`grid gap-2 ${spec.qualities ? 'grid-cols-3' : 'grid-cols-2'}`}>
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
                      setSettings((current) => ({ ...current, aspectRatio: ratio }))
                      close()
                    }}
                  />
                ))}
              </div>
            )}
          </SettingPill>

          <SettingPill icon={<Gem className="size-3.5" />} value={settings.resolution} label="Resolución">
            {(close) => (
              <div className="w-full">
                {spec.resolutions.map((resolution) => (
                  <SettingOption
                    key={resolution}
                    label={resolution}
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

          {spec.qualities && (
            <SettingPill
              icon={<Sparkles className="size-3.5" />}
              value={QUALITY_LABEL[(options.quality as Quality) ?? Quality.High]}
              label="Calidad"
            >
              {(close) => (
                <div className="w-full">
                  {spec.qualities!.map((quality) => (
                    <SettingOption
                      key={quality}
                      label={QUALITY_LABEL[quality]}
                      selected={(options.quality ?? Quality.High) === quality}
                      onSelect={() => {
                        updateOptions({ quality })
                        close()
                      }}
                    />
                  ))}
                </div>
              )}
            </SettingPill>
          )}
        </div>

        {spec.transparent && (
          <div className="flex flex-wrap gap-2">
            <ToggleChip
              icon={<Layers className="size-3.5" />}
              label="Fondo transparente"
              checked={transparentAvailable && Boolean(options.transparent)}
              disabled={!transparentAvailable}
              title={transparentAvailable ? undefined : 'Este modelo solo lo permite en 1K.'}
              onChange={(transparent) => updateOptions({ transparent })}
            />
          </div>
        )}

        <PromptWithMentions
          label="Prompt"
          value={prompt}
          onChange={setPrompt}
          assets={labeled}
          rows={10}
          placeholder="Describí la imagen: sujeto, composición, luz, estilo. Mencioná las referencias con @imagen-1…"
        />
      </GenerationLayout>
    </>
  )
}

function ToggleChip({
  icon,
  label,
  checked,
  disabled = false,
  title,
  onChange,
}: {
  icon: ReactNode
  label: string
  checked: boolean
  disabled?: boolean
  title?: string
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={`flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-medium ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? 'bg-indigo-600/15 text-indigo-300 ring-indigo-500/30'
          : 'bg-slate-800 text-slate-300 ring-slate-700 hover:bg-slate-700'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}
