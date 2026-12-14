import { ESPALDA, FRENTE, SILUETA } from './cuerpo'
import { DE_PIERNA, musculosDe } from '@/lib/gym/calc'

/**
 * Íconos de Gym. Trazo de 2 px, puntas redondas, 24×24: el mismo idioma en
 * todos, para que se lean como una familia y no como una mezcla de sets.
 */

type P = { className?: string; size?: number }

function Base({ className = '', size = 20, children }: P & { children: React.ReactNode }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  )
}

/** Mancuerna: kilos. */
export const IcoPesa = (p: P) => (
  <Base {...p}>
    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
  </Base>
)

/** Flechas en círculo: repeticiones. */
export const IcoReps = (p: P) => (
  <Base {...p}>
    <path d="M17 2.5l3 3-3 3" /><path d="M4 11.5v-1a5 5 0 0 1 5-5h11" />
    <path d="M7 21.5l-3-3 3-3" /><path d="M20 12.5v1a5 5 0 0 1-5 5H4" />
  </Base>
)

/** Capas apiladas: series. */
export const IcoSeries = (p: P) => (
  <Base {...p}>
    <path d="M12 3 3 7.5l9 4.5 9-4.5L12 3Z" /><path d="m3 12 9 4.5 9-4.5" /><path d="m3 16.5 9 4.5 9-4.5" />
  </Base>
)

/** Reloj con flecha hacia atrás: la vez anterior. */
export const IcoAnterior = (p: P) => (
  <Base {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7.5V12l3 2" />
  </Base>
)

export const IcoLapiz = (p: P) => (
  <Base {...p}>
    <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" />
  </Base>
)

/** Dos flechas opuestas: cambiar por otro. */
export const IcoCambiar = (p: P) => (
  <Base {...p}>
    <path d="M16 3h5v5" /><path d="M21 3l-7 7" /><path d="M8 21H3v-5" /><path d="m3 21 7-7" />
  </Base>
)

/** Controles deslizantes: ajustar series y reps. */
export const IcoAjustar = (p: P) => (
  <Base {...p}>
    <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
    <circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" />
  </Base>
)

/** Eslabones: unir en biserie. */
export const IcoUnir = (p: P) => (
  <Base {...p}>
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </Base>
)

/** Eslabón cortado: separar de la biserie. */
export const IcoSeparar = (p: P) => (
  <Base {...p}>
    <path d="M18.8 13.6l1.7-1.7a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M5.2 10.4l-1.7 1.7a5 5 0 0 0 7 7l1.7-1.7" />
    <path d="M8 2v3M2 8h3M16 22v-3M22 16h-3" />
  </Base>
)

/** "Aa": renombrar. */
export const IcoNombre = (p: P) => (
  <Base {...p}>
    <path d="M3 19 8 5l5 14" /><path d="M4.8 14h6.4" /><path d="M20.5 19v-5.5a2.5 2.5 0 0 0-5 0" /><path d="M20.5 15.5h-2.5a2 2 0 0 0 0 4h2.5" />
  </Base>
)

export const IcoBasura = (p: P) => (
  <Base {...p}>
    <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M5.5 6l1 14h11l1-14" /><path d="M10 10.5v6M14 10.5v6" />
  </Base>
)

export const IcoMas = (p: P) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
)

export const IcoCalendario = (p: P) => (
  <Base {...p}>
    <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /><path d="M8 14h3v3H8z" />
  </Base>
)

/** Bandera de llegada: terminar el entrenamiento. */
export const IcoBandera = (p: P) => (
  <Base {...p}>
    <path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" />
  </Base>
)

export const IcoSeguir = (p: P) => (
  <Base {...p}><path d="M7 4.5v15l12-7.5-12-7.5Z" /></Base>
)

/** Flecha que vuelve: volver a la rutina base. */
export const IcoDeshacer = (p: P) => (
  <Base {...p}>
    <path d="M3 8h11a6 6 0 0 1 0 12H8" /><path d="M7 4 3 8l4 4" />
  </Base>
)

/** Avanzar saltando: saltar el ejercicio. */
export const IcoSaltar = (p: P) => (
  <Base {...p}>
    <path d="M4 5.5v13l8.5-6.5L4 5.5Z" /><path d="M12.5 5.5v13l8.5-6.5-8.5-6.5Z" />
  </Base>
)

export const IcoCheck = (p: P) => (
  <Base {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Base>
)

export const IcoChevron = ({ abierto = false, ...p }: P & { abierto?: boolean }) => (
  <Base {...p} className={`${p.className ?? ''} transition-transform ${abierto ? 'rotate-180' : ''}`}>
    <path d="m6 9 6 6 6-6" />
  </Base>
)

export const IcoCandado = (p: P) => (
  <Base {...p}>
    <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" /><path d="M12 14.5v2.5" />
  </Base>
)

export const IcoNota = (p: P) => (
  <Base {...p}>
    <path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9Z" /><path d="M14 3v6h6" /><path d="M8 13h8M8 17h5" />
  </Base>
)

/** Ojo: solo para mirar (la previa de la rutina, donde todavía no se anota nada). */
export const IcoOjo = (p: P) => (
  <Base {...p}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
  </Base>
)

export const IcoFlechaDer = (p: P) => (
  <Base {...p}><path d="M4 12h15M13 6l6 6-6 6" /></Base>
)

// ── Mapa muscular ────────────────────────────────────────────────────────────

const ESPEJO = 'matrix(-1 0 0 1 100 0)'
const PIEL = '#E7EBF2'
const MUSCULO = '#D3D9E5'

/**
 * La figura con los músculos del ejercicio en rojo: dice "qué se trabaja" de
 * un vistazo, sin depender de leer el nombre. Los músculos y el lado (frente o
 * espalda) salen del nombre; el grupo cargado es el respaldo si el nombre no
 * dice nada.
 *
 * `recorte` acerca la zona que importa (torso o piernas): en tamaño chico la
 * figura entera se vuelve un palito y no se distingue nada.
 */
export function MapaMuscular({ nombre, grupo, alto = 64, recorte = false, className = '' }: {
  nombre: string
  grupo: string | null | undefined
  alto?: number
  recorte?: boolean
  className?: string
}) {
  const { vista, musculos: rojos } = musculosDe(nombre, grupo)
  const formas = vista === 'espalda' ? ESPALDA : FRENTE
  const pierna = rojos.length > 0 && rojos.every(m => DE_PIERNA.includes(m))
  const caja = !recorte ? '0 0 100 200' : pierna ? '27 100 46 100' : '12 2 76 112'
  const [, , w, h] = caja.split(' ').map(Number)
  const musculos = formas.map((m, k) => (
    <path key={k} d={m.d} fill={rojos.includes(m.musculo) ? 'var(--gym-rojo)' : MUSCULO} />
  ))
  return (
    <svg className={className} width={(alto * w) / h} height={alto} viewBox={caja} aria-hidden>
      <ellipse cx="50" cy="15" rx="9.5" ry="11.5" fill={PIEL} />
      <path d={SILUETA} fill={PIEL} />
      <path d={SILUETA} fill={PIEL} transform={ESPEJO} />
      <g stroke="#fff" strokeWidth="1" strokeLinejoin="round">
        {musculos}
        <g transform={ESPEJO}>{musculos}</g>
      </g>
    </svg>
  )
}
