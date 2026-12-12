'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { agrupar, nivelRacha, racha, vistaDelDia, type ItemDelDia } from '@/lib/gym/calc'
import { DIAS, corta, hoy, larga, sumarDias } from '@/lib/gym/fechas'
import { fecha as validarFecha } from '@/lib/gym/validar'
import type { Ejercicio } from '@/lib/gym/types'
import { useGym } from '../components/data'
import { Bloque } from '../components/bloque'
import { IcoBandera, IcoCalendario, IcoDeshacer, IcoMas, IcoSeguir, IcoSeries } from '../components/iconos'
import { Mascota } from '../components/racha'
import { SelectorEjercicio } from '../components/selector'
import { Aviso, Cuerpo, Flecha, Hero, Hoja, Opcion, Pagina } from '../components/ui'
import { GymLink, useGymRouter } from '../router'

/** Objetivo por defecto de un ejercicio agregado solo para un día. */
const OBJ_NUEVO = { series: 3, repsMin: 10, repsMax: null }

/**
 * Entrenar: el día entero en una lista. El ejercicio en curso va abierto, con
 * su tabla para anotar; los demás, cerrados con su estado (hecho, saltado,
 * pendiente), y se puede abrir cualquiera: en el gimnasio la máquina que toca
 * no siempre está libre.
 *
 * Cada fecha monta su propio <Entreno>: lo saltado, lo terminado y el
 * ejercicio abierto se resuelven de cero al cambiar de día.
 */
export function EntrenarScreen() {
  const { query } = useGymRouter()
  const fecha = validarFecha(query.get('d')) ?? hoy()
  return <Entreno key={fecha} fecha={fecha} />
}

// ── Lo saltado y lo terminado ────────────────────────────────────────────────
//
// Vive en este teléfono y no en la base: es cómo se recorre el día, no un dato
// del entrenamiento. Si se pierde, lo peor que pasa es volver a ver abierto un
// ejercicio que se había saltado.

type Registro = { saltados: string[]; terminado: boolean }
const VACIO: Registro = { saltados: [], terminado: false }
const PREFIJO = 'gym-entreno:'

function leer(fecha: string): Registro {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIJO + fecha) ?? 'null')
    if (v && Array.isArray(v.saltados)) {
      return { saltados: v.saltados.filter((x: unknown) => typeof x === 'string'), terminado: v.terminado === true }
    }
  } catch { /* localStorage bloqueado o JSON roto: se arranca limpio */ }
  return VACIO
}

function useRegistro(fecha: string) {
  const [reg, setReg] = useState<Registro>(() => (typeof window === 'undefined' ? VACIO : leer(fecha)))

  const guardar = (r: Registro) => {
    setReg(r)
    try {
      if (!r.saltados.length && !r.terminado) localStorage.removeItem(PREFIJO + fecha)
      else localStorage.setItem(PREFIJO + fecha, JSON.stringify(r))
      // Lo de hace más de dos meses ya no se va a mirar.
      const corte = PREFIJO + sumarDias(hoy(), -60)
      for (let k = localStorage.length - 1; k >= 0; k--) {
        const clave = localStorage.key(k)
        if (clave?.startsWith(PREFIJO) && clave < corte) localStorage.removeItem(clave)
      }
    } catch { /* sin almacenamiento: queda en memoria hasta cambiar de día */ }
  }

  return {
    saltados: reg.saltados,
    terminado: reg.terminado,
    saltar: (key: string) => guardar({ ...reg, saltados: [...new Set([...reg.saltados, key])] }),
    terminar: () => guardar({ ...reg, terminado: true }),
    reanudar: () => guardar({ ...reg, terminado: false }),
    limpiar: () => guardar(VACIO),
  }
}

// ── La pantalla ──────────────────────────────────────────────────────────────

const completo = (b: ItemDelDia[]) => b.every(i => i.series_.length >= i.series)
const ARRIBA = '__arriba__'
const HUECO = '__hueco__'

