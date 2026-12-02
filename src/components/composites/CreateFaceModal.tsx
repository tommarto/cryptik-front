import { useState } from 'react'
import { ScanFace } from 'lucide-react'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Spinner } from '../ui/Spinner'
import { AlertVariant, ButtonVariant } from '../../constants/ui'
import { useCreateFaceFromMedia } from '../../hooks/useFaces'
import { Modal } from './Modal'
import { RetentionField } from './RetentionField'

export function CreateFaceModal({
  open,
  onClose,
  mediaId,
  imageUrl,
  defaultName,
}: {
  open: boolean
  onClose: () => void
  mediaId: string
  imageUrl?: string
  defaultName: string
}) {
  const createFace = useCreateFaceFromMedia()
  const [name, setName] = useState(defaultName)
  const [retentionDays, setRetentionDays] = useState<number | null>(null)
  const [syncNow, setSyncNow] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function close() {
    setError(null)
    setNotice(null)
    onClose()
  }

  async function submit() {
    if (!name.trim()) return
    setError(null)
    try {
      const created = await createFace.mutateAsync({
        mediaId,
        name: name.trim(),
        retentionDays,
        sync: syncNow,
      })
      if (created.warning) {
        setNotice(created.warning)
        return
      }
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear la cara.')
    }
  }

  return (
    <Modal open={open} onClose={close} title="Usar como cara">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
        className="flex flex-col gap-4"
      >
        {imageUrl && (
          <img src={imageUrl} alt="" className="mx-auto max-h-48 rounded-lg object-contain" />
        )}

        {error && <Alert title="Error">{error}</Alert>}
        {notice && (
          <Alert variant={AlertVariant.Info} title="Cara agregada">
            {notice}
          </Alert>
        )}

        <Input
          label="Nombre"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          placeholder="Cómo la vas a encontrar"
        />

        <RetentionField value={retentionDays} onChange={setRetentionDays} />

        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={syncNow}
            onChange={(event) => setSyncNow(event.target.checked)}
            className="accent-indigo-500"
          />
          Subirla a BytePlus ahora
        </label>

        <div className="flex justify-end gap-3">
          <Button type="button" variant={ButtonVariant.Ghost} onClick={close}>
            {notice ? 'Cerrar' : 'Cancelar'}
          </Button>
          {!notice && (
            <Button
              type="submit"
              disabled={!name.trim() || createFace.isPending}
              icon={createFace.isPending ? <Spinner className="size-4" /> : <ScanFace className="size-4" />}
            >
              Crear cara
            </Button>
          )}
        </div>
      </form>
    </Modal>
  )
}
