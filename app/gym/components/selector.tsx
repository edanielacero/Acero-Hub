'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { grupoSugerido, porGrupo } from '@/lib/gym/calc'
import type { Ejercicio, Objetivo } from '@/lib/gym/types'
import { useGym } from './data'
import { Aviso, Hoja, Pasos, SeparadorGrupo } from './ui'

/**
 * Para no arrancar con el catálogo vacío. No se guardan hasta que el usuario
 * elige uno: los demás usuarios del Hub no tienen por qué recibir ejercicios
 * que nunca pidieron.
 */
const SUGERIDOS: { grupo: string; nombres: string[] }[] = [
  { grupo: 'Pecho', nombres: ['Press banca', 'Press inclinado con mancuernas', 'Aperturas con mancuernas', 'Cruce de poleas', 'Fondos en paralelas'] },
  { grupo: 'Espalda', nombres: ['Dominadas', 'Jalón al pecho', 'Remo con barra', 'Remo con mancuerna', 'Peso muerto'] },
  { grupo: 'Piernas', nombres: ['Sentadilla', 'Prensa', 'Zancadas', 'Peso muerto rumano', 'Extensión de cuádriceps', 'Curl femoral', 'Elevación de talones'] },
  { grupo: 'Hombros', nombres: ['Press militar', 'Elevaciones laterales', 'Pájaros', 'Face pull'] },
  { grupo: 'Brazos', nombres: ['Curl con barra', 'Curl martillo', 'Extensión de tríceps en polea', 'Press francés'] },
  { grupo: 'Core', nombres: ['Crunch en polea', 'Elevación de piernas colgado', 'Rueda abdominal'] },
]

