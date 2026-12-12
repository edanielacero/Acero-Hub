'use client'

import { useMemo, useState } from 'react'
import { nombreGrupo, objetivoTexto, precarga, ultimaVez, type ItemDelDia, type UltimaVez } from '@/lib/gym/calc'
import { corta } from '@/lib/gym/fechas'
import { kg, leerDecimal, limpiarDecimal, limpiarEntero, num, pesoACampo } from '@/lib/gym/numero'
import type { Serie, Sesion } from '@/lib/gym/types'
import { useGym } from './data'
import {
  IcoAjustar, IcoBasura, IcoCambiar, IcoCheck, IcoChevron, IcoFlechaDer, IcoLapiz,
  IcoNombre, IcoPesa, IcoReps, IcoSaltar, IcoSeparar, IcoSeries, IcoUnir, MapaMuscular,
} from './iconos'
import { EditorObjetivo, SelectorEjercicio } from './selector'
import { Aviso, Check, Hoja, Opcion, Trofeo } from './ui'

// ── Un bloque del día: un ejercicio suelto, o una biserie / triserie ─────────

type Borrador = { peso: string; reps: string }
type Marca = { peso: number; reps: number }
type TipoMenu = 'menu' | 'cambiar' | 'objetivo' | 'renombrar' | 'quitar'

const gana = (a: Marca, b: Marca) => a.peso > b.peso || (a.peso === b.peso && a.reps > b.reps)
const letra = (k: number) => String.fromCharCode(65 + k)
const hechas = (i: ItemDelDia) => i.series_.length
const repsTexto = (i: ItemDelDia) => (i.repsMax ? `${i.repsMin}–${i.repsMax}` : String(i.repsMin))

/** La mejor marca de un ejercicio antes de una fecha, para detectar récords. */
function techoAntes(ejercicioId: string, fecha: string, sesiones: Sesion[]): Marca | null {
  let techo: Marca | null = null
  for (const s of sesiones) {
    if (s.fecha >= fecha) continue
    for (const i of s.items) {
      if (i.ejercicioId !== ejercicioId) continue
      for (const x of i.series_) {
        const m = { peso: x.peso ?? 0, reps: x.reps }
        if (!techo || gana(m, techo)) techo = m
      }
    }
  }
  return techo
}

/** La serie más pesada; a igual peso, la de más reps. */
const mejorDe = (series_: Serie[]) =>
  series_.reduce<Serie | null>((a, b) => (!a || gana({ peso: b.peso ?? 0, reps: b.reps }, { peso: a.peso ?? 0, reps: a.reps }) ? b : a), null)

/**
 * Un ejercicio (o una biserie) dentro de la lista del día.
 *
 * Cerrado es una fila con su estado: hecho, saltado o pendiente. Abierto es la
 * tarjeta de trabajo: qué músculo, cuántas series y reps, lo de la vez pasada,
 * y la tabla para anotar. Con dos o más ejercicios las series van POR RONDA
 * —A1, B1, descanso, A2, B2…—, que es el orden en que de verdad se hacen.
 *
 * "Siguiente" no deja series colgando sin preguntar: si faltan, ofrece dejar
 * el ejercicio en las que se hicieron (solo para ese día) o saltarlo.
 */
