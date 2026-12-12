'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { agrupar, nivelRacha, nombreGrupo, progreso, racha, vistaDelDia, type ItemDelDia } from '@/lib/gym/calc'
import { DIAS, corta, hoy, larga, sumarDias } from '@/lib/gym/fechas'
import { fecha as validarFecha } from '@/lib/gym/validar'
import { num } from '@/lib/gym/numero'
import { useGym } from '../components/data'
import { Bloque } from '../components/bloque'
import { Mascota } from '../components/racha'
import { SelectorEjercicio } from '../components/selector'
import { Aviso, Check, Flecha, Hoja, Opcion } from '../components/ui'
import { GymLink, useGymRouter } from '../router'

/** Objetivo por defecto de un ejercicio agregado solo para un día. */
const OBJ_NUEVO = { series: 3, repsMin: 10, repsMax: null }

/**
 * Entrenar: una página por ejercicio (o por biserie), una debajo de la otra,
 * como un feed. La siguiente no existe hasta completar la actual, así que no
 * hay forma de pasarla de largo deslizando; para los días raros están
 * "Saltar ejercicio" y "Terminar".
 *
 * Cada fecha monta su propio <Entreno>: lo saltado, lo terminado y la página
 * en la que arranca se resuelven de cero al cambiar de día.
 */
export function EntrenarScreen() {
  const { query } = useGymRouter()
  const fecha = validarFecha(query.get('d')) ?? hoy()
  return <Entreno key={fecha} fecha={fecha} />
}

