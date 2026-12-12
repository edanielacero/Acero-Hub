'use client'

import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useGym } from './data'

/** Ancho de columna de todas las pantallas: es una app de teléfono. */
export function Pagina({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-md">{children}</main>
}

/**
 * El bloque azul de arriba. Llega hasta el borde superior (debajo de la barra
 * de estado en iOS) y su borde inferior es recto: las tarjetas de abajo se
 * apoyan sobre él con un margen negativo, que es lo que le da profundidad.
 */
export function Hero({ children, solapa = true }: { children: ReactNode; solapa?: boolean }) {
  return (
    <header className={`gym-hero px-5 pt-[calc(env(safe-area-inset-top)+18px)] ${solapa ? 'pb-14' : 'pb-8'}`}>
      {/* Fondo fijo de la barra de estado, como en Entrenar (cuyo encabezado ya
          es fijo): al bajar, el contenido no pasa por detrás de la hora. */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-[var(--gym-azul)]" />
      <div className="relative z-10">{children}</div>
    </header>
  )
}

/** Contenedor de tarjetas; la primera se monta sobre el azul. */
export function Cuerpo({ children, solapa = true }: { children: ReactNode; solapa?: boolean }) {
  return <div className={`relative z-10 space-y-4 px-4 ${solapa ? '-mt-9' : 'mt-4'}`}>{children}</div>
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`gym-card p-5 ${className}`}>{children}</section>
}

export function TituloTarjeta({ children, derecha }: { children: ReactNode; derecha?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="gym-titulo text-[18px]">{children}</h2>
      {derecha}
    </div>
  )
}

/** Carga y error de la primera traída, para que ninguna pantalla lo repita. */
export function Estado({ children }: { children: ReactNode }) {
  const { estado, recargar } = useGym()

  if (estado === 'cargando') {
    return (
      <Pagina>
        <Hero>
          <div className="h-3 w-28 animate-pulse rounded bg-white/25" />
          <div className="mt-4 h-10 w-44 animate-pulse rounded-lg bg-white/25" />
        </Hero>
        <Cuerpo>
          <div className="gym-card h-[200px] animate-pulse" />
          <div className="gym-card h-[120px] animate-pulse" />
        </Cuerpo>
      </Pagina>
    )
  }

  if (estado === 'error') {
    return (
      <Pagina>
        <Hero solapa={false}>
          <p className="gym-titulo text-[30px]">Sin conexión</p>
          <p className="mt-2 text-[15px] text-white/80">No se pudieron traer tus datos.</p>
          <button className="gym-btn gym-btn-blanco mt-6" onClick={() => void recargar()}>Reintentar</button>
        </Hero>
      </Pagina>
    )
  }

  return <>{children}</>
}

/** Hoja que sube desde abajo, con esquinas superiores redondeadas y asa. */
export function Hoja({ abierta, onCerrar, titulo, children }: {
  abierta: boolean
  onCerrar: () => void
  titulo: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!abierta) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    // Que la página de atrás no scrollee mientras la hoja está abierta.
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [abierta, onCerrar])

  if (!abierta) return null

  /*
    Portal a #gym-root: la hoja se abre desde dentro de una tarjeta, y el
    contenedor de tarjetas crea su propio contexto de apilamiento (z-10). Sin
    el portal, la barra de pestañas (z-40) quedaba POR ENCIMA de la hoja y
    tapaba su última opción. A #gym-root y no a body, para que siga leyendo
    las variables del tema.
  */
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={titulo}>
      <button
        aria-label="Cerrar"
        className="gym-velo absolute inset-0 bg-[rgba(11,20,48,0.45)]"
        onClick={onCerrar}
      />
      <div className="gym-hoja relative mx-auto flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[24px] bg-white">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--gym-borde)]" />
        <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-3">
          <h2 className="gym-titulo truncate text-[20px]">{titulo}</h2>
          <button onClick={onCerrar} className="gym-enlace shrink-0 text-[var(--gym-tinta-2)]">Cerrar</button>
        </div>
        <div className="overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.getElementById('gym-root') ?? document.body,
  )
}

/**
 * Fila de opción dentro de una hoja: ícono en su cuadro, la acción, y debajo
 * qué hace en palabras simples. A la derecha, un dato corto si hace falta.
 */
