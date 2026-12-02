import { useEffect, useRef, useState } from 'react'
import { Spinner } from '../ui/Spinner'

enum LoadState {
  Loading = 'loading',
  Ready = 'ready',
  Failed = 'failed',
}

export function LoadedImage({
  src,
  alt,
  className = '',
}: {
  src: string
  alt: string
  className?: string
}) {
  const [state, setState] = useState(LoadState.Loading)
  const image = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const element = image.current
    if (element?.complete && element.naturalWidth > 0) setState(LoadState.Ready)
  }, [])

  if (state === LoadState.Failed) {
    return <p className="text-xs text-slate-500">No se pudo cargar la imagen.</p>
  }

  return (
    <>
      {state === LoadState.Loading && <Spinner />}
      <img
        ref={image}
        src={src}
        alt={alt}
        onLoad={() => setState(LoadState.Ready)}
        onError={() => setState(LoadState.Failed)}
        className={`${className} ${state === LoadState.Ready ? '' : 'hidden'}`}
      />
    </>
  )
}