// ── Lo saltado y lo terminado ────────────────────────────────────────────────
//
// Vive en este teléfono y no en la base: es cómo se recorre el día, no un dato
// del entrenamiento. Si se pierde, lo peor que pasa es volver a ver una página.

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
const faltan = (b: ItemDelDia[]) => b.reduce((t, i) => t + Math.max(0, i.series - i.series_.length), 0)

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

  // La primera página sin cerrar es la "puerta": hasta ahí se puede bajar.
  const activo = bloques.findIndex(b => !cerrado(b))
  const limite = activo === -1 ? bloques.length - 1 : activo
  // Lo ya alcanzado no se vuelve a esconder: desmarcar una serie de más arriba
  // no puede hacer desaparecer la página en la que uno está parado.
  const [alcanzado, setAlcanzado] = useState(limite)
  useEffect(() => { if (limite > alcanzado) setAlcanzado(limite) }, [limite, alcanzado])
  const hasta = Math.max(limite, alcanzado)
  const visibles = bloques.slice(0, hasta + 1)
  const fin = bloques.length > 0 && (activo === -1 || reg.terminado)
  const bloqueado = !fin && activo !== -1 && activo >= hasta

  const scroller = useRef<HTMLDivElement>(null)
  const paginas = useRef<(HTMLElement | null)[]>([])
  const [actual, setActual] = useState(0)
  const [irA, setIrA] = useState<number | null>(null)
  const [niega, setNiega] = useState(0)
  const ultimoNiega = useRef(0)
  const toqueY = useRef(0)

  const [menu, setMenu] = useState(false)
  const [agregando, setAgregando] = useState(false)
  const [confirmarBase, setConfirmarBase] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Al entrar, directo a donde uno quedó: la puerta, o el resumen si ya terminó.
  useLayoutEffect(() => {
    const i = fin ? visibles.length : Math.max(0, limite)
    const el = paginas.current[i]
    if (el && scroller.current) scroller.current.scrollTop = el.offsetTop
    setActual(i)
    // Solo al montar: después manda el dedo.
  }, [])

  // Saltar, terminar o agregar llevan a una página que recién aparece.
  useEffect(() => {
    if (irA === null) return
    const el = paginas.current[irA]
    if (el) scroller.current?.scrollTo({ top: el.offsetTop, behavior: 'smooth' })
    setIrA(null)
  }, [irA, visibles.length, fin])

  const alDeslizar = () => {
    const sc = scroller.current
    if (!sc) return
    const medio = sc.scrollTop + sc.clientHeight / 2
    let i = 0
    paginas.current.forEach((el, k) => { if (el && el.offsetTop <= medio) i = k })
    setActual(i)
  }

  /** Empujar más allá de la puerta: no pasa nada, pero se avisa por qué. */
  const empujar = () => {
    const sc = scroller.current
    if (!bloqueado || !sc) return
    if (sc.scrollTop + sc.clientHeight < sc.scrollHeight - 4) return
    const ahora = Date.now()
    if (ahora - ultimoNiega.current < 700) return
    ultimoNiega.current = ahora
    setNiega(n => n + 1)
  }

  const ir = (f: string) => navigate(f === hoyF ? '/gym' : `/gym?d=${f}`)
  const tituloDia = vista.descanso ? 'Descanso' : vista.nombre || DIAS[vista.dia].largo
  const listos = bloques.filter(completo).length

  const saltar = (i: number) => { reg.saltar(bloques[i][0].key); setIrA(i + 1) }
  const terminar = () => { reg.terminar(); setMenu(false); setIrA(visibles.length) }
  const reanudar = () => { reg.reanudar(); setMenu(false); setIrA(Math.max(0, limite)) }

  const reiniciar = async () => {
    if (!vista.sesion) return
    const r = await volverABase(vista.sesion.id)
    setConfirmarBase(false)
    if (!r.ok) { setError(r.error); return }
    reg.limpiar()
    setAlcanzado(0)
    setIrA(0)
  }

  // Lo del resumen final.
  const series = vista.items.reduce((t, i) => t + i.series_.length, 0)
  const volumen = vista.items.reduce((t, i) => t + i.series_.reduce((v, s) => v + (s.peso ?? 0) * s.reps, 0), 0)
  const records = useMemo(() => {
    if (!fin) return 0
    const ids = [...new Set(vista.items.map(i => i.ejercicioId))]
    return ids.filter(id => progreso(id, sesiones).some(p => p.fecha === fecha && p.record)).length
  }, [fin, vista.items, sesiones, fecha])

  return (
    <main
      className="fixed inset-x-0 top-0 mx-auto flex max-w-md flex-col bg-[var(--gym-fondo)]"
      style={{ bottom: 'calc(63px + env(safe-area-inset-bottom))' }}
    >
      {/* ── Encabezado: el día y por dónde va ── */}
      <header className="gym-hero shrink-0 px-4 pb-4 pt-[calc(env(safe-area-inset-top)+8px)]">
        <div className="relative z-10">
          <div className="flex items-center">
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

          <div className="mt-1 flex items-end justify-between gap-3 px-1">
            <h1 className={`gym-titulo ${tituloDia.length > 18 ? 'text-[22px]' : 'text-[28px]'}`}>{tituloDia}</h1>
            {bloques.length > 0 && (
              <p className="gym-num shrink-0 pb-0.5 text-[24px]" aria-label={`${listos} de ${bloques.length} ejercicios listos`}>
                {listos}<span className="text-[16px] text-white/60"> / {bloques.length}</span>
              </p>
            )}
          </div>

          {bloques.length > 0 && (
            <div className="mt-3 flex gap-1 px-1">
              {bloques.map((b, i) => (
                <button
                  key={b[0].key}
                  disabled={i > hasta}
                  aria-label={`Ir al ejercicio ${i + 1}: ${b.map(x => nombreDe(x.ejercicioId)).join(' + ')}`}
                  onClick={() => setIrA(i)}
                  className={`flex-1 rounded-sm transition-all ${i === actual && !(fin && actual === visibles.length) ? 'h-[6px]' : 'mt-[1px] h-1'}
                    ${completo(b) ? 'bg-white' : i === actual ? 'bg-white/65' : saltado(b) ? 'bg-white/40' : 'bg-white/20'}`}
                />
              ))}
            </div>
          )}
        </div>
      </header>

      {error && <div className="px-4 pt-2"><Aviso texto={error} /></div>}

      {/* ── Las páginas ── */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          className="gym-paginas absolute inset-0 overflow-y-auto"
          onScroll={alDeslizar}
          onWheel={e => { if (e.deltaY > 0) empujar() }}
          onTouchStart={e => { toqueY.current = e.touches[0].clientY }}
          onTouchMove={e => { if (toqueY.current - e.touches[0].clientY > 30) empujar() }}
        >
          {bloques.length === 0 && (
            <section className="gym-pagina flex min-h-full flex-col items-center justify-center px-8 text-center">
              {vista.descanso && <Mascota nivel={nivelRacha(fuego.dias)} className="mb-4 h-[120px] w-[104px]" />}
              <p className="gym-titulo text-[26px]">{vista.descanso ? 'Día libre' : 'Nada planeado'}</p>
              <p className="mt-2 max-w-[280px] text-[15px] text-[var(--gym-tinta-2)]">
                {vista.descanso
                  ? 'Hoy toca recuperar. Descansar no corta la racha.'
                  : `No hay ejercicios para el ${DIAS[vista.dia].largo.toLowerCase()}.`}
              </p>
              <button className="gym-btn gym-btn-suave mt-6" onClick={() => setAgregando(true)}>
                <span className="text-[20px] leading-none">+</span> {vista.descanso ? 'Entrenar igual' : 'Agregar ejercicio'}
              </button>
              {!vista.descanso && <GymLink href="/gym/ajustes" className="gym-enlace mt-4">Armar la rutina</GymLink>}
            </section>
          )}

          {visibles.map((b, i) => {
            const hecho = completo(b)
            const esPuerta = i === hasta && !cerrado(b) && !reg.terminado
            const haySiguiente = i + 1 < visibles.length || fin
            const siguiente = bloques[i + 1]
            return (
              <section
                key={b[0].key}
                ref={el => { paginas.current[i] = el }}
                aria-label={`Ejercicio ${i + 1} de ${bloques.length}`}
                className="gym-pagina flex min-h-full flex-col px-4 pb-5 pt-4"
              >
                <div className="mb-3 flex items-baseline justify-between px-1">
                  <p className="gym-num text-[38px] text-[var(--gym-azul)]">
                    {i + 1}<span className="ml-1 text-[18px] text-[var(--gym-tinta-3)]">/ {bloques.length}</span>
                  </p>
                  {hecho ? (
                    <span className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--gym-azul)]"><Check className="h-4 w-4" /> Listo</span>
                  ) : saltado(b) ? (
                    <span className="text-[14px] font-semibold text-[var(--gym-tinta-3)]">Saltado</span>
                  ) : b.length > 1 ? (
                    <span className="text-[14px] font-semibold text-[var(--gym-tinta-3)]">{nombreGrupo(b.length)}</span>
                  ) : null}
                </div>

                <Bloque fecha={fecha} items={b} hayAnterior={i > 0} />

                <div className="mt-auto pt-5">
                  {esPuerta ? (
                    <>
                      <p key={niega} className={`flex items-center justify-center gap-2 text-[14px] font-medium text-[var(--gym-tinta-2)] ${niega ? 'gym-niega' : ''}`}>
                        <Candado />
                        Completa {faltan(b) === 1 ? 'la serie que falta' : `las ${faltan(b)} series que faltan`} para seguir
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button className="gym-btn gym-btn-suave" onClick={() => saltar(i)}>Saltar ejercicio</button>
                        <button className="gym-btn border border-[var(--gym-borde)] bg-white text-[var(--gym-tinta-2)]" onClick={terminar}>Terminar</button>
                      </div>
                    </>
                  ) : haySiguiente ? (
                    <button className="flex w-full flex-col items-center gap-1 py-2 text-[var(--gym-tinta-3)]" onClick={() => setIrA(i + 1)}>
                      <span className="text-[13px] font-medium">Desliza para seguir</span>
                      <span className="text-[15px] font-semibold text-[var(--gym-tinta)]">
                        {siguiente && i + 1 < visibles.length ? siguiente.map(x => nombreDe(x.ejercicioId)).join(' + ') : 'Resumen del entrenamiento'}
                      </span>
                      <svg className="gym-empuja mt-1" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gym-azul)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                  ) : null}
                </div>
              </section>
            )
          })}

          {fin && (
            <section
              ref={el => { paginas.current[visibles.length] = el }}
              aria-label="Resumen del entrenamiento"
              className="gym-pagina flex min-h-full flex-col items-center justify-center px-6 py-8 text-center"
            >
              <Mascota nivel={nivelRacha(fuego.dias)} className="h-[150px] w-[130px]" />
              <h2 className="gym-titulo mt-4 text-[30px]">{activo === -1 ? 'Entrenamiento completo' : 'Entrenamiento terminado'}</h2>
              <p className="mt-2 max-w-[300px] text-[15px] text-[var(--gym-tinta-2)]">
                {series === 0
                  ? 'No registraste series: este día no suma a la racha.'
                  : fuego.dias > 0
                    ? `Racha de ${fuego.dias} ${fuego.dias === 1 ? 'día' : 'días'}. Chispa sigue prendida.`
                    : 'Bien hecho.'}
              </p>

              {series > 0 && (
                <div className="mt-6 grid w-full grid-cols-3 gap-2">
                  <Dato valor={String(series)} nombre="series" />
                  <Dato valor={num(volumen, 0)} nombre="kg" />
                  <Dato valor={String(records)} nombre={records === 1 ? 'récord' : 'récords'} rojo={records > 0} />
                </div>
              )}

              <GymLink href="/gym/progreso" className="gym-btn gym-btn-azul mt-6 w-full">Ver mi progreso <Flecha /></GymLink>
              {reg.terminado && activo !== -1 && (
                <button className="gym-enlace mt-4 py-2" onClick={reanudar}>Reanudar entrenamiento</button>
              )}
            </section>
          )}
        </div>
      </div>

      {/* ── Opciones del día ── */}
      <Hoja abierta={menu} onCerrar={() => setMenu(false)} titulo={tituloDia}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">
          {vista.sesion ? 'Ajustado solo para este día.' : 'Rutina base. Los cambios valen solo para este día.'}
        </p>
        <Opcion onClick={() => { setMenu(false); setAgregando(true) }}>Agregar ejercicio</Opcion>
        {!esHoy && <Opcion onClick={() => { setMenu(false); ir(hoyF) }}>Ir a hoy</Opcion>}
        {bloques.length > 0 && (reg.terminado
          ? <Opcion onClick={reanudar}>Reanudar entrenamiento</Opcion>
          : activo !== -1 && <Opcion onClick={terminar}>Terminar entrenamiento</Opcion>)}
        {vista.sesion && <Opcion peligro onClick={() => { setMenu(false); setConfirmarBase(true) }}>Volver a la rutina base</Opcion>}
      </Hoja>

      <SelectorEjercicio
        abierta={agregando}
        titulo="Agregar a este día"
        excluir={vista.items.map(i => i.ejercicioId)}
        onCerrar={() => setAgregando(false)}
        onElegir={async e => {
          const r = await agregarASesion(fecha, e.id, OBJ_NUEVO)
          if (!r.ok) { setError(r.error); return }
          setAgregando(false)
          if (reg.terminado) reg.reanudar()
          setIrA(bloques.length)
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
    </main>
  )
}

function Dato({ valor, nombre, rojo = false }: { valor: string; nombre: string; rojo?: boolean }) {
  return (
    <div className="gym-card px-2 py-3">
      <p className={`gym-num text-[28px] ${rojo ? 'text-[var(--gym-rojo)]' : 'text-[var(--gym-tinta)]'}`}>{valor}</p>
      <p className="mt-1 text-[13px] text-[var(--gym-tinta-3)]">{nombre}</p>
    </div>
  )
}

function Candado() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}
