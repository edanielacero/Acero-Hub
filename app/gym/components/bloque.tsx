'use client'

import { useMemo, useState } from 'react'
import { nombreGrupo, objetivoTexto, precarga, ultimaVez, type ItemDelDia, type UltimaVez } from '@/lib/gym/calc'
import { corta, hace } from '@/lib/gym/fechas'
import { leerDecimal, limpiarDecimal, limpiarEntero, num, pesoACampo } from '@/lib/gym/numero'
import type { Serie, Sesion } from '@/lib/gym/types'
import { useGym } from './data'
import { EditorObjetivo, SelectorEjercicio } from './selector'
import { Aviso, Check, Hoja, Opcion, Rombo } from './ui'

// ── Un bloque del día: un ejercicio suelto, o una biserie / triserie ─────────

type Borrador = { peso: string; reps: string }
type Marca = { peso: number; reps: number }
type TipoMenu = 'menu' | 'cambiar' | 'objetivo' | 'renombrar' | 'quitar'

const gana = (a: Marca, b: Marca) => a.peso > b.peso || (a.peso === b.peso && a.reps > b.reps)
const letra = (k: number) => String.fromCharCode(65 + k)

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

/**
 * Una tarjeta por bloque. Con un solo ejercicio, sus series en fila. Con dos o
 * más (biserie, triserie), las series van POR RONDA —A1, B1, descanso, A2,
 * B2…—, que es el orden en que de verdad se hacen.
 *
 * El estado de tipeo va por `key` de ejercicio, así una tarjeta puede llevar
 * varios sin que se mezclen sus filas.
 */