export function Bloque({ fecha, items, hayAnterior, numero, total, abierto, saltado, siguiente, onAbrir, onCerrar, onSiguiente, onSaltar }: {
  fecha: string
  items: ItemDelDia[]
  hayAnterior: boolean
  numero: number
  total: number
  abierto: boolean
  saltado: boolean
  /** Nombre de lo que sigue, o null si este es el último pendiente. */
  siguiente: string | null
  onAbrir: () => void
  onCerrar: () => void
  onSiguiente: () => void
  onSaltar: () => void
}) {
  const { sesiones, ejercicios, nombreDe, guardarSerie, borrarSerie, cambiarItem, quitarItem, renombrarEjercicio } = useGym()
  const grupo = items.length > 1
  const grupoDe = (id: string) => ejercicios.find(e => e.id === id)?.grupo ?? null

  const previos = useMemo(() => new Map<string, UltimaVez | null>(
    items.map(i => [i.key, ultimaVez(i.ejercicioId, fecha, sesiones)]),
  ), [items, fecha, sesiones])
  const techos = useMemo(() => new Map<string, Marca | null>(
    items.map(i => [i.key, techoAntes(i.ejercicioId, fecha, sesiones)]),
  ), [items, fecha, sesiones])

  const [extra, setExtra] = useState(0)
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({})
  const [ocupadas, setOcupadas] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ tipo: TipoMenu; key: string } | null>(null)
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [pregunta, setPregunta] = useState<'dejar' | 'saltar' | null>(null)
  const [dejando, setDejando] = useState(false)

  const id = (item: ItemDelDia, k: number) => `${item.key}:${k}`
  const hecha = (item: ItemDelDia, k: number) => item.series_.find(s => s.n === k)
  const maxN = (item: ItemDelDia) => item.series_.reduce((m, s) => Math.max(m, s.n), 0)
  const filasDe = (item: ItemDelDia) => Math.max(item.series + extra, maxN(item), 1)
  const rondas = Math.max(...items.map(filasDe))
  const puedeQuitarFila = extra > 0 && items.every(i => filasDe(i) > maxN(i))

  const completo = items.every(i => hechas(i) >= i.series)
  const hechasB = Math.max(...items.map(hechas))
  const objetivoB = Math.max(...items.map(i => i.series))
  const unidad = grupo ? 'rondas' : 'series'

  /** Lo que muestra la fila: lo que se está tipeando, lo guardado, o lo de la vez anterior. */
  const valores = (item: ItemDelDia, k: number): Borrador => {
    const b = borradores[id(item, k)]
    if (b) return b
    const s = hecha(item, k)
    if (s) return { peso: pesoACampo(s.peso), reps: String(s.reps) }
    return precarga(k, previos.get(item.key) ?? null, item)
  }

  /** Sin tocar ni guardar: los números son la sugerencia de la vez anterior. */
  const sugerido = (item: ItemDelDia, k: number) => !borradores[id(item, k)] && !hecha(item, k)

  const tipear = (item: ItemDelDia, k: number, campo: keyof Borrador, v: string) =>
    setBorradores(b => ({ ...b, [id(item, k)]: { ...valores(item, k), [campo]: v } }))

  const olvidar = (clave: string) => setBorradores(b => { const c = { ...b }; delete c[clave]; return c })

  const ocupar = (clave: string, si: boolean) =>
    setOcupadas(prev => { const s = new Set(prev); if (si) s.add(clave); else s.delete(clave); return s })

  const confirmar = async (item: ItemDelDia, k: number) => {
    const v = valores(item, k)
    const reps = Number(v.reps)
    const quien = grupo ? `${letra(items.indexOf(item))}${k}` : `la serie ${k}`
    if (!v.reps || !Number.isInteger(reps)) { setError(`Faltan las reps de ${quien}`); return }
    setError(null)
    ocupar(id(item, k), true)
    const r = await guardarSerie(fecha, item, k, reps, leerDecimal(v.peso))
    ocupar(id(item, k), false)
    if (!r.ok) { setError(r.error); return }
    olvidar(id(item, k))
  }

  const alternar = async (item: ItemDelDia, k: number) => {
    if (ocupadas.has(id(item, k))) return
    const s = hecha(item, k)
    if (!s) return confirmar(item, k)
    // Al desmarcar se conservan los números en la fila, por si era para corregir.
    setBorradores(b => ({ ...b, [id(item, k)]: { peso: pesoACampo(s.peso), reps: String(s.reps) } }))
    ocupar(id(item, k), true)
    const r = await borrarSerie(s.id)
    ocupar(id(item, k), false)
    if (!r.ok) setError(r.error)
  }

  /** Corregir una serie ya confirmada: se guarda al salir del campo. */
  const alSalir = (item: ItemDelDia, k: number) => {
    const s = hecha(item, k)
    const b = borradores[id(item, k)]
    if (!s || !b) return
    if (b.reps === String(s.reps) && leerDecimal(b.peso) === s.peso) { olvidar(id(item, k)); return }
    void confirmar(item, k)
  }

  /**
   * Récord = supera todo lo de antes Y las series anteriores de hoy. Sin lo
   * segundo, un 85×7 seguido de un 85×6 marcaba récord en las dos filas.
   */
  const esRecord = (item: ItemDelDia, s: Serie | undefined) => {
    const techo = techos.get(item.key)
    if (!s || !techo) return false
    const esta = { peso: s.peso ?? 0, reps: s.reps }
    if (!gana(esta, techo)) return false
    return item.series_.every(x => x.n >= s.n || gana(esta, { peso: x.peso ?? 0, reps: x.reps }))
  }

  const cerrarMenu = () => setMenu(null)
  const enMenu = menu ? items.find(i => i.key === menu.key) ?? null : null
  const kMenu = enMenu ? items.indexOf(enMenu) : -1
  const nombreMenu = enMenu ? nombreDe(enMenu.ejercicioId) : ''

  async function quitar(item: ItemDelDia) {
    const r = await quitarItem(fecha, item)
    cerrarMenu()
    if (!r.ok) setError(r.error)
  }

  async function unir(item: ItemDelDia, si: boolean) {
    const r = await cambiarItem(fecha, item, { conAnterior: si })
    cerrarMenu()
    if (!r.ok) setError(r.error)
  }

  /** "Siguiente": directo si está completo; si no, pregunta. */
  const pedirSiguiente = () => {
    if (completo) return onSiguiente()
    setPregunta(items.some(i => hechas(i) > 0) ? 'dejar' : 'saltar')
  }

  /** Deja cada ejercicio en las series que se hicieron, solo para este día. */
  const dejar = async () => {
    setDejando(true)
    for (const i of items) {
      if (hechas(i) > 0 && hechas(i) < i.series) {
        // La API pide el objetivo entero: series sin reps no es un objetivo válido.
        const r = await cambiarItem(fecha, i, { series: hechas(i), repsMin: i.repsMin, repsMax: i.repsMax })
        if (!r.ok) { setError(r.error); setDejando(false); setPregunta(null); return }
      }
    }
    setDejando(false)
    setPregunta(null)
    // En una biserie, si uno de los dos no se tocó, el bloque queda saltado.
    if (items.some(i => hechas(i) === 0)) onSaltar()
    else onSiguiente()
  }

  const quitarDelDia = async () => {
    setDejando(true)
    for (const i of items) {
      const r = await quitarItem(fecha, i)
      if (!r.ok) { setError(r.error); break }
    }
    setDejando(false)
    setPregunta(null)
  }

  const nombres = items.map(i => nombreDe(i.ejercicioId))

  // ── Cerrado: una fila con su estado ──
  if (!abierto) {
    const mejor = mejorDe(items.flatMap(i => i.series_))
    const previo = previos.get(items[0].key)
    const ult = previo ? mejorDe(previo.series_) : null
    const sub = completo
      ? grupo
        ? `${hechasB} ${hechasB === 1 ? 'ronda' : 'rondas'} hechas`
        : `${hechasB} series · mejor ${mejor ? `${kg(mejor.peso)}${mejor.peso === null ? '' : ' kg'} × ${mejor.reps}` : ''}`
      : saltado
        ? `Saltado · ${hechasB} de ${objetivoB} ${unidad}`
        : hechasB > 0
          ? `${hechasB} de ${objetivoB} ${unidad} hechas`
          : `${objetivoTexto(items[0])} reps${ult && ult.peso !== null ? ` · últ. ${num(ult.peso)} kg` : ''}`
    return (
      <button
        onClick={onAbrir}
        aria-label={`${nombres.join(' + ')}: ${completo ? 'hecho' : saltado ? 'saltado' : 'pendiente'}. Abrir`}
        className={`gym-card flex w-full items-center gap-3 px-3.5 py-3 text-left active:opacity-70 ${saltado && !completo ? 'opacity-70' : ''}`}
      >
        <Estado completo={completo} saltado={saltado} numero={numero} parcial={hechasB > 0} />
        <span className="grid h-12 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--gym-fondo)]">
          <MapaMuscular nombre={nombres[0]} grupo={grupoDe(items[0].ejercicioId)} alto={44} recorte />
        </span>
        <span className="min-w-0 flex-1">
          {grupo && <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--gym-azul)]">{nombreGrupo(items.length)}</span>}
          <span className={`block truncate text-[16px] font-semibold ${completo ? 'text-[var(--gym-tinta-2)]' : ''}`}>{nombres.join(' + ')}</span>
          <span className="block truncate text-[13px] text-[var(--gym-tinta-3)]">{sub}</span>
        </span>
        <IcoChevron size={18} className="shrink-0 text-[var(--gym-tinta-3)]" />
      </button>
    )
  }

  // ── Abierto: la tarjeta de trabajo ──

  /** Las filas en el orden en que se ven: en un grupo, ronda por ronda. */
  const orden: [ItemDelDia, number][] = grupo
    ? Array.from({ length: rondas }, (_, r) => r + 1).flatMap(k => items.filter(i => k <= filasDe(i)).map(i => [i, k] as [ItemDelDia, number]))
    : Array.from({ length: filasDe(items[0]) }, (_, r) => [items[0], r + 1] as [ItemDelDia, number])
  /** La próxima serie por marcar: su casilla se marca más fuerte. */
  const proxima = (() => { const p = orden.find(([i, k]) => !hecha(i, k)); return p ? id(p[0], p[1]) : null })()

  /** Una fila de serie. En un grupo, la primera columna es la letra y la ronda. */
  const fila = (item: ItemDelDia, k: number) => {
    const s = hecha(item, k)
    const v = valores(item, k)
    const record = esRecord(item, s)
    const kItem = items.indexOf(item)
    const etiqueta = grupo ? `${letra(kItem)}${k}` : `serie ${k}`
    const ant = previos.get(item.key)?.series_.find(x => x.n === k)
    const sug = sugerido(item, k)
    return (
      <div key={id(item, k)} className={`grid grid-cols-[30px_62px_1fr_1fr_46px] items-center gap-1.5 py-1 ${s ? 'gym-fila-hecha' : ''}`}>
        <span className="relative text-center text-[15px] font-semibold text-[var(--gym-tinta-3)]">
          {grupo ? `${letra(kItem)}${k}` : k}
          {record && <Trofeo size={14} className="gym-golpe absolute -right-1.5 -top-2.5" />}
        </span>
        <span className="text-center leading-tight tabular-nums">
          {ant ? (
            <>
              <span className="block truncate text-[14px] text-[var(--gym-tinta-2)]">{kg(ant.peso)}{ant.peso === null ? '' : ' kg'}</span>
              <span className="block truncate text-[11px] text-[var(--gym-tinta-3)]">{ant.reps} reps</span>
            </>
          ) : <span className="text-[13px] text-[var(--gym-tinta-3)]">—</span>}
        </span>
        <input
          aria-label={`Kilos ${etiqueta}`}
          className={`gym-campo ${sug ? 'gym-campo-sugerido' : ''}`}
          inputMode="decimal"
          placeholder={s ? 'PC' : 'kg'}
          value={v.peso}
          onChange={e => tipear(item, k, 'peso', limpiarDecimal(e.target.value))}
          onBlur={() => alSalir(item, k)}
          onFocus={e => e.target.select()}
        />
        <input
          aria-label={`Reps ${etiqueta}`}
          className={`gym-campo ${sug ? 'gym-campo-sugerido' : ''}`}
          inputMode="numeric"
          value={v.reps}
          onChange={e => tipear(item, k, 'reps', limpiarEntero(e.target.value))}
          onBlur={() => alSalir(item, k)}
          onFocus={e => e.target.select()}
        />
        <button
          aria-label={s ? `Desmarcar ${etiqueta}` : `Marcar ${etiqueta} como hecha`}
          aria-pressed={Boolean(s)}
          className={`gym-casilla ${!s && id(item, k) === proxima ? 'gym-casilla-proxima' : ''} ${ocupadas.has(id(item, k)) ? 'opacity-50' : ''}`}
          onClick={() => void alternar(item, k)}
        >
          <Check />
        </button>
      </div>
    )
  }

  /** Qué ejercicio es: la figura con el músculo, el nombre y el objetivo en una línea. */
  const encabezado = (item: ItemDelDia, k: number) => {
    const nombre = nombreDe(item.ejercicioId)
    const musculo = grupoDe(item.ejercicioId)
    return (
      <div key={item.key} className={`flex items-center gap-3.5 ${grupo && k > 0 ? 'mt-3 border-t border-[var(--gym-gris)] pt-3' : ''}`}>
        <span className="relative grid h-[78px] w-[52px] shrink-0 place-items-center rounded-2xl bg-[var(--gym-fondo)]">
          <MapaMuscular nombre={nombre} grupo={musculo} alto={68} />
          {grupo && (
            <span className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-lg bg-[var(--gym-azul)] text-[12px] font-bold text-white">{letra(k)}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-[var(--gym-tinta-3)]">{musculo ?? 'Ejercicio'}</p>
          <h2 className="gym-titulo text-[20px] leading-tight">{nombre}</h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[14px] text-[var(--gym-tinta-2)]">
            <span className="inline-flex items-center gap-1.5"><IcoSeries size={15} className="text-[var(--gym-tinta-3)]" />{item.series} {item.series === 1 ? 'serie' : 'series'}</span>
            <span className="inline-flex items-center gap-1.5"><IcoReps size={15} className="text-[var(--gym-tinta-3)]" />{repsTexto(item)} reps</span>
          </p>
        </div>
        <button
          aria-label={`Editar ${nombre}`}
          className="-mr-1.5 grid h-10 w-10 shrink-0 place-items-center self-start rounded-xl text-[var(--gym-tinta-3)] active:bg-[var(--gym-gris)]"
          onClick={() => setMenu({ tipo: 'menu', key: item.key })}
        >
          <IcoLapiz size={19} />
        </button>
      </div>
    )
  }

  const titulo = grupo ? nombreGrupo(items.length) : 'Ejercicio'

  return (
    <section className="gym-card gym-card-activa overflow-hidden" aria-label={`${titulo} ${numero} de ${total}: ${nombres.join(' + ')}`}>
      {/* Cuál es, y cerrarlo */}
      <button onClick={onCerrar} aria-label="Cerrar este ejercicio" className="flex w-full items-center justify-between px-4 pb-1 pt-3 text-left text-[13px] text-[var(--gym-tinta-3)]">
        <span>{titulo} {numero} de {total}{completo ? ' · listo' : saltado ? ' · saltado' : ''}</span>
        <IcoChevron abierto size={18} />
      </button>

      <div className="px-4 pt-1">
        {grupo && (
          <p className="mb-3 flex items-start gap-2 text-[13px] leading-snug text-[var(--gym-tinta-2)]">
            <IcoUnir size={15} className="mt-px shrink-0 text-[var(--gym-azul)]" />
            Haz {items.map((_, k) => letra(k)).join(' y ')} seguidos y descansa al terminar cada ronda.
          </p>
        )}
        {items.map(encabezado)}
      </div>

      {/* La tabla */}
      <div className="mt-4 px-4">
        <div className="grid grid-cols-[30px_62px_1fr_1fr_46px] items-end gap-1.5 pb-1 text-[12px] text-[var(--gym-tinta-3)]">
          <span className="text-center">{grupo ? '' : 'Serie'}</span>
          <span className="text-center">Última vez</span>
          <span className="flex items-center justify-center gap-1"><IcoPesa size={13} /> kg</span>
          <span className="flex items-center justify-center gap-1"><IcoReps size={13} /> Reps</span>
          <span className="text-center">Hecha</span>
        </div>

        {grupo
          ? Array.from({ length: rondas }, (_, r) => r + 1).map(k => (
            <div key={k} className={k > 1 ? 'mt-1 border-t border-[var(--gym-gris)] pt-1' : ''}>
              {items.filter(i => k <= filasDe(i)).map(i => fila(i, k))}
            </div>
          ))
          : Array.from({ length: filasDe(items[0]) }, (_, r) => fila(items[0], r + 1))}

        <div className="flex items-center gap-5">
          <button className="gym-enlace py-2.5 text-[14px]" onClick={() => setExtra(x => x + 1)}>{grupo ? '+ Ronda' : '+ Serie'}</button>
          {puedeQuitarFila && (
            <button className="gym-enlace py-2.5 text-[14px] text-[var(--gym-tinta-3)]" onClick={() => setExtra(x => x - 1)}>
              {grupo ? 'Quitar ronda' : 'Quitar fila'}
            </button>
          )}
        </div>
        <Aviso texto={error} />
      </div>

      {/* Seguir */}
      <div className="px-4 pb-4 pt-1">
        <button className={`gym-btn w-full ${completo ? 'gym-btn-azul' : 'gym-btn-suave'}`} onClick={pedirSiguiente}>
          {siguiente
            ? <><span className="min-w-0 truncate">Siguiente: {siguiente}</span> <IcoFlechaDer size={18} className="shrink-0" /></>
            : <><IcoCheck size={18} /> Listo</>}
        </button>
      </div>

      {/* ── ¿Dejarlo en las series que lleva? ── */}
      <Hoja abierta={pregunta === 'dejar'} onCerrar={() => setPregunta(null)} titulo={`¿Dejarlo en ${hechasB} ${hechasB === 1 ? unidad.slice(0, -1) : unidad}?`}>
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--gym-gris)] p-3.5">
          <Pips hechas={hechasB} total={objetivoB} grande />
          <p className="text-[14px] text-[var(--gym-tinta-2)]">
            Llevas <b className="text-[var(--gym-tinta)]">{hechasB} de {objetivoB}</b> {unidad}{grupo ? '' : ` de ${nombres[0].toLowerCase()}`}.
          </p>
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--gym-tinta-2)]">
          Si lo dejas en {hechasB}, hoy cuenta como completo. Es solo para el {corta(fecha)}: tu rutina sigue con {objetivoB}.
        </p>
        <button className="gym-btn gym-btn-azul mt-5 w-full" disabled={dejando} onClick={() => void dejar()}>
          <IcoCheck size={18} /> {dejando ? 'Guardando…' : `Sí, dejar en ${hechasB} ${hechasB === 1 ? unidad.slice(0, -1) : unidad} hoy`}
        </button>
        <button className="gym-btn gym-btn-suave mt-2 w-full" onClick={() => setPregunta(null)}>
          No, voy a hacer {objetivoB - hechasB === 1 ? `la ${unidad.slice(0, -1)} que falta` : `las ${objetivoB - hechasB} que faltan`}
        </button>
      </Hoja>

      {/* ── Sin ninguna serie: saltar o quitar ── */}
      <Hoja abierta={pregunta === 'saltar'} onCerrar={() => setPregunta(null)} titulo="¿Saltar este ejercicio?">
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">No anotaste ninguna serie de {nombres.join(' + ').toLowerCase()}.</p>
        <Opcion
          icono={<IcoSaltar size={20} />}
          descripcion="Queda en la lista como saltado y puedes volver a él."
          onClick={() => { setPregunta(null); onSaltar() }}
        >Saltar por hoy</Opcion>
        <Opcion
          peligro
          icono={<IcoBasura size={20} />}
          descripcion="Lo saca solo de hoy. Tu rutina base no cambia."
          onClick={() => void quitarDelDia()}
        >Quitarlo de este día</Opcion>
        <button className="gym-btn gym-btn-suave mt-3 w-full" onClick={() => setPregunta(null)}>Volver</button>
      </Hoja>

      {/* ── Opciones de un ejercicio. Todas, salvo renombrar, valen solo para este día. ── */}
      <Hoja abierta={menu?.tipo === 'menu'} onCerrar={cerrarMenu} titulo={nombreMenu}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">Los cambios valen solo para el {corta(fecha)}.</p>
        <Opcion icono={<IcoCambiar size={20} />} descripcion="Otra máquina o variante, solo por hoy." onClick={() => menu && setMenu({ ...menu, tipo: 'cambiar' })}>
          Cambiar por otro ejercicio
        </Opcion>
        {enMenu && (
          <Opcion icono={<IcoAjustar size={20} />} descripcion="Cuántas series y repeticiones toca hoy." detalle={objetivoTexto(enMenu)} onClick={() => menu && setMenu({ ...menu, tipo: 'objetivo' })}>
            Ajustar series y reps
          </Opcion>
        )}
        {enMenu && kMenu > 0 && (
          <Opcion icono={<IcoSeparar size={20} />} descripcion="Se hace aparte, con su propio descanso." onClick={() => void unir(enMenu, false)}>
            Separar de la {nombreGrupo(items.length).toLowerCase()}
          </Opcion>
        )}
        {enMenu && kMenu === 0 && hayAnterior && (
          <Opcion icono={<IcoUnir size={20} />} descripcion="Hacerlo seguido del de arriba, como biserie." onClick={() => void unir(enMenu, true)}>
            Unir con el ejercicio de arriba
          </Opcion>
        )}
        <Opcion icono={<IcoNombre size={20} />} descripcion="Cambia el nombre en la rutina y en el historial." onClick={() => { setNuevoNombre(nombreMenu); if (menu) setMenu({ ...menu, tipo: 'renombrar' }) }}>
          Renombrar
        </Opcion>
        {enMenu && (
          <Opcion peligro icono={<IcoBasura size={20} />} descripcion="Solo de hoy. Tu rutina base no cambia." onClick={() => (enMenu.series_.length ? setMenu({ tipo: 'quitar', key: enMenu.key }) : void quitar(enMenu))}>
            Quitar de este día
          </Opcion>
        )}
      </Hoja>

      <SelectorEjercicio
        abierta={menu?.tipo === 'cambiar'}
        titulo="Cambiar por"
        onCerrar={cerrarMenu}
        onElegir={async e => {
          if (!enMenu) return
          const r = await cambiarItem(fecha, enMenu, { ejercicioId: e.id })
          if (!r.ok) setError(r.error)
          cerrarMenu()
        }}
      />

      <EditorObjetivo
        abierta={menu?.tipo === 'objetivo' && Boolean(enMenu)}
        titulo="Series y reps"
        nota={`Solo para el ${corta(fecha)}. La rutina base sigue igual.`}
        inicial={enMenu ?? items[0]}
        onCerrar={cerrarMenu}
        onGuardar={async o => {
          if (!enMenu) return null
          const r = await cambiarItem(fecha, enMenu, o)
          if (!r.ok) return r.error
          cerrarMenu()
          return null
        }}
      />

      <Hoja abierta={menu?.tipo === 'renombrar'} onCerrar={cerrarMenu} titulo="Renombrar">
        <p className="pb-3 text-[14px] text-[var(--gym-tinta-3)]">Cambia el nombre en la rutina y en todo el historial.</p>
        <input
          autoFocus
          className="gym-campo gym-campo-texto"
          value={nuevoNombre}
          maxLength={80}
          onChange={e => setNuevoNombre(e.target.value)}
        />
        <Aviso texto={error} />
        <button
          className="gym-btn gym-btn-azul mt-5 w-full"
          disabled={!nuevoNombre.trim()}
          onClick={async () => {
            if (!enMenu) return
            const r = await renombrarEjercicio(enMenu.ejercicioId, nuevoNombre)
            if (!r.ok) { setError(r.error); return }
            setError(null)
            cerrarMenu()
          }}
        >Guardar nombre</button>
      </Hoja>

      <Hoja abierta={menu?.tipo === 'quitar'} onCerrar={cerrarMenu} titulo="Quitar de este día">
        <p className="text-[15px] leading-relaxed text-[var(--gym-tinta-2)]">
          Se borran las <b className="text-[var(--gym-rojo)]">{enMenu?.series_.length ?? 0} series</b> que registraste de {nombreMenu.toLowerCase()} el {corta(fecha)}.
        </p>
        <button className="gym-btn gym-btn-rojo mt-6 w-full" onClick={() => enMenu && void quitar(enMenu)}>Quitar y borrar series</button>
      </Hoja>
    </section>
  )
}

/** Cuadritos: uno por serie, llenos los hechos. */
function Pips({ hechas, total, grande = false }: { hechas: number; total: number; grande?: boolean }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, k) => (
        <span
          key={k}
          className={`${grande ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} rounded-[3px] ${k < hechas ? 'bg-[var(--gym-azul)]' : 'border-[1.5px] border-[var(--gym-borde-fuerte)] bg-white'}`}
        />
      ))}
    </span>
  )
}

/** El círculo de la izquierda en la fila cerrada: número, hecho o saltado. */
function Estado({ completo, saltado, numero, parcial }: { completo: boolean; saltado: boolean; numero: number; parcial: boolean }) {
  if (completo) {
    return <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--gym-azul)] text-white"><IcoCheck size={18} /></span>
  }
  if (saltado) {
    return <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--gym-gris)] text-[var(--gym-tinta-3)]"><IcoSaltar size={15} /></span>
  }
  return (
    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-[14px] font-bold ${parcial ? 'border-[var(--gym-azul)] text-[var(--gym-azul)]' : 'border-[var(--gym-borde-fuerte)] text-[var(--gym-tinta-2)]'}`}>
      {numero}
    </span>
  )
}
