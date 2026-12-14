'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { DIAS_POR_VIDA, VIDAS_MAX, agrupar, nivelRacha, nombreGrupo, objetivoTexto, racha, semanaDeRacha, vistaDelDia, type ItemDelDia } from '@/lib/gym/calc'
import { DIAS, aFecha, corta, diaSemana, hoy, mesLargo, sumarDias } from '@/lib/gym/fechas'
import { fecha as validarFecha } from '@/lib/gym/validar'
import type { Ejercicio } from '@/lib/gym/types'
import { useGym } from '../components/data'
import { Bloque } from '../components/bloque'
import {
  IcoBandera, IcoCheck, IcoFlechaDer, IcoReps, IcoDeshacer, IcoLapiz, IcoMas, IcoOjo, IcoSeguir, IcoSeries, MapaMuscular,
} from '../components/iconos'
import { MenuEjercicio } from '../components/menu-ejercicio'
import { Chispita, Corazon, Llama, Mascota, Vidas } from '../components/racha'
import { SelectorEjercicio } from '../components/selector'
import { Aviso, Cuerpo, Flecha, Hero, Hoja, Opcion, Pagina } from '../components/ui'
import { GymLink, useGymRouter } from '../router'

/** Objetivo por defecto de un ejercicio agregado solo para un día. */
const OBJ_NUEVO = { series: 3, repsMin: 10, repsMax: null }

/**
 * Entrenar, en pasos:
 *
 *   portada  → Chispa, la racha y un botón ENTRENAR. Nada de la rutina todavía.
 *   previa   → el resumen de la rutina del día, con "Editar rutina de hoy" y "Empezar".
 *   edicion  → cambiar, ajustar, agregar o quitar ejercicios, solo para ese día.
 *   curso    → el entreno: se abre el ejercicio actual y los ya hechos; los que
 *              vienen van con candado hasta terminar el actual. "Terminar
 *              entrenamiento" se habilita recién con todo completo.
 *   fin      → solo Chispa y "Ver resumen de hoy".
 *   resumen  → lo que se entrenó, con todo abierto para corregir.
 *
 * Otros días no tienen portada: uno pasado con series va directo al resumen, y
 * uno sin entrenar (o futuro) a la previa.
 *
 * Cada fecha monta su propio <Entreno>: el paso, lo saltado y el ejercicio
 * abierto se resuelven de cero al cambiar de día.
 */
export function EntrenarScreen() {
  const { query } = useGymRouter()
  const fecha = validarFecha(query.get('d')) ?? hoy()
  return <Entreno key={fecha} fecha={fecha} />
}

// ── Cómo se va recorriendo el día ────────────────────────────────────────────
//
// Vive en este teléfono y no en la base: es cómo se recorre el día, no un dato
// del entrenamiento. Si se pierde, lo peor que pasa es volver a la portada de
// un día que ya se había empezado (y con la primera serie anotada, ni eso).
//
// Anota de qué sesión es (`sesion`: su id, o null si se empezó antes de que
// existiera). La base puede cambiar sin que el teléfono se entere (se borró la
// sesión, se volvió a la base, se tocó desde otro dispositivo): si la sesión
// anotada ya no es la del día, el registro no vale y se vuelve a la portada.

type Registro = { saltados: string[]; empezado: boolean; terminado: boolean; sesion?: string | null }
const VACIO: Registro = { saltados: [], empezado: false, terminado: false }
const PREFIJO = 'gym-entreno:'

function leer(fecha: string): Registro {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIJO + fecha) ?? 'null')
    if (v && Array.isArray(v.saltados)) {
      return {
        saltados: v.saltados.filter((x: unknown) => typeof x === 'string'),
        empezado: v.empezado === true,
        terminado: v.terminado === true,
        // Sin el campo (registros de antes de anotarlo) queda undefined.
        sesion: typeof v.sesion === 'string' || v.sesion === null ? v.sesion : undefined,
      }
    }
  } catch { /* localStorage bloqueado o JSON roto: se arranca limpio */ }
  return VACIO
}

const vacio = (r: Registro) => !r.saltados.length && !r.empezado && !r.terminado

/** `sesion`: el id de la sesión de ese día en la base, o null si no hay. */
function useRegistro(fecha: string, sesion: string | null) {
  const [guardado, setReg] = useState<Registro>(() => (typeof window === 'undefined' ? VACIO : leer(fecha)))

  const guardar = (r: Registro) => {
    setReg(r)
    try {
      if (vacio(r)) localStorage.removeItem(PREFIJO + fecha)
      else localStorage.setItem(PREFIJO + fecha, JSON.stringify(r))
      // Lo de hace más de dos meses ya no se va a mirar.
      const corte = PREFIJO + sumarDias(hoy(), -60)
      for (let k = localStorage.length - 1; k >= 0; k--) {
        const clave = localStorage.key(k)
        if (clave?.startsWith(PREFIJO) && clave < corte) localStorage.removeItem(clave)
      }
    } catch { /* sin almacenamiento: queda en memoria hasta cambiar de día */ }
  }

  // Huérfano: era de una sesión que ya no está, o es de antes de anotar la
  // sesión y hoy no hay ninguna. Si se empezó sin sesión y después apareció
  // (la primera serie la crea), se la adopta.
  const huerfano = !vacio(guardado) && (
    guardado.sesion === undefined ? sesion === null : guardado.sesion !== null && guardado.sesion !== sesion
  )
  const adoptar = !vacio(guardado) && !huerfano && guardado.sesion !== sesion
  useEffect(() => {
    if (huerfano) guardar(VACIO)
    else if (adoptar) guardar({ ...guardado, sesion })
  }, [huerfano, adoptar]) // eslint-disable-line react-hooks/exhaustive-deps
  const reg = huerfano ? VACIO : guardado

  return {
    ...reg,
    saltar: (key: string) => guardar({ ...reg, sesion, saltados: [...new Set([...reg.saltados, key])] }),
    empezar: () => guardar({ ...reg, sesion, empezado: true }),
    terminar: () => guardar({ ...reg, sesion, empezado: true, terminado: true }),
    limpiar: () => guardar(VACIO),
  }
}