function Entreno({ fecha }: { fecha: string }) {
  const { navigate } = useGymRouter()
  const { sesiones, rutina, dias, nombreDe, volverABase, agregarASesion } = useGym()
  const reg = useRegistro(fecha)

  const hoyF = hoy()
  const esHoy = fecha === hoyF
  const vista = useMemo(() => vistaDelDia(fecha, sesiones, rutina, dias), [fecha, sesiones, rutina, dias])
  const bloques = useMemo(() => agrupar(vista.items), [vista.items])
  const fuego = useMemo(() => racha(hoyF, sesiones, rutina, dias), [hoyF, sesiones, rutina, dias])

  const saltado = (b: ItemDelDia[]) => reg.saltados.includes(b[0].key)
  const cerrado = (b: ItemDelDia[]) => completo(b) || saltado(b)
  const pendiente = bloques.findIndex(b => !cerrado(b))
  const fin = bloques.length > 0 && (pendiente === -1 || reg.terminado)

  // undefined = lo decide la app (el primero pendiente); null = todos cerrados.
  const [elegido, setElegido] = useState<string | null | undefined>(undefined)
  const abierto = elegido === undefined ? (fin ? null : bloques[pendiente]?.[0].key ?? null) : elegido

  const [menu, setMenu] = useState(false)
  const [agregando, setAgregando] = useState(false)
  // Elegido en el selector, esperando que se toque en la lista dónde va.
  const [porUbicar, setPorUbicar] = useState<Ejercicio | null>(null)
  const [confirmarBase, setConfirmarBase] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Llevar a la vista un ejercicio recién abierto (o el resumen, arriba).
  const refs = useRef(new Map<string, HTMLDivElement>())
  const [irA, setIrA] = useState<string | null>(null)
  useEffect(() => {
    if (!irA) return
    if (irA === ARRIBA) { window.scrollTo({ top: 0, behavior: 'smooth' }); setIrA(null); return }
    if (irA === HUECO) {
      document.getElementById('gym-primer-hueco')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setIrA(null)
      return
    }
    const el = refs.current.get(irA)
    if (!el) return // todavía no está (recién agregado): se reintenta cuando llegue
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setIrA(null)
  }, [irA, bloques])

  // Al entrar a un día ya empezado, directo al ejercicio en curso.
  useEffect(() => {
    if (abierto && pendiente >= 2) refs.current.get(abierto)?.scrollIntoView({ block: 'start' })
    // Solo al montar.
  }, [])

  const abrir = (key: string | null) => { setElegido(key); if (key) setIrA(key) }

  /** El próximo sin cerrar después de `i` (y si no hay, desde el principio). */
  const siguienteDe = (i: number) => {
    for (let k = i + 1; k < bloques.length; k++) if (!cerrado(bloques[k])) return k
    for (let k = 0; k < i; k++) if (!cerrado(bloques[k])) return k
    return -1
  }
  const avanzar = (i: number) => {
    const k = siguienteDe(i)
    if (k === -1) { setElegido(null); setIrA(ARRIBA) } else abrir(bloques[k][0].key)
  }

  const ir = (f: string) => navigate(f === hoyF ? '/gym' : `/gym?d=${f}`)
  const tituloDia = vista.descanso ? 'Descanso' : vista.nombre || DIAS[vista.dia].largo
  const listos = bloques.filter(completo).length
  const nombreBloque = (b: ItemDelDia[]) => b.map(x => nombreDe(x.ejercicioId)).join(' + ')

  const terminar = () => { reg.terminar(); setMenu(false); setElegido(null); setIrA(ARRIBA) }
  const reanudar = () => { reg.reanudar(); setMenu(false); setElegido(undefined) }

  // Lo nuevo va de donde uno está en adelante: no antes de un ejercicio ya
  // empezado (con series anotadas o saltado). `desde` es el primer hueco válido.
  const empezado = (b: ItemDelDia[]) => saltado(b) || b.some(i => i.series_.length > 0)
  let desde = 0
  bloques.forEach((b, i) => { if (empezado(b)) desde = i + 1 })
  const ubicar = porUbicar !== null

  const [ubicando, setUbicando] = useState<number | null>(null)
  const agregar = async (e: Ejercicio, posicion: number | undefined, hueco = -1) => {
    setUbicando(hueco)
    const r = await agregarASesion(fecha, e.id, OBJ_NUEVO, posicion)
    setUbicando(null)
    setPorUbicar(null)
    if (!r.ok) { setError(r.error); return }
    if (reg.terminado) reg.reanudar()
    abrir(r.valor.id)
  }

  const reiniciar = async () => {
    if (!vista.sesion) return
    const r = await volverABase(vista.sesion.id)
    setConfirmarBase(false)
    if (!r.ok) { setError(r.error); return }
    reg.limpiar()
    setElegido(undefined)
  }

  // Lo del resumen.
  const series = vista.items.reduce((t, i) => t + i.series_.length, 0)
  const seriesObjetivo = vista.items.reduce((t, i) => t + Math.max(i.series, i.series_.length), 0)

  /** Un lugar donde poner lo nuevo: antes del bloque `j` (o al final). */
  const hueco = (j: number) => {
    // La posición cuenta ejercicios, no bloques: una biserie son dos.
    const posicion = bloques.slice(0, j).reduce((t, b) => t + b.length, 0)
    const ocupado = ubicando !== null
    return (
      <button
        id={j === desde ? 'gym-primer-hueco' : undefined}
        disabled={ocupado}
        onClick={() => porUbicar && void agregar(porUbicar, j === bloques.length ? undefined : posicion, j)}
        className="gym-hueco"
      >
        <IcoMas size={16} /> {ubicando === j ? 'Agregando…' : j === bloques.length ? 'Poner al final' : 'Poner aquí'}
      </button>
    )
  }

  return (
    <Pagina>
      {/* ── El día y cuánto falta ── */}
      <Hero>
        <div className="-mx-2 -mt-2 flex items-center">
          <button aria-label="Día anterior" className="grid h-10 w-10 place-items-center rounded-xl active:bg-white/10" onClick={() => ir(sumarDias(fecha, -1))}>
            <Flecha dir="izq" />
          </button>
          <span className="flex-1 text-center text-[14px] font-medium text-white/80">
            {esHoy ? `Hoy · ${corta(fecha)}` : larga(fecha)}
          </span>
          <button aria-label="Día siguiente" className="grid h-10 w-10 place-items-center rounded-xl active:bg-white/10" onClick={() => ir(sumarDias(fecha, 1))}>
            <Flecha />
          </button>
          <button aria-label="Opciones del día" className="grid h-10 w-10 place-items-center rounded-xl active:bg-white/10" onClick={() => setMenu(true)}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden fill="currentColor">
              <circle cx="4" cy="10" r="1.8" /><circle cx="10" cy="10" r="1.8" /><circle cx="16" cy="10" r="1.8" />
            </svg>
          </button>
        </div>

        <h1 className={`gym-titulo mt-2 ${tituloDia.length > 18 ? 'text-[26px]' : 'text-[32px]'}`}>{tituloDia}</h1>

        {bloques.length > 0 && (
          <>
            <div className="mt-3 flex items-center gap-4 text-[14px] text-white/85">
              <span className="flex items-center gap-1.5"><b className="text-white">{listos}</b> de {bloques.length} ejercicios</span>
              <span className="flex items-center gap-1.5"><IcoSeries size={15} /> <b className="text-white">{series}</b> de {seriesObjetivo} series</span>
            </div>
            <div className="mt-2.5 flex gap-1">
              {bloques.map(b => {
                const k = b[0].key
                return (
                  <button
                    key={k}
                    aria-label={`Abrir ${nombreBloque(b)}`}
                    onClick={() => abrir(k)}
                    className={`h-1.5 flex-1 rounded-sm transition-colors ${completo(b) ? 'bg-white' : k === abierto ? 'bg-white/70' : saltado(b) ? 'bg-white/40' : 'bg-white/20'}`}
                  />
                )
              })}
            </div>
          </>
        )}
      </Hero>

      <Cuerpo>
        {error && <Aviso texto={error} />}

        {/* ── Resumen al terminar ── */}
        {fin && (
          <section className="gym-card flex flex-col items-center px-5 pb-5 pt-6 text-center">
            <Mascota nivel={nivelRacha(fuego.dias)} className="h-[120px] w-[104px]" />
            <h2 className="gym-titulo mt-3 text-[26px]">{pendiente === -1 ? 'Entrenamiento completo' : 'Entrenamiento terminado'}</h2>
            <p className="mt-1.5 max-w-[300px] text-[15px] text-[var(--gym-tinta-2)]">
              {series === 0
                ? 'No anotaste series: este día no suma a la racha.'
                : fuego.dias > 0
                  ? `Racha de ${fuego.dias} ${fuego.dias === 1 ? 'día' : 'días'}. Chispa sigue prendida.`
                  : 'Bien hecho.'}
            </p>
            {reg.terminado && pendiente !== -1 && (
              <button className="gym-btn gym-btn-suave mt-5 w-full" onClick={reanudar}><IcoSeguir size={16} /> Reanudar entrenamiento</button>
            )}
          </section>
        )}

        {/* ── Sin ejercicios ── */}
        {bloques.length === 0 && (
          <section className="gym-card flex flex-col items-center px-6 py-8 text-center">
            {vista.descanso && <Mascota nivel={nivelRacha(fuego.dias)} className="mb-3 h-[110px] w-[96px]" />}
            <p className="gym-titulo text-[24px]">{vista.descanso ? 'Día libre' : 'Nada planeado'}</p>
            <p className="mt-2 max-w-[280px] text-[15px] text-[var(--gym-tinta-2)]">
              {vista.descanso
                ? 'Hoy toca recuperar. Descansar no corta la racha.'
                : `No hay ejercicios para el ${DIAS[vista.dia].largo.toLowerCase()}.`}
            </p>
            <button className="gym-btn gym-btn-suave mt-6" onClick={() => setAgregando(true)}>
              <IcoMas size={18} /> {vista.descanso ? 'Entrenar igual' : 'Agregar ejercicio'}
            </button>
            {!vista.descanso && <GymLink href="/gym/ajustes/rutina" className="gym-enlace mt-4">Armar la rutina</GymLink>}
          </section>
        )}

        {/* ── La lista del día ── */}
        {bloques.length > 0 && (
          <div className="space-y-2.5">
            {/* Eligiendo dónde va lo nuevo: el aviso queda a la vista al bajar. */}
            {ubicar && (
              <div className="sticky top-[calc(env(safe-area-inset-top)+8px)] z-30 flex items-center gap-3 rounded-2xl bg-[var(--gym-tinta)] py-2.5 pl-4 pr-2 text-white shadow-[0_10px_28px_rgba(10,20,50,.25)]">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-white/65">Toca dónde va</span>
                  <span className="block truncate text-[16px] font-semibold">{porUbicar.nombre}</span>
                </span>
                <button className="rounded-xl px-3 py-2.5 text-[15px] font-semibold active:bg-white/10" onClick={() => setPorUbicar(null)}>
                  Cancelar
                </button>
              </div>
            )}

            {bloques.map((b, i) => {
              const k = b[0].key
              const sig = siguienteDe(i)
              return (
                <Fragment key={k}>
                  {ubicar && i >= desde && hueco(i)}
                  <div
                    ref={el => { if (el) refs.current.set(k, el); else refs.current.delete(k) }}
                    className={`scroll-mt-[calc(env(safe-area-inset-top)+12px)] transition-opacity ${ubicar ? 'pointer-events-none' : ''} ${ubicar && i < desde ? 'opacity-45' : ''}`}
                  >
                    <Bloque
                      fecha={fecha}
                      items={b}
                      hayAnterior={i > 0}
                      numero={i + 1}
                      total={bloques.length}
                      abierto={!ubicar && k === abierto}
                      saltado={saltado(b)}
                      siguiente={sig === -1 ? null : nombreBloque(bloques[sig])}
                      onAbrir={() => abrir(k)}
                      onCerrar={() => setElegido(null)}
                      onSiguiente={() => avanzar(i)}
                      onSaltar={() => { reg.saltar(k); avanzar(i) }}
                    />
                  </div>
                </Fragment>
              )
            })}
            {ubicar && hueco(bloques.length)}

            {/* Terminar va una sola vez, al final de la lista. Agregar es ocasional:
                para lo de todos los días ya está la rutina base. */}
            {!ubicar && (
              <div className="flex flex-col items-center pt-3">
                {!fin && (
                  <button className="gym-btn w-full border border-[var(--gym-borde)] bg-white text-[var(--gym-tinta)]" onClick={terminar}>
                    <IcoBandera size={18} /> Terminar entrenamiento
                  </button>
                )}
                <button className="gym-enlace mt-2 flex items-center gap-1.5 py-2.5 text-[14px]" onClick={() => setAgregando(true)}>
                  <IcoMas size={16} /> Agregar ejercicio a este día
                </button>
              </div>
            )}
          </div>
        )}
      </Cuerpo>

      {/* ── Opciones del día ── */}
      <Hoja abierta={menu} onCerrar={() => setMenu(false)} titulo={tituloDia}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">
          {vista.sesion ? 'Este día tiene cambios propios.' : 'Es tu rutina base. Lo que cambies vale solo para este día.'}
        </p>
        <Opcion icono={<IcoMas size={20} />} descripcion="Suma un ejercicio solo a este día." onClick={() => { setMenu(false); setAgregando(true) }}>
          Agregar ejercicio
        </Opcion>
        {!esHoy && (
          <Opcion icono={<IcoCalendario size={20} />} descripcion={`Volver al ${corta(hoyF)}.`} onClick={() => { setMenu(false); ir(hoyF) }}>
            Ir a hoy
          </Opcion>
        )}
        {bloques.length > 0 && (reg.terminado
          ? <Opcion icono={<IcoSeguir size={20} />} descripcion="Seguir con lo que quedó pendiente." onClick={reanudar}>Reanudar entrenamiento</Opcion>
          : pendiente !== -1 && <Opcion icono={<IcoBandera size={20} />} descripcion="Cerrar el día; lo que falte queda sin hacer." onClick={terminar}>Terminar entrenamiento</Opcion>)}
        {vista.sesion && (
          <Opcion peligro icono={<IcoDeshacer size={20} />} descripcion="Deshace los cambios de este día." onClick={() => { setMenu(false); setConfirmarBase(true) }}>
            Volver a la rutina base
          </Opcion>
        )}
      </Hoja>

      <SelectorEjercicio
        abierta={agregando}
        titulo="Agregar a este día"
        excluir={vista.items.map(i => i.ejercicioId)}
        onCerrar={() => setAgregando(false)}
        onElegir={async e => {
          setAgregando(false)
          // Con un solo lugar posible no hay nada que elegir: va directo al final.
          if (desde >= bloques.length) void agregar(e, undefined)
          else { setPorUbicar(e); setIrA(HUECO) }
        }}
      />

      <Hoja abierta={confirmarBase} onCerrar={() => setConfirmarBase(false)} titulo="Volver a la rutina base">
        <p className="text-[15px] leading-relaxed text-[var(--gym-tinta-2)]">
          Este día vuelve a mostrar la rutina del {DIAS[vista.dia].largo.toLowerCase()}
          {series > 0
            ? <> y se borran las <b className="text-[var(--gym-rojo)]">{series} series</b> que registraste.</>
            : '.'}
        </p>
        <button className="gym-btn gym-btn-rojo mt-6 w-full" onClick={() => void reiniciar()}>
          {series > 0 ? 'Borrar y volver a la base' : 'Volver a la base'}
        </button>
      </Hoja>
    </Pagina>
  )
}