export function Bloque({ fecha, items, hayAnterior }: { fecha: string; items: ItemDelDia[]; hayAnterior: boolean }) {
  const { sesiones, nombreDe, guardarSerie, borrarSerie, cambiarItem, quitarItem, renombrarEjercicio } = useGym()
  const grupo = items.length > 1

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

  const id = (item: ItemDelDia, k: number) => `${item.key}:${k}`
  const hecha = (item: ItemDelDia, k: number) => item.series_.find(s => s.n === k)
  const maxN = (item: ItemDelDia) => item.series_.reduce((m, s) => Math.max(m, s.n), 0)
  const filasDe = (item: ItemDelDia) => Math.max(item.series + extra, maxN(item), 1)
  const rondas = Math.max(...items.map(filasDe))
  const puedeQuitarFila = extra > 0 && items.every(i => filasDe(i) > maxN(i))

  /** Lo que muestra la fila: lo que se está tipeando, lo guardado, o lo de la vez anterior. */
  const valores = (item: ItemDelDia, k: number): Borrador => {
    const b = borradores[id(item, k)]
    if (b) return b
    const s = hecha(item, k)
    if (s) return { peso: pesoACampo(s.peso), reps: String(s.reps) }
    return precarga(k, previos.get(item.key) ?? null, item)
  }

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

  const cerrar = () => setMenu(null)
  const enMenu = menu ? items.find(i => i.key === menu.key) ?? null : null
  const kMenu = enMenu ? items.indexOf(enMenu) : -1
  const nombreMenu = enMenu ? nombreDe(enMenu.ejercicioId) : ''

  async function quitar(item: ItemDelDia) {
    const r = await quitarItem(fecha, item)
    cerrar()
    if (!r.ok) setError(r.error)
  }

  async function unir(item: ItemDelDia, si: boolean) {
    const r = await cambiarItem(fecha, item, { conAnterior: si })
    cerrar()
    if (!r.ok) setError(r.error)
  }

  /** Una fila de serie. En un grupo, la primera columna es la letra del ejercicio. */
  const fila = (item: ItemDelDia, k: number) => {
    const s = hecha(item, k)
    const v = valores(item, k)
    const record = esRecord(item, s)
    const kItem = items.indexOf(item)
    const etiqueta = grupo ? `${letra(kItem)}${k}` : `serie ${k}`
    return (
      <div key={id(item, k)} className={`grid grid-cols-[30px_1fr_1fr_46px] items-center gap-2 px-1 py-1 ${s ? 'gym-fila-hecha' : ''}`}>
        <span className="relative text-[15px] font-semibold text-[var(--gym-tinta-2)]">
          {grupo
            ? <span className="grid h-[26px] w-[26px] place-items-center rounded-lg bg-[var(--gym-azul-tinte)] text-[13px] font-bold text-[var(--gym-azul)]">{letra(kItem)}</span>
            : k}
          {record && <Rombo size={9} className={`gym-golpe absolute -top-1 ${grupo ? 'left-5' : 'left-3'}`} />}
        </span>
        <input
          aria-label={`Kilos ${etiqueta}`}
          className="gym-campo"
          inputMode="decimal"
          placeholder={s ? 'PC' : 'kg'}
          value={v.peso}
          onChange={e => tipear(item, k, 'peso', limpiarDecimal(e.target.value))}
          onBlur={() => alSalir(item, k)}
          onFocus={e => e.target.select()}
        />
        <input
          aria-label={`Reps ${etiqueta}`}
          className="gym-campo"
          inputMode="numeric"
          value={v.reps}
          onChange={e => tipear(item, k, 'reps', limpiarEntero(e.target.value))}
          onBlur={() => alSalir(item, k)}
          onFocus={e => e.target.select()}
        />
        <button
          aria-label={s ? `Desmarcar ${etiqueta}` : `Marcar ${etiqueta} como hecha`}
          aria-pressed={Boolean(s)}
          className={`gym-casilla ${ocupadas.has(id(item, k)) ? 'opacity-50' : ''}`}
          onClick={() => void alternar(item, k)}
        >
          <Check />
        </button>
      </div>
    )
  }

  /** Nombre, objetivo y la última vez de un ejercicio, con su menú. */
  const encabezado = (item: ItemDelDia, k: number) => {
    const nombre = nombreDe(item.ejercicioId)
    const previo = previos.get(item.key)
    const ultima = previo?.series_.reduce((a, b) => ((b.peso ?? 0) > (a.peso ?? 0) ? b : a))
    const completo = item.series_.length >= item.series
    return (
      <div key={item.key} className={`flex items-start gap-3 pl-1 ${grupo && k > 0 ? 'mt-3' : ''}`}>
        {grupo && (
          <span className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg bg-[var(--gym-azul)] text-[13px] font-bold text-white">
            {letra(k)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className={`gym-titulo flex items-start gap-2 leading-tight ${grupo ? 'text-[17px]' : 'text-[19px]'}`}>
            <span>{nombre}</span>
            {completo && <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[var(--gym-azul)] text-white"><Check className="h-3.5 w-3.5" /></span>}
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--gym-tinta-3)]">
            <span className="font-semibold text-[var(--gym-tinta-2)]">{objetivoTexto(item)}</span>
            {' · '}
            {previo && ultima
              ? <>la última vez {ultima.peso === null ? '' : `${num(ultima.peso)} kg `}{hace(previo.fecha, fecha)}</>
              : 'primera vez'}
          </p>
        </div>
        <button aria-label={`Editar ${nombre}`} className="-mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--gym-tinta-3)] active:bg-[var(--gym-gris)]" onClick={() => setMenu({ tipo: 'menu', key: item.key })}>
          {/* Lápiz: dice "editar" mejor que tres puntos, que nadie asocia con cambiar las series. */}
          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
            <path d="m15 5 4 4" />
          </svg>
        </button>
      </div>
    )
  }

  return (
    <section className="gym-card px-4 pb-3 pt-4">
      {grupo && (
        <p className="mb-3 pl-1 text-[12px] font-semibold text-[var(--gym-azul)]">
          {nombreGrupo(items.length)} · seguidos, descansa al terminar cada ronda
        </p>
      )}

      {items.map(encabezado)}

      <div className="mt-3">
        <div className="grid grid-cols-[30px_1fr_1fr_46px] gap-2 px-1 pb-1 text-[12px] font-medium text-[var(--gym-tinta-3)]">
          <span>{grupo ? '' : 'Serie'}</span>
          <span className="text-center">kg</span>
          <span className="text-center">reps</span>
          <span />
        </div>

        {grupo
          ? Array.from({ length: rondas }, (_, r) => r + 1).map(k => (
            <div key={k} className={k > 1 ? 'mt-2 border-t border-[var(--gym-gris)] pt-2' : ''}>
              <p className="px-1 pb-0.5 text-[12px] font-semibold text-[var(--gym-tinta-3)]">Ronda {k}</p>
              {items.filter(i => k <= filasDe(i)).map(i => fila(i, k))}
            </div>
          ))
          : Array.from({ length: filasDe(items[0]) }, (_, r) => fila(items[0], r + 1))}

        <div className="mt-1 flex items-center gap-5 px-1">
          <button className="gym-enlace py-2" onClick={() => setExtra(x => x + 1)}>{grupo ? '+ Ronda' : '+ Serie'}</button>
          {puedeQuitarFila && (
            <button className="gym-enlace py-2 text-[var(--gym-tinta-3)]" onClick={() => setExtra(x => x - 1)}>
              {grupo ? 'Quitar ronda' : 'Quitar fila'}
            </button>
          )}
        </div>
        <Aviso texto={error} />
      </div>

      {/* Opciones de un ejercicio. Todas, salvo renombrar, valen solo para este día. */}
      <Hoja abierta={menu?.tipo === 'menu'} onCerrar={cerrar} titulo={nombreMenu}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">Los cambios valen solo para el {corta(fecha)}.</p>
        <Opcion onClick={() => menu && setMenu({ ...menu, tipo: 'cambiar' })}>Cambiar por otro ejercicio</Opcion>
        {enMenu && <Opcion onClick={() => menu && setMenu({ ...menu, tipo: 'objetivo' })} detalle={objetivoTexto(enMenu)}>Ajustar series y reps</Opcion>}
        {enMenu && kMenu > 0 && (
          <Opcion onClick={() => void unir(enMenu, false)}>Separar de la {nombreGrupo(items.length).toLowerCase()}</Opcion>
        )}
        {enMenu && kMenu === 0 && hayAnterior && (
          <Opcion onClick={() => void unir(enMenu, true)} detalle="biserie">Unir con el ejercicio de arriba</Opcion>
        )}
        <Opcion onClick={() => { setNuevoNombre(nombreMenu); if (menu) setMenu({ ...menu, tipo: 'renombrar' }) }} detalle="en todo">Renombrar</Opcion>
        {enMenu && (
          <Opcion peligro onClick={() => (enMenu.series_.length ? setMenu({ tipo: 'quitar', key: enMenu.key }) : void quitar(enMenu))}>
            Quitar de este día
          </Opcion>
        )}
      </Hoja>

      <SelectorEjercicio
        abierta={menu?.tipo === 'cambiar'}
        titulo="Cambiar por"
        onCerrar={cerrar}
        onElegir={async e => {
          if (!enMenu) return
          const r = await cambiarItem(fecha, enMenu, { ejercicioId: e.id })
          if (!r.ok) setError(r.error)
          cerrar()
        }}
      />

      <EditorObjetivo
        abierta={menu?.tipo === 'objetivo' && Boolean(enMenu)}
        titulo="Series y reps"
        nota={`Solo para el ${corta(fecha)}. La rutina base sigue igual.`}
        inicial={enMenu ?? items[0]}
        onCerrar={cerrar}
        onGuardar={async o => {
          if (!enMenu) return null
          const r = await cambiarItem(fecha, enMenu, o)
          if (!r.ok) return r.error
          cerrar()
          return null
        }}
      />

      <Hoja abierta={menu?.tipo === 'renombrar'} onCerrar={cerrar} titulo="Renombrar">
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
            cerrar()
          }}
        >Guardar nombre</button>
      </Hoja>

      <Hoja abierta={menu?.tipo === 'quitar'} onCerrar={cerrar} titulo="Quitar de este día">
        <p className="text-[15px] leading-relaxed text-[var(--gym-tinta-2)]">
          Se borran las <b className="text-[var(--gym-rojo)]">{enMenu?.series_.length ?? 0} series</b> que registraste de {nombreMenu.toLowerCase()} el {corta(fecha)}.
        </p>
        <button className="gym-btn gym-btn-rojo mt-6 w-full" onClick={() => enMenu && void quitar(enMenu)}>Quitar y borrar series</button>
      </Hoja>
    </section>
  )
}