const normal = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Elegir un ejercicio del catálogo, de las sugerencias, o crear uno nuevo. */
export function SelectorEjercicio({ abierta, titulo, onCerrar, onElegir, excluir = [] }: {
  abierta: boolean
  titulo: string
  onCerrar: () => void
  onElegir: (e: Ejercicio) => void | Promise<void>
  /** Ids que ya están en el día: se muestran apagados. */
  excluir?: string[]
}) {
  const { ejercicios, crearEjercicio } = useGym()
  const [q, setQ] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const nq = normal(q)
  const propios = useMemo(
    () => porGrupo(
      ejercicios
        .filter(e => !nq || normal(e.nombre).includes(nq) || normal(e.grupo ?? '').includes(nq))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      e => e.grupo,
    ),
    [ejercicios, nq],
  )
  const tengo = useMemo(() => new Set(ejercicios.map(e => normal(e.nombre))), [ejercicios])
  const sugeridos = SUGERIDOS
    .map(g => ({ ...g, nombres: g.nombres.filter(n => !tengo.has(normal(n)) && (!nq || normal(n).includes(nq))) }))
    .filter(g => g.nombres.length)
  const exacto = nq !== '' && (tengo.has(nq) || SUGERIDOS.some(g => g.nombres.some(n => normal(n) === nq)))

  const cerrar = () => { setQ(''); setError(null); onCerrar() }

  const elegir = async (e: Ejercicio) => {
    setOcupado(true)
    await onElegir(e)
    setOcupado(false)
    setQ('')
  }

  const crear = async (nombre: string, grupo: string | null) => {
    setOcupado(true)
    setError(null)
    const r = await crearEjercicio(nombre, grupo)
    if (!r.ok) { setError(r.error); setOcupado(false); return }
    await elegir(r.valor)
  }

  return (
    <Hoja abierta={abierta} onCerrar={cerrar} titulo={titulo}>
      <input
        autoFocus
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Buscar o escribir uno nuevo"
        className="gym-campo gym-campo-texto sticky top-0 z-10"
        enterKeyHint="done"
      />
      <Aviso texto={error} />

      <div className={ocupado ? 'pointer-events-none opacity-50' : ''}>
        {q.trim() && !exacto && (
          <button
            onClick={() => void crear(q.trim(), grupoSugerido(q))}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-[var(--gym-azul-tinte)] px-4 py-3.5 text-left text-[var(--gym-azul)]"
          >
            <span className="text-[22px] font-bold leading-none">+</span>
            <span className="text-[16px]">Crear <b>«{q.trim()}»</b></span>
          </button>
        )}

        {propios.map(g => (
          <div key={g.grupo}>
            <SeparadorGrupo grupo={g.grupo} cantidad={g.items.length} />
            <ul>
              {g.items.map(e => {
                const ya = excluir.includes(e.id)
                return (
                  <li key={e.id}>
                    <button
                      onClick={() => void elegir(e)}
                      className="flex w-full items-center justify-between border-b border-[var(--gym-gris)] py-3.5 text-left active:opacity-60"
                    >
                      <span className={`text-[16px] font-semibold ${ya ? 'text-[var(--gym-tinta-3)]' : ''}`}>{e.nombre}</span>
                      {ya && <span className="text-[12px] text-[var(--gym-tinta-3)]">ya está</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}

        {sugeridos.map(g => (
          <div key={g.grupo}>
            <SeparadorGrupo grupo={g.grupo} detalle="sugeridos" />
            <ul>
              {g.nombres.map(n => (
                <li key={n}>
                  <button
                    onClick={() => void crear(n, g.grupo)}
                    className="flex w-full items-center justify-between border-b border-[var(--gym-gris)] py-3.5 text-left text-[var(--gym-tinta-2)] active:opacity-60"
                  >
                    <span className="text-[16px]">{n}</span>
                    <span className="text-[20px] font-semibold text-[var(--gym-azul)]">+</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Hoja>
  )
}

/** Series × reps de un ejercicio, con reps fijas o en rango. */
export function EditorObjetivo({ abierta, titulo, inicial, onCerrar, onGuardar, nota, extra }: {
  abierta: boolean
  titulo: string
  inicial: Objetivo
  onCerrar: () => void
  onGuardar: (o: Objetivo) => Promise<string | null> | void
  nota?: string
  /** Acciones de más debajo del formulario (mover, quitar). */
  extra?: ReactNode
}) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={titulo}>
      {/* Se monta de nuevo en cada apertura, así arranca siempre del valor actual. */}
      {abierta && <FormObjetivo inicial={inicial} onGuardar={onGuardar} nota={nota} />}
      {abierta && extra}
    </Hoja>
  )
}

function FormObjetivo({ inicial, onGuardar, nota }: {
  inicial: Objetivo
  onGuardar: (o: Objetivo) => Promise<string | null> | void
  nota?: string
}) {
  const [series, setSeries] = useState(inicial.series)
  const [min, setMin] = useState(inicial.repsMin)
  const [max, setMax] = useState(inicial.repsMax ?? inicial.repsMin + 2)
  const [rango, setRango] = useState(inicial.repsMax !== null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const guardar = async () => {
    setOcupado(true)
    setError(null)
    const e = await onGuardar({ series, repsMin: min, repsMax: rango && max > min ? max : null })
    setOcupado(false)
    if (e) setError(e)
  }

  return (
    <div className="pt-2">
      {nota && <p className="mb-4 text-[14px] text-[var(--gym-tinta-2)]">{nota}</p>}
      <Pasos etiqueta="Series" valor={series} onCambio={setSeries} min={1} max={20} />

      <div className="mt-5 flex gap-6 border-b border-[var(--gym-borde)]" role="tablist">
        <button role="tab" aria-selected={!rango} className="gym-tab" onClick={() => setRango(false)}>Reps fijas</button>
        <button role="tab" aria-selected={rango} className="gym-tab" onClick={() => setRango(true)}>Rango</button>
      </div>

      <div className={`mt-4 grid gap-4 ${rango ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <Pasos etiqueta={rango ? 'Desde' : 'Reps'} valor={min} onCambio={v => { setMin(v); if (v >= max) setMax(v + 1) }} min={1} max={rango ? 99 : 100} />
        {rango && <Pasos etiqueta="Hasta" valor={max} onCambio={setMax} min={min + 1} max={100} />}
      </div>

      <Aviso texto={error} />
      <button className="gym-btn gym-btn-azul mt-6 w-full" disabled={ocupado} onClick={() => void guardar()}>
        {ocupado ? 'Guardando…' : 'Listo'}
      </button>
    </div>
  )
}
