import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ScanFace } from "lucide-react";
import { CheckboxSelect } from "../../components/composites/CheckboxSelect";
import { CreateFaceModal } from "../../components/composites/CreateFaceModal";
import { Modal } from "../../components/composites/Modal";
import { Spinner } from "../../components/ui/Spinner";
import { useGallery } from "../../hooks/useGallery";
import { useVideoUrl } from "../../hooks/useVideoUrl";
import {
  ExecutionStatus,
  MediaType,
  type WorkflowExecution,
} from "../../types/workflow";
import {
  ColumnsSlider,
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  MIN_COLUMNS,
} from "./ColumnsSlider";
import { GalleryOverlay } from "./GalleryOverlay";
import { FALLBACK_ICON } from "./fallbackIcons";

const FORMAT_OPTIONS = [
  { value: MediaType.Video, label: "Video" },
  { value: MediaType.Image, label: "Imagen" },
  { value: MediaType.Audio, label: "Audio" },
];

const COLUMNS_STORAGE_KEY = "gallery:columns";

const STATUS_OPTIONS = [
  { value: ExecutionStatus.Completed, label: "Listo" },
  { value: ExecutionStatus.Processing, label: "En proceso" },
  { value: ExecutionStatus.Queued, label: "En cola" },
  { value: ExecutionStatus.Error, label: "Error" },
];