export function Opcion({ children, onClick, peligro, detalle, icono, descripcion }: {
  children: ReactNode
  onClick: () => void
  peligro?: boolean
  detalle?: string
  icono?: ReactNode
  descripcion?: string
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3.5 border-b border-[var(--gym-gris)] py-3 text-left last:border-b-0 active:opacity-60"
    >
      {icono && (
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${peligro ? 'bg-[var(--gym-rojo-tinte)] text-[var(--gym-rojo)]' : 'bg-[var(--gym-azul-tinte)] text-[var(--gym-azul)]'}`}>
          {icono}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-[16px] font-semibold ${peligro ? 'text-[var(--gym-rojo)]' : ''}`}>{children}</span>
        {descripcion && <span className="mt-0.5 block text-[13px] leading-snug text-[var(--gym-tinta-3)]">{descripcion}</span>}
      </span>
      {detalle && <span className="shrink-0 text-[14px] font-semibold text-[var(--gym-tinta-2)]">{detalle}</span>}
    </button>
  )
}

/** − número + para series y reps. */
export function Pasos({ valor, onCambio, min, max, etiqueta }: {
  valor: number
  onCambio: (n: number) => void
  min: number
  max: number
  etiqueta: string
}) {
  const boton = 'grid h-12 w-12 place-items-center rounded-xl bg-white text-[24px] font-semibold text-[var(--gym-azul)] shadow-[0_1px_2px_rgba(11,20,48,0.08)] active:scale-95 disabled:opacity-30'
  return (
    <div>
      <span className="text-[13px] font-medium text-[var(--gym-tinta-2)]">{etiqueta}</span>
      <div className="mt-1.5 flex items-center gap-2 rounded-2xl bg-[var(--gym-gris)] p-1.5">
        <button aria-label={`Menos ${etiqueta}`} className={boton} disabled={valor <= min} onClick={() => onCambio(Math.max(min, valor - 1))}>−</button>
        <span className="gym-num flex-1 text-center text-[30px]">{valor}</span>
        <button aria-label={`Más ${etiqueta}`} className={boton} disabled={valor >= max} onClick={() => onCambio(Math.min(max, valor + 1))}>+</button>
      </div>
    </div>
  )
}

/** Mensaje de error de una acción, debajo de donde ocurrió. */
export function Aviso({ texto }: { texto: string | null }) {
  if (!texto) return null
  return (
    <p role="alert" className="mt-3 rounded-xl bg-[var(--gym-rojo-tinte)] px-3.5 py-2.5 text-[14px] text-[var(--gym-rojo-hondo)]">
      {texto}
    </p>
  )
}

export function Check({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Flecha({ dir = 'der', className = '' }: { dir?: 'der' | 'izq'; className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden
      style={dir === 'izq' ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M3.5 9h10.5M10 4.5L14.5 9 10 13.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Trofeo de récord: forma propia, no depende solo del color. */
export function Trofeo({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-label="Récord" role="img">
      <path d="M7 3h10v2h3v2.5a4.5 4.5 0 0 1-4.1 4.48A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1a5 5 0 0 1-2.9-2.92A4.5 4.5 0 0 1 4 7.5V5h3V3Zm0 4H6v.5a2.5 2.5 0 0 0 1.2 2.13A5 5 0 0 1 7 8V7Zm10 0v1c0 .57-.07 1.12-.2 1.63A2.5 2.5 0 0 0 18 7.5V7h-1Z" fill="#E8A317" />
    </svg>
  )
}

/**
 * Separador de grupo muscular en las listas de ejercicios: el nombre en
 * versalitas sobre una raya, y a la derecha cuántos hay (o "sugeridos").
 */
export function SeparadorGrupo({ grupo, cantidad, detalle }: { grupo: string; cantidad?: number; detalle?: string }) {
  return (
    <div className="mt-6 flex items-baseline justify-between gap-3 border-b-2 border-[var(--gym-tinta)] pb-1.5 first:mt-4">
      <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--gym-tinta)]">{grupo}</h3>
      {(detalle || cantidad !== undefined) && (
        <span className="text-[12px] font-medium text-[var(--gym-tinta-3)]">{detalle ?? cantidad}</span>
      )}
    </div>
  )
}