// ── La pantalla ──────────────────────────────────────────────────────────────

type Paso = 'portada' | 'previa' | 'edicion' | 'curso' | 'fin' | 'resumen'

const completo = (b: ItemDelDia[]) => b.every(i => i.series_.length >= i.series)
const letra = (k: number) => String.fromCharCode(65 + k)
const ARRIBA = '__arriba__'
const HUECO = '__hueco__'
const TERMINAR = '__terminar__'

function Entreno({ fecha }: { fecha: string }) {
  const { navigate } = useGymRouter()
  const { sesiones, rutina, dias, feriados, marcas, marcarRacha, ejercicios, nombreDe, volverABase, agregarASesion } = useGym()
  const hoyF = hoy()
  const esHoy = fecha === hoyF
  const vista = useMemo(() => vistaDelDia(fecha, sesiones, rutina, dias, feriados), [fecha, sesiones, rutina, dias, feriados])
  const reg = useRegistro(fecha, vista.sesion?.id ?? null)
  const bloques = useMemo(() => agrupar(vista.items), [vista.items])
  const fuego = useMemo(() => racha(hoyF, sesiones, rutina, dias, feriados, marcas), [hoyF, sesiones, rutina, dias, feriados, marcas])
  /** La semana del día que se mira, para la tira de días de arriba. */
  const semana = useMemo(() => semanaDeRacha(hoyF, sesiones, rutina, dias, feriados, fecha, marcas), [hoyF, sesiones, rutina, dias, feriados, fecha, marcas])
  const estadoDia = semana.find(d => d.fecha === fecha)?.estado ?? 'futuro'

  const haySeries = vista.items.some(i => i.series_.length > 0)
  const saltado = (b: ItemDelDia[]) => reg.saltados.includes(b[0].key)
  const cerrado = (b: ItemDelDia[]) => completo(b) || saltado(b)
  /** El ejercicio que toca: el primero sin hacer ni saltar. */
  const actual = bloques.findIndex(b => !cerrado(b))
  const todoListo = bloques.length > 0 && actual === -1

  // Un "terminado" con el día sin completar tampoco vale (se borraron series
  // desde otro lado): se descarta entero y se vuelve a empezar.
  const vencido = reg.terminado && !todoListo
  const { limpiar } = reg
  useEffect(() => { if (vencido) limpiar() }, [vencido]) // eslint-disable-line react-hooks/exhaustive-deps
  const terminado = reg.terminado && !vencido
  const empezado = reg.empezado && !vencido

  // ── El paso ──
  const [ver, setVer] = useState<Paso | null>(null)
  // Cada día abre en su portada: hoy, con Chispa y ENTRENAR; los demás, con
  // su estado (entrenado, no entrenado, toca, descanso) y lo que se puede hacer.
  const pasoBase: Paso = esHoy
    ? terminado ? 'fin' : empezado || haySeries ? 'curso' : 'portada'
    : empezado && !terminado ? 'curso' : 'portada'
  const paso = ver ?? pasoBase

  // undefined = lo decide la app (el que toca); null = todos cerrados.
  const [elegido, setElegido] = useState<string | null | undefined>(undefined)
  const bloqueado = (i: number) => paso === 'curso' && actual !== -1 && i > actual && !cerrado(bloques[i])
  const abierto = elegido === undefined ? (paso === 'curso' && actual !== -1 ? bloques[actual][0].key : null) : elegido

  const [menu, setMenu] = useState(false)
  const [agregando, setAgregando] = useState(false)
  // Elegido en el selector, esperando que se toque en la lista dónde va.
  const [porUbicar, setPorUbicar] = useState<Ejercicio | null>(null)
  // En "Editar rutina de hoy": el ejercicio con el menú del lápiz abierto.
  const [editando, setEditando] = useState<{ item: ItemDelDia; bloque: ItemDelDia[]; i: number } | null>(null)
  const [confirmarBase, setConfirmarBase] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Llevar a la vista un ejercicio recién abierto, el botón de terminar, o arriba.
  const refs = useRef(new Map<string, HTMLDivElement>())
  const [irA, setIrA] = useState<string | null>(null)
  useEffect(() => {
    if (!irA) return
    if (irA === ARRIBA) { window.scrollTo({ top: 0, behavior: 'smooth' }); setIrA(null); return }
    if (irA === HUECO || irA === TERMINAR) {
      document.getElementById(irA === HUECO ? 'gym-primer-hueco' : 'gym-terminar')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setIrA(null)
      return
    }
    const el = refs.current.get(irA)
    if (!el) return // todavía no está (recién agregado): se reintenta cuando llegue
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setIrA(null)
  }, [irA, bloques])

  // Al volver a un día ya empezado, directo al ejercicio en curso.
  useEffect(() => {
    if (paso === 'curso' && abierto && actual >= 2) refs.current.get(abierto)?.scrollIntoView({ block: 'start' })
    // Solo al montar.
  }, [])

  const irAPaso = (p: Paso | null) => { setVer(p); setElegido(undefined); setPorUbicar(null); setIrA(ARRIBA) }

  const abrir = (key: string | null) => {
    const i = bloques.findIndex(b => b[0].key === key)
    if (i >= 0 && bloqueado(i)) return
    setElegido(key)
    if (key) setIrA(key)
  }

  /** El próximo sin cerrar después de `i` (y si no hay, desde el principio). */
  const siguienteDe = (i: number) => {
    for (let k = i + 1; k < bloques.length; k++) if (!cerrado(bloques[k])) return k
    for (let k = 0; k < i; k++) if (!cerrado(bloques[k])) return k
    return -1
  }
  const avanzar = (i: number) => {
    const k = siguienteDe(i)
    if (k !== -1) { setElegido(bloques[k][0].key); setIrA(bloques[k][0].key); return }
    // Era el último: queda todo cerrado y se lleva la vista al botón de terminar.
    setElegido(null)
    setIrA(paso === 'curso' ? TERMINAR : ARRIBA)
  }

  const ir = (f: string) => navigate(f === hoyF ? '/gym' : `/gym?d=${f}`)
  const tituloDia = vista.feriado && vista.descanso
    ? vista.feriado
    : vista.descanso ? 'Descanso' : vista.nombre || DIAS[vista.dia].largo
  const listos = bloques.filter(completo).length
  const nombreBloque = (b: ItemDelDia[]) => b.map(x => nombreDe(x.ejercicioId)).join(' + ')
  const grupoDe = (id: string) => ejercicios.find(e => e.id === id)?.grupo ?? null

  const empezar = () => { reg.empezar(); irAPaso(null) }
  const terminar = () => { if (!todoListo) return; reg.terminar(); setMenu(false); irAPaso(null) }

  // ── Agregar un ejercicio, eligiendo dónde va ──
  // Lo nuevo va de donde uno está en adelante: no antes de un ejercicio ya
  // empezado (con series anotadas o saltado). `desde` es el primer hueco válido.
  const empezadoB = (b: ItemDelDia[]) => saltado(b) || b.some(i => i.series_.length > 0)
  let desde = 0
  bloques.forEach((b, i) => { if (empezadoB(b)) desde = i + 1 })
  const ubicar = porUbicar !== null

  const [ubicando, setUbicando] = useState<number | null>(null)
  const agregar = async (e: Ejercicio, posicion: number | undefined, hueco = -1) => {
    setUbicando(hueco)
    const r = await agregarASesion(fecha, e.id, OBJ_NUEVO, posicion)
    setUbicando(null)
    setPorUbicar(null)
    if (!r.ok) { setError(r.error); return }
    if (paso === 'curso' || paso === 'resumen') abrir(r.valor.id)
  }

  /** Un lugar donde poner lo nuevo: antes del bloque `j` (o al final). */
  const hueco = (j: number) => {
    // La posición cuenta ejercicios, no bloques: una biserie son dos.
    const posicion = bloques.slice(0, j).reduce((t, b) => t + b.length, 0)
    return (
      <button
        key={`hueco-${j}`}
        id={j === desde ? 'gym-primer-hueco' : undefined}
        disabled={ubicando !== null}
        onClick={() => porUbicar && void agregar(porUbicar, j === bloques.length ? undefined : posicion, j)}
        className="gym-hueco"
      >
        <IcoMas size={16} /> {ubicando === j ? 'Agregando…' : j === bloques.length ? 'Poner al final' : 'Poner aquí'}
      </button>
    )
  }

  const reiniciar = async () => {
    if (!vista.sesion) return
    const r = await volverABase(vista.sesion.id)
    setConfirmarBase(false)
    if (!r.ok) { setError(r.error); return }
    reg.limpiar()
    irAPaso(null)
  }

  const series = vista.items.reduce((t, i) => t + i.series_.length, 0)
  /** Perfil nuevo: sin ningún ejercicio en la rutina base ni nada anotado ese día. */
  const sinRutina = rutina.length === 0 && series === 0
  const seriesObjetivo = vista.items.reduce((t, i) => t + Math.max(i.series, i.series_.length), 0)

  // ── Piezas ──

  /** La previa en fila: número (2A, 2B en un grupo), y si va seguido del siguiente. */
  const recorrido = bloques.flatMap((b, i) => b.map((item, k) => ({
    item,
    numero: b.length > 1 ? `${i + 1}${letra(k)}` : String(i + 1),
    grupo: b.length > 1 && k === 0 ? nombreGrupo(b.length) : null,
    conSiguiente: k < b.length - 1,
  })))

  /** El aviso de "toca dónde va", fijo arriba mientras se elige. */
  const avisoUbicar = ubicar && (
    <div className="sticky top-[calc(env(safe-area-inset-top)+8px)] z-30 flex items-center gap-3 rounded-2xl bg-[var(--gym-tinta)] py-2.5 pl-4 pr-2 text-white shadow-[0_10px_28px_rgba(10,20,50,.25)]">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-white/65">Toca dónde va</span>
        <span className="block truncate text-[16px] font-semibold">{porUbicar.nombre}</span>
      </span>
      <button className="rounded-xl px-3 py-2.5 text-[15px] font-semibold active:bg-white/10" onClick={() => setPorUbicar(null)}>
        Cancelar
      </button>
    </div>
  )

  /** Un bloque como tarjeta, sin tabla, para editar la rutina del día (con el lápiz). */
  const tarjeta = (b: ItemDelDia[], i: number, editar: boolean) => (
    <div key={b[0].key} className={`gym-card px-3.5 py-1 ${ubicar && i < desde ? 'opacity-45' : ''}`}>
      {b.length > 1 && (
        <p className="pt-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--gym-azul)]">{nombreGrupo(b.length)}</p>
      )}
      {b.map((it, k) => {
        const nombre = nombreDe(it.ejercicioId)
        return (
          <div key={it.key} className={`flex items-center gap-3 py-2.5 ${k ? 'border-t border-[var(--gym-gris)]' : ''}`}>
            <span className="w-7 shrink-0 text-center text-[15px] font-bold text-[var(--gym-tinta-3)]">{b.length > 1 ? `${i + 1}${letra(k)}` : i + 1}</span>
            <span className="grid h-12 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--gym-fondo)]">
              <MapaMuscular nombre={nombre} grupo={grupoDe(it.ejercicioId)} alto={44} recorte />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">{nombre}</span>
              <span className="block text-[13px] text-[var(--gym-tinta-3)]">{objetivoTexto(it)} reps</span>
            </span>
            {editar && (
              <button
                aria-label={`Editar ${nombre}`}
                disabled={ubicar}
                className="-mr-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--gym-tinta-3)] active:bg-[var(--gym-gris)]"
                onClick={() => setEditando({ item: it, bloque: b, i })}
              >
                <IcoLapiz size={19} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )

  const mensajeRacha = fuego.dias > 0
    ? `Racha de ${fuego.dias} ${fuego.dias === 1 ? 'día' : 'días'}.`
    : 'Todavía sin racha.'

  /** Debajo de la racha, solo si dice algo que no sea obvio. */
  const mensajeHoy = vista.descanso
    ? vista.feriado ? `Hoy es feriado: ${vista.feriado}. Descansar no corta la racha.` : 'Hoy toca descansar. Descansar no corta la racha.'
    : bloques.length === 0 ? `No hay ejercicios para el ${DIAS[vista.dia].largo.toLowerCase()}.`
      : null

  // ── Racha cortada ──
  // Se muestra en la portada de hoy. Si alcanzan las vidas, es obligatorio
  // usarlas (no hay "empezar de cero"); si no, solo queda empezar de cero.
  // Sin vidas y con una racha corta (1 o 2 días) no vale la pena interrumpir.
  const corte = fuego.corte
  const cortada = paso === 'portada' && esHoy && !sinRutina && corte && (corte.puede || corte.racha >= 3) ? corte : null
  const [decidiendo, setDecidiendo] = useState(false)
  const [errorCorte, setErrorCorte] = useState<string | null>(null)
  const decidirCorte = async (tipo: 'vida' | 'reinicio') => {
    if (!corte) return
    setDecidiendo(true); setErrorCorte(null)
    const r = await marcarRacha(tipo, corte.dias)
    setDecidiendo(false)
    if (!r.ok) setErrorCorte(r.error)
  }
  const faltaste = corte
    ? `No entrenaste ${corte.dias.map(f => `el ${DIAS[diaSemana(f)].largo.toLowerCase()} ${aFecha(f).getDate()}`).join(corte.dias.length > 2 ? ', ' : ' ni ')}.`
    : ''

  /** La portada de otro día: qué pasó (o qué toca) y el botón que corresponde. */
  const otroDia: { etiqueta: string; detalle: string | null; accion: { texto: string; paso: Paso; estilo: string } | null } = (() => {
    const registrar = { texto: 'Registrar este día', paso: (bloques.length ? 'previa' : 'edicion') as Paso, estilo: 'gym-btn-suave' }
    switch (estadoDia) {
      case 'hecho':
        return {
          etiqueta: 'Entrenado',
          detalle: `${series} ${series === 1 ? 'serie anotada' : 'series anotadas'}.`,
          accion: { texto: 'Ver resumen', paso: 'resumen', estilo: 'gym-btn-azul' },
        }
      case 'perdido':
        return { etiqueta: 'No entrenado', detalle: 'Si entrenaste y no lo anotaste, todavía puedes registrarlo.', accion: registrar }
      case 'salvado':
        return { etiqueta: 'Salvado con una vida', detalle: 'No entrenaste, pero una vida mantuvo tu racha.', accion: registrar }
      case 'previo':
        return { etiqueta: 'Sin registro', detalle: null, accion: registrar }
      case 'descanso':
        return {
          etiqueta: vista.feriado ? 'Feriado' : 'Descanso',
          detalle: 'Descansar no corta la racha.',
          accion: fecha < hoyF ? { ...registrar, texto: 'Registrar un entreno' } : null,
        }
      default:
        return {
          etiqueta: `Toca el ${DIAS[vista.dia].largo.toLowerCase()}`,
          detalle: null,
          accion: bloques.length ? { texto: 'Ver rutina', paso: 'previa', estilo: 'gym-btn-suave' } : { texto: 'Armar este día', paso: 'edicion', estilo: 'gym-btn-suave' },
        }
    }
  })()

  // ── La barra azul ──
  // En casa (portada y fin) es la tira de días: ahí se cambia de fecha. Una vez
  // que se toca ENTRENAR ya no se cambia de día: la barra lleva el título.
  const enCasa = paso === 'portada' || paso === 'fin'
  /** A dónde lleva la flecha de volver, o false si no hay (en pleno entreno). */
  const atras: Paso | null | false = paso === 'previa' ? null
    : paso === 'edicion' ? (bloques.length ? 'previa' : null)
    : paso === 'resumen' ? null
    : false
  const encabezado = {
    previa: esHoy ? 'Revisa tu rutina de hoy' : `Revisa la rutina del ${corta(fecha)}`,
    edicion: rutina.length === 0
      ? (esHoy ? 'Entreno libre de hoy' : `Entreno libre del ${corta(fecha)}`)
      : esHoy ? 'Editar rutina de hoy' : `Editar rutina del ${corta(fecha)}`,
    curso: esHoy ? `Hoy · ${corta(fecha)}` : `${DIAS[vista.dia].largo} ${corta(fecha)}`,
    resumen: esHoy ? 'Resumen de hoy' : `Resumen del ${corta(fecha)}`,
  }[paso as 'previa' | 'edicion' | 'curso' | 'resumen']
  const nivel = nivelRacha(fuego.dias)

  const opciones = (
    <button aria-label="Opciones del día" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl active:bg-white/10" onClick={() => setMenu(true)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden fill="currentColor">
        <circle cx="4" cy="10" r="1.8" /><circle cx="10" cy="10" r="1.8" /><circle cx="16" cy="10" r="1.8" />
      </svg>
    </button>
  )

  /** La tira de días: la semana de la fecha que se mira, con lo entrenado marcado. */
  const tira = (
    <>
      <div className="-mt-1 flex min-h-10 items-center gap-1">
        <p className="text-[22px] font-bold leading-tight">{mesLargo(fecha)}</p>
        {/* En la semana de hoy, hoy ya está en la tira: el atajo solo hace falta afuera. */}
        {!semana.some(d => d.fecha === hoyF) && (
          <button className="ml-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold active:bg-white/25" onClick={() => ir(hoyF)}>
            Hoy
          </button>
        )}
      </div>
      {/* Los triángulos van pegados a la tira: se lee que cambian de semana, no de día. */}
      <div className="-mx-3 mt-3 flex items-stretch">
        <button aria-label="Semana anterior" className="grid w-6 shrink-0 place-items-center rounded-lg text-white/80 active:bg-white/10" onClick={() => ir(sumarDias(fecha, -7))}>
          <Triangulo dir="izq" />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-1">
        {semana.map(d => {
          const sel = d.fecha === fecha
          const deHoy = d.fecha === hoyF
          return (
            <button
              key={d.fecha}
              aria-label={`${DIAS[d.dia].largo} ${corta(d.fecha)}${d.estado === 'hecho' ? ', entrenado' : ''}`}
              aria-current={sel ? 'date' : undefined}
              onClick={() => ir(d.fecha)}
              className={`gym-dia ${sel ? 'gym-dia-sel' : ''}`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] opacity-75">{deHoy ? 'Hoy' : DIAS[d.dia].letra}</span>
              <span className="gym-num text-[19px] leading-none">{aFecha(d.fecha).getDate()}</span>
              <span className="grid h-3 place-items-center">
                {d.estado === 'hecho'
                  ? <Chispita className="h-3 w-3" color={sel ? 'var(--gym-rojo)' : 'var(--gym-oro)'} />
                  : d.estado === 'perdido' ? <span className={`h-1.5 w-1.5 rounded-full ${sel ? 'bg-[var(--gym-borde-fuerte)]' : 'bg-white/35'}`} />
                    : d.estado === 'salvado' ? <Corazon className="h-3 w-3" /> : null}
              </span>
            </button>
          )
        })}
        </div>
        <button aria-label="Semana siguiente" className="grid w-6 shrink-0 place-items-center rounded-lg text-white/80 active:bg-white/10" onClick={() => ir(sumarDias(fecha, 7))}>
          <Triangulo />
        </button>
      </div>
    </>
  )

  return (
    <Pagina>
      <Hero>
        {enCasa ? tira : (
          <>
            <div className="-mx-2 -mt-2 flex items-center">
              {atras !== false
                ? (
                  <button aria-label="Volver" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl active:bg-white/10" onClick={() => irAPaso(atras)}>
                    <Flecha dir="izq" />
                  </button>
                )
                : <span className="w-2" />}
              <span className="min-w-0 flex-1 truncate px-1 text-[14px] font-medium text-white/80">{encabezado}</span>
              {opciones}
            </div>
            <h1 className={`gym-titulo mt-1.5 ${tituloDia.length > 18 ? 'text-[26px]' : 'text-[32px]'}`}>{tituloDia}</h1>
            {paso === 'previa' && (
              // Estados, no botones: dónde estás ahora y qué viene después.
              <p className="mt-4 flex items-center gap-3.5 pl-1 text-[21px] leading-none" aria-label="Estado: revisando. Después: entrenando">
                <span className="flex items-center gap-2.5 font-bold text-white">
                  <span className="h-3.5 w-3.5 rounded-full bg-white shadow-[0_0_0_5px_rgba(255,255,255,0.25)]" aria-hidden />
                  Revisando
                </span>
                <IcoFlechaDer size={24} className="text-white/70" aria-hidden />
                <span className="flex items-center gap-2.5 font-semibold text-white/60">
                  <span className="h-3.5 w-3.5 rounded-full border-[2.5px] border-white/60" aria-hidden />
                  Entrenando
                </span>
              </p>
            )}
            {paso === 'edicion' && (
              <p className="mt-1.5 text-[14px] text-white/75">
                {rutina.length === 0
                  ? `Agrega los ejercicios que vas a hacer ${esHoy ? 'hoy' : 'este día'}.`
                  : 'Los cambios valen solo para este día. Tu rutina base no cambia.'}
              </p>
            )}

            {bloques.length > 0 && (paso === 'curso' || paso === 'resumen') && (
              <>
                <div className="mt-3 flex items-center gap-4 text-[14px] text-white/85">
                  <span className="flex items-center gap-1.5"><b className="text-white">{listos}</b> de {bloques.length} ejercicios</span>
                  <span className="flex items-center gap-1.5"><IcoSeries size={15} /> <b className="text-white">{series}</b> de {seriesObjetivo} series</span>
                </div>
                <div className="mt-2.5 flex gap-1">
                  {bloques.map((b, i) => {
                    const k = b[0].key
                    return (
                      <button
                        key={k}
                        aria-label={`Abrir ${nombreBloque(b)}`}
                        disabled={bloqueado(i)}
                        onClick={() => abrir(k)}
                        className={`h-1.5 flex-1 rounded-sm transition-colors ${completo(b) ? 'bg-white' : k === abierto ? 'bg-white/70' : saltado(b) ? 'bg-white/40' : 'bg-white/20'}`}
                      />
                    )
                  })}
                </div>
              </>
            )}
          </>
        )}
      </Hero>

      <Cuerpo>
        {error && <Aviso texto={error} />}

        {/* ── Sin rutina todavía: lo primero es armarla ── */}
        {paso === 'portada' && sinRutina && (
          <section className="gym-card flex flex-col items-center px-5 pb-6 pt-7 text-center">
            <Mascota nivel={nivel} className="h-[150px] w-[129px]" />
            <h2 className="gym-titulo mt-3 text-[26px] leading-tight">Arma tu rutina</h2>
            <p className="mt-2 max-w-[280px] text-[15px] text-[var(--gym-tinta-2)]">Elige qué entrenas cada día de la semana y empieza tu racha.</p>
            <GymLink href="/gym/ajustes/rutina" className="gym-btn gym-btn-rojo mt-6 w-full">
              <IcoMas size={18} /> Crear mi rutina
            </GymLink>
            <button className="gym-enlace mt-4 text-[14px]" onClick={() => irAPaso('edicion')}>
              Entrenar sin rutina
            </button>
          </section>
        )}

        {/* ── Se cortó la racha: si alcanzan las vidas, usarlas es obligatorio ── */}
        {cortada && (
          <section className="gym-card flex flex-col items-center px-5 pb-6 pt-7 text-center" aria-live="polite">
            <Mascota nivel={0} className="h-[132px] w-[113px]" />
            <p className="mt-2 text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--gym-rojo)]">Se apagó tu racha</p>
            <p className="gym-num mt-1 text-[56px] leading-none text-[var(--gym-tinta-3)] line-through decoration-[var(--gym-rojo)] decoration-[5px]">{cortada.racha}</p>
            <p className="mt-1 text-[15px] font-semibold">{cortada.racha === 1 ? 'día de racha' : 'días de racha'}</p>
            <p className="mt-2 max-w-[290px] text-[15px] text-[var(--gym-tinta-2)]">{faltaste}</p>

            <Vidas n={fuego.vidas} max={VIDAS_MAX} className="mt-5" />
            <p className="mt-1.5 text-[13px] text-[var(--gym-tinta-3)]">
              {fuego.vidas === 1 ? 'Tienes 1 vida' : `Tienes ${fuego.vidas} vidas`}
            </p>

            {cortada.puede ? (
              <>
                <button className="gym-btn gym-btn-rojo mt-5 w-full" disabled={decidiendo} onClick={() => void decidirCorte('vida')}>
                  <Corazon className="h-5 w-5 [&_path:first-child]:fill-white" /> {cortada.dias.length === 1 ? 'Usar 1 vida' : `Usar ${cortada.dias.length} vidas`}
                </button>
                <p className="mt-2 text-[13px] text-[var(--gym-tinta-3)]">Tu racha vuelve a {cortada.racha + fuego.dias} {cortada.racha + fuego.dias === 1 ? 'día' : 'días'}.</p>
              </>
            ) : (
              <>
                <p className="mt-4 max-w-[290px] text-[14px] text-[var(--gym-tinta-2)]">
                  {fuego.vidas === 0
                    ? `Sin vidas no se puede recuperar. Ganas una cada ${DIAS_POR_VIDA} días entrenados.`
                    : `Para recuperarla necesitas ${cortada.dias.length} vidas.`}
                </p>
                <button className="gym-btn gym-btn-rojo mt-5 w-full" disabled={decidiendo} onClick={() => void decidirCorte('reinicio')}>
                  Empezar de cero
                </button>
              </>
            )}
            {errorCorte && <p className="mt-3 text-[14px] text-[var(--gym-rojo)]">{errorCorte}</p>}
          </section>
        )}

        {/* ── Portada de hoy: Chispa y ENTRENAR ── */}
        {paso === 'portada' && esHoy && !sinRutina && !cortada && (
          <section className="gym-card flex flex-col items-center px-5 pb-6 pt-7 text-center">
            <Mascota nivel={nivel} className="h-[176px] w-[151px]" />
            <p className="gym-num mt-1 text-[48px] text-[var(--gym-tinta)]">{fuego.dias}</p>
            <p className="text-[15px] font-semibold">{fuego.dias === 1 ? 'día de racha' : 'días de racha'}</p>
            {mensajeHoy && <p className="mt-2 max-w-[290px] text-[15px] text-[var(--gym-tinta-2)]">{mensajeHoy}</p>}

            {vista.descanso ? (
              <button className="gym-btn gym-btn-suave mt-6 w-full" onClick={() => irAPaso(bloques.length ? 'previa' : 'edicion')}>
                Entrenar igual
              </button>
            ) : bloques.length === 0 ? (
              <>
                <button className="gym-btn gym-btn-suave mt-6 w-full" onClick={() => irAPaso('edicion')}>
                  <IcoMas size={18} /> Agregar ejercicio
                </button>
                <GymLink href="/gym/ajustes/rutina" className="gym-enlace mt-4">Armar la rutina</GymLink>
              </>
            ) : (
              <>
                <p className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--gym-tinta-3)]">Hoy toca</p>
                <p className="gym-titulo mt-1 text-[24px] leading-tight">{tituloDia}</p>
                <button className="gym-btn gym-btn-rojo gym-btn-entrenar mt-5 w-full" onClick={() => irAPaso('previa')}>
                  Entrenar
                </button>
              </>
            )}
          </section>
        )}

        {/* ── Portada de otro día: cómo quedó (o qué toca) y lo que se puede hacer ── */}
        {paso === 'portada' && !esHoy && !sinRutina && (
          <section className="gym-card flex flex-col items-center px-5 pb-6 pt-6 text-center">
            <Llama
              tipo={estadoDia === 'descanso' || estadoDia === 'pendiente' ? 'futuro' : estadoDia}
              orden={3} nivel={nivel} className="h-[96px] w-[82px]"
            />
            <p className="mt-3 text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--gym-tinta-3)]">{otroDia.etiqueta}</p>
            <p className="gym-titulo mt-1 text-[24px] leading-tight">{tituloDia}</p>
            {otroDia.detalle && <p className="mt-1.5 max-w-[290px] text-[15px] text-[var(--gym-tinta-2)]">{otroDia.detalle}</p>}
            {otroDia.accion && (
              <button className={`gym-btn mt-6 w-full ${otroDia.accion.estilo}`} onClick={() => irAPaso(otroDia.accion!.paso)}>
                {otroDia.accion.texto}
              </button>
            )}
          </section>
        )}

        {/* ── Previa: la rutina del día, editar o empezar ── */}
        {paso === 'previa' && (
          <>
            {bloques.length === 0 ? (
              <p className="gym-card px-5 py-6 text-center text-[15px] text-[var(--gym-tinta-2)]">No hay ejercicios para este día.</p>
            ) : (
              // Borde punteado y franja de vista previa: es un borrador que todavía se puede cambiar.
              <section className="gym-previa">
                <div className="flex items-center justify-between gap-2 bg-[var(--gym-azul-tinte)] py-2 pl-4 pr-2">
                  <span className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--gym-azul)]">
                    <IcoOjo size={18} /> Vista previa
                  </span>
                  <button className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[14px] font-semibold text-[var(--gym-azul)] shadow-[0_1px_3px_rgba(11,20,48,0.12)] active:bg-[var(--gym-gris)]" onClick={() => irAPaso('edicion')}>
                    <IcoLapiz size={16} /> Editar
                  </button>
                </div>
                <div className="px-4 pb-2 pt-1">
                {/* Un recorrido, no un formulario: los ejercicios en fila, unidos por una línea. */}
                <ol className="mt-1">
                  {recorrido.map((r, k) => (
                    <li key={r.item.key} className="relative flex items-center gap-3 py-2.5">
                      {k < recorrido.length - 1 && (
                        <span aria-hidden className={`absolute left-[15px] top-1/2 h-full w-[2px] ${r.conSiguiente ? 'bg-[var(--gym-azul)]' : 'bg-[var(--gym-gris)]'}`} />
                      )}
                      <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--gym-azul-tinte)] text-[13px] font-bold text-[var(--gym-azul)]">
                        {r.numero}
                      </span>
                      <span className="grid h-12 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--gym-fondo)]">
                        <MapaMuscular nombre={nombreDe(r.item.ejercicioId)} grupo={grupoDe(r.item.ejercicioId)} alto={44} recorte />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px] font-semibold">{nombreDe(r.item.ejercicioId)}</span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          <span className="gym-chip"><IcoSeries size={13} /> {r.item.series} {r.item.series === 1 ? 'serie' : 'series'}</span>
                          <span className="gym-chip"><IcoReps size={13} /> {r.item.repsMax ? `${r.item.repsMin}–${r.item.repsMax}` : r.item.repsMin} reps</span>
                          {r.grupo && <span className="gym-chip gym-chip-azul">{r.grupo}</span>}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                </div>
              </section>
            )}
            {bloques.length > 0 && fecha <= hoyF && (
              <div className="pt-1">
                <button className="gym-btn gym-btn-rojo w-full" onClick={empezar}>
                  <IcoSeguir size={18} /> {esHoy ? 'Empezar a entrenar' : 'Registrar este día'}
                </button>
                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[13px] text-[var(--gym-tinta-3)]">
                  <IcoLapiz size={14} /> También puedes editar mientras entrenas
                </p>
              </div>
            )}
            {fecha > hoyF && (
              <p className="text-center text-[13px] text-[var(--gym-tinta-3)]">Lo vas a poder empezar el {DIAS[vista.dia].largo.toLowerCase()}.</p>
            )}
          </>
        )}

        {/* ── Editar la rutina de este día ── */}
        {paso === 'edicion' && (
          <>
            {avisoUbicar}
            {bloques.length === 0 && !ubicar && (
              <p className="gym-card px-5 py-6 text-center text-[15px] text-[var(--gym-tinta-2)]">Todavía no hay ejercicios. Agrega el primero.</p>
            )}
            <div className="space-y-2.5">
              {bloques.map((b, i) => (
                <Fragment key={b[0].key}>
                  {ubicar && i >= desde && hueco(i)}
                  {tarjeta(b, i, true)}
                </Fragment>
              ))}
              {ubicar && hueco(bloques.length)}
            </div>
            {!ubicar && (
              <div className="space-y-2.5 pt-1">
                <button className="gym-btn gym-btn-suave w-full" onClick={() => setAgregando(true)}>
                  <IcoMas size={18} /> Agregar ejercicio
                </button>
                {bloques.length > 0 && (
                  <button className="gym-btn gym-btn-azul w-full" onClick={() => irAPaso('previa')}>
                    <IcoCheck size={18} /> Listo
                  </button>
                )}
                {vista.sesion && (
                  <button className="gym-enlace mx-auto flex items-center gap-1.5 py-2 text-[14px] text-[var(--gym-tinta-3)]" onClick={() => setConfirmarBase(true)}>
                    <IcoDeshacer size={15} /> Deshacer cambios de este día
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* ── Terminado: solo Chispa ── */}
        {paso === 'fin' && (
          <section className="gym-card flex flex-col items-center px-5 pb-6 pt-7 text-center">
            <Mascota nivel={nivelRacha(fuego.dias)} className="h-[176px] w-[151px]" />
            <h2 className="gym-titulo mt-3 text-[28px]">¡Entrenamiento completo!</h2>
            <p className="mt-1.5 max-w-[300px] text-[15px] text-[var(--gym-tinta-2)]">
              {series === 0 ? 'No anotaste series: este día no suma a la racha.' : mensajeRacha}
            </p>
            <button className="gym-btn gym-btn-azul mt-6 w-full" onClick={() => irAPaso('resumen')}>Ver resumen de hoy</button>
          </section>
        )}

        {/* ── El entreno, o el resumen de lo entrenado ── */}
        {(paso === 'curso' || paso === 'resumen') && (
          <>
            {avisoUbicar}
            {bloques.length === 0 && (
              <p className="gym-card px-5 py-6 text-center text-[15px] text-[var(--gym-tinta-2)]">No hay ejercicios en este día.</p>
            )}
            <div className="space-y-2.5">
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
                        bloqueado={bloqueado(i)}
                        revision={paso === 'resumen'}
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

              {/* Solo mientras se entrena: el resumen es de un día ya cerrado. */}
              {!ubicar && paso === 'curso' && (
                <div className="flex flex-col items-center pt-3">
                  {bloques.length > 0 && (
                    <button
                      id="gym-terminar"
                      className={`gym-btn w-full ${todoListo ? 'gym-btn-azul' : 'gym-btn-apagado'}`}
                      disabled={!todoListo}
                      onClick={terminar}
                    >
                      <IcoBandera size={18} /> Terminar entrenamiento
                    </button>
                  )}
                  <button className="gym-enlace mt-2 flex items-center gap-1.5 py-2.5 text-[14px]" onClick={() => setAgregando(true)}>
                    <IcoMas size={16} /> Agregar ejercicio a este día
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </Cuerpo>

      {/* ── Opciones del día ── */}
      <Hoja abierta={menu} onCerrar={() => setMenu(false)} titulo={tituloDia}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">
          {vista.sesion ? 'Este día tiene cambios propios.' : 'Es tu rutina base. Lo que cambies vale solo para este día.'}
        </p>
        {paso === 'curso' && !haySeries && (
          <Opcion icono={<IcoDeshacer size={20} />} descripcion="Todavía no anotaste nada: vuelve al inicio del día." onClick={() => { setMenu(false); reg.limpiar(); irAPaso(null) }}>
            Cancelar entrenamiento
          </Opcion>
        )}
        {(paso === 'portada' || paso === 'previa') && (
          <Opcion icono={<IcoLapiz size={20} />} descripcion="Cambiar, agregar o quitar ejercicios solo hoy." onClick={() => { setMenu(false); irAPaso('edicion') }}>
            Editar rutina de este día
          </Opcion>
        )}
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

      {editando && (
        <MenuEjercicio
          key={editando.item.key}
          fecha={fecha}
          item={editando.item}
          bloque={editando.bloque}
          hayAnterior={editando.i > 0}
          onCerrar={() => setEditando(null)}
          onError={setError}
        />
      )}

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

/** Triángulo lleno para pasar de semana, a los lados de la tira de días. */
function Triangulo({ dir = 'der' }: { dir?: 'der' | 'izq' }) {
  return (
    <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden style={dir === 'izq' ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M1.5 1.6 L8.6 6.2 Q9.6 7 8.6 7.8 L1.5 12.4 Q0.5 13 0.5 11.8 L0.5 2.2 Q0.5 1 1.5 1.6 Z" fill="currentColor" />
    </svg>
  )
}