export function GalleryScreen() {
  const [formats, setFormats] = useState<MediaType[]>([]);
  const [workflowTypeCodes, setWorkflowTypeCodes] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<ExecutionStatus[]>([]);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [opened, setOpened] = useState<WorkflowExecution | null>(null);

  // Es una preferencia de visualización, no estado de la sesión: se recuerda
  // entre recargas igual que el colapso del sidebar.
  const [columns, setColumns] = useState(() => {
    try {
      const stored = Number(localStorage.getItem(COLUMNS_STORAGE_KEY));
      return stored >= MIN_COLUMNS && stored <= MAX_COLUMNS
        ? stored
        : DEFAULT_COLUMNS;
    } catch {
      return DEFAULT_COLUMNS;
    }
  });

  function changeColumns(next: number) {
    setColumns(next);
    try {
      localStorage.setItem(COLUMNS_STORAGE_KEY, String(next));
    } catch {
      // modo privado o storage bloqueado: no se recuerda, no importa
    }
  }

  // Sin selección = sin filtro. Es lo que espera alguien que destilda todo:
  // ver todo, no ver nada. Y van a la consulta, no acá: filtrar del lado del
  // cliente sobre una página mostraría tres resultados habiendo cien abajo.
  const {
    executions,
    thumbnails,
    users,
    workflowTypes,
    isPending,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useGallery({
    mediaTypes: formats.length ? formats : undefined,
    workflowTypeCodes: workflowTypeCodes.length ? workflowTypeCodes : undefined,
    statuses: statuses.length ? statuses : undefined,
    userIds: userIds.length ? userIds : undefined,
  });

  // Las opciones salen de la definición: un workflow nuevo aparece solo.
  const typeOptions = useMemo(
    () => workflowTypes.map((type) => ({ value: type.code, label: type.name })),
    [workflowTypes],
  );

  const userOptions = useMemo(
    () => users.map((user) => ({ value: user.id, label: user.name })),
    [users],
  );

  const usersById = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user])),
    [users],
  );

  // El layout necesita las medidas de cada foto para despejar la altura de la
  // fila. Las que no las tengan —media anteriores a que las guardáramos— caen a
  // una proporción vertical, que es la habitual acá.
  const photos = useMemo(
    () =>
      executions.map((execution) => {
        const thumbnail = thumbnails[execution.id];

        return {
          src: thumbnail?.url ?? "",
          width: thumbnail?.width ?? 3,
          height: thumbnail?.height ?? 4,
          execution,
        };
      }),
    [executions, thumbnails],
  );

  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage)
        void fetchNextPage();
    });

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 px-4 sm:px-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Galería</h1>
          <p className="mt-1 text-sm text-slate-400">
            Todo lo que generaste, de lo más nuevo a lo más viejo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* En mobile la grilla es de dos columnas fijas, así que el control
              no tendría nada que hacer. */}
          <div className="hidden sm:block">
            <ColumnsSlider columns={columns} onChange={changeColumns} />
          </div>

          <CheckboxSelect
            label="Tipo"
            options={typeOptions}
            selected={workflowTypeCodes}
            onChange={setWorkflowTypeCodes}
          />
          <CheckboxSelect
            label="Formato"
            options={FORMAT_OPTIONS}
            selected={formats}
            onChange={setFormats}
          />
          <CheckboxSelect
            label="Estado"
            options={STATUS_OPTIONS}
            selected={statuses}
            onChange={setStatuses}
          />
          <CheckboxSelect
            label="Autor"
            options={userOptions}
            selected={userIds}
            onChange={setUserIds}
          />
        </div>
      </header>

      {isPending ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : executions.length === 0 ? (
        <p className="py-20 text-center text-sm text-slate-500">
          {formats.length ||
          workflowTypeCodes.length ||
          statuses.length ||
          userIds.length
            ? "Ningún resultado con esos filtros."
            : "Todavía no generaste nada."}
        </p>
      ) : (
        <>
          {/* El negro se ve por el spacing: es lo que dibuja las líneas finas
              entre celdas sin pintar bordes en cada una. */}
          {/* Cuatro por fila, celdas iguales. Sin fondo propio: por el gap se
              ve el degradado de la página, que es lo que separa las celdas sin
              pintar bordes en cada una. */}
          {/* La cantidad de columnas entra por variable CSS y no por una clase
              tipo `grid-cols-${n}`: Tailwind genera las clases escaneando el
              código, así que una armada en runtime nunca existiría en el CSS.
              Mobile queda en dos fijas. */}
          <div
            className="grid grid-cols-2 gap-[3px] sm:grid-cols-[repeat(var(--gallery-columns),minmax(0,1fr))]"
            style={{ "--gallery-columns": columns } as CSSProperties}
          >
            {photos.map(({ src, execution }) => {
              const Fallback = FALLBACK_ICON[execution.resultMediaType];
              const playable = execution.status === ExecutionStatus.Completed;

              return (
                // Un `div` y no un `button`: adentro va el botón de descarga,
                // y el parser de HTML cierra un `button` al encontrar otro.
                <div
                  key={execution.id}
                  role="button"
                  tabIndex={playable ? 0 : -1}
                  aria-disabled={!playable}
                  onClick={() => playable && setOpened(execution)}
                  onKeyDown={(event) => {
                    if (!playable) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setOpened(execution);
                    }
                  }}
                  title={execution.context.name ?? undefined}
                  className={`group relative aspect-[3/4] overflow-hidden bg-slate-900 ${
                    playable ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  {src ? (
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center text-slate-700">
                      <Fallback className="size-8" />
                    </span>
                  )}

                  <GalleryOverlay
                    execution={execution}
                    author={
                      execution.userId ? usersById[execution.userId] : undefined
                    }
                  />
                </div>
              );
            })}
          </div>

          <div ref={sentinel} className="flex justify-center py-8">
            {isFetchingNextPage && <Spinner className="size-6" />}
          </div>
        </>
      )}

      <PlayerModal execution={opened} onClose={() => setOpened(null)} />
    </div>
  );
}

function PlayerModal({
  execution,
  onClose,
}: {
  execution: WorkflowExecution | null;
  onClose: () => void;
}) {
  const { data: videoUrl, isPending } = useVideoUrl(
    execution?.id ?? null,
    Boolean(execution),
  );
  const [faceOpen, setFaceOpen] = useState(false);
  const isImage = execution?.resultMediaType === MediaType.Image;
  const mediaId = execution?.context.media_id;

  return (
    <Modal
      open={Boolean(execution)}
      onClose={onClose}
      title={
        [execution?.context.name ?? "Resultado", execution?.context.model_name]
          .filter(Boolean)
          .join(" · ")
      }
    >
      <div className="flex min-h-64 flex-col items-center justify-center gap-4">
        {isPending ? (
          <Spinner />
        ) : videoUrl && isImage ? (
          <>
            <img
              src={videoUrl}
              alt={execution?.context.name ?? ""}
              className="max-h-[65vh] rounded-lg object-contain"
            />
            {mediaId && (
              <button
                type="button"
                onClick={() => setFaceOpen(true)}
                className="flex h-8 items-center gap-2 rounded-lg bg-slate-800 px-3 text-xs font-medium text-slate-200 ring-1 ring-slate-700 transition-colors hover:bg-slate-700"
              >
                <ScanFace className="size-3.5" />
                Usar como cara
              </button>
            )}
          </>
        ) : videoUrl ? (
          <video
            src={videoUrl}
            controls
            autoPlay
            className="max-h-[65vh] rounded-lg"
          />
        ) : (
          <p className="text-xs text-slate-500">No se pudo cargar el archivo.</p>
        )}
      </div>

      {mediaId && faceOpen && (
        <CreateFaceModal
          open={faceOpen}
          onClose={() => setFaceOpen(false)}
          mediaId={mediaId}
          imageUrl={videoUrl}
          defaultName={execution?.context.name ?? ""}
        />
      )}
    </Modal>
  );
}
