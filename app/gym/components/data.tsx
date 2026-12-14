'use client'

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import { createClient } from '@/lib/supabase'
import type { Feriados, ItemDelDia, MarcasRacha } from '@/lib/gym/calc'
import { hoy } from '@/lib/gym/fechas'
import { aniosEntre, feriadosEfectivos, type AjusteFeriado } from '@/lib/gym/feriados'
import type { Dia, DiaSemana, Ejercicio, MarcaRacha, Objetivo, RutinaItem, Serie, Sesion, SesionItem } from '@/lib/gym/types'

/**
 * Todo el estado de Gym. Se trae de una vez y las cuentas se hacen en el
 * cliente (lib/gym/calc.ts). Cada mutación devuelve lo que guardó el servidor y
 * se aplica sobre el estado local: ninguna acción cuesta una recarga.
 */

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string }
type Estado = 'cargando' | 'listo' | 'error'

interface Gym {
  estado: Estado
  ejercicios: Ejercicio[]
  dias: Dia[]
  rutina: RutinaItem[]
  sesiones: Sesion[]
  /** Feriados que cuentan como descanso: los de Bolivia más los cambios del usuario. */
  feriados: Feriados
  ajustesFeriados: AjusteFeriado[]
  guardarFeriado: (a: AjusteFeriado) => Promise<Resultado<null>>
  /** Vuelve una fecha al cálculo: deshace un feriado quitado o borra uno propio. */
  borrarAjusteFeriado: (fecha: string) => Promise<Resultado<null>>
  /** Lo decidido sobre los días fallados: dónde se gastó una vida y dónde se empezó de cero. */
  marcas: MarcasRacha
  /** Gasta una vida en cada fecha (`vida`) o empieza de cero desde ellas (`reinicio`). */
  marcarRacha: (tipo: MarcaRacha['tipo'], fechas: string[]) => Promise<Resultado<null>>
  recargar: () => Promise<void>
  nombreDe: (ejercicioId: string) => string

  crearEjercicio: (nombre: string, grupo?: string | null) => Promise<Resultado<Ejercicio>>
  renombrarEjercicio: (id: string, nombre: string) => Promise<Resultado<Ejercicio>>
  guardarDia: (dia: DiaSemana, datos: { nombre: string; descanso: boolean; items: (Objetivo & { ejercicioId: string; conAnterior: boolean })[] }) => Promise<Resultado<null>>

  /** El id del ejercicio en la sesión de esa fecha, creando la sesión si hace falta. */
  resolverItem: (fecha: string, item: ItemDelDia) => Promise<Resultado<string>>
  iniciarSesion: (fecha: string) => Promise<Resultado<Sesion>>
  volverABase: (sesionId: string) => Promise<Resultado<null>>
  /** `posicion`: cuántos ejercicios van antes del nuevo (0 = al principio); sin ella, al final. */
  agregarASesion: (fecha: string, ejercicioId: string, obj: Objetivo, posicion?: number) => Promise<Resultado<SesionItem>>
  cambiarItem: (fecha: string, item: ItemDelDia, cambios: Partial<Objetivo> & { ejercicioId?: string; conAnterior?: boolean; nota?: string | null }) => Promise<Resultado<SesionItem>>
  quitarItem: (fecha: string, item: ItemDelDia) => Promise<Resultado<null>>
  guardarSerie: (fecha: string, item: ItemDelDia, n: number, reps: number, peso: number | null) => Promise<Resultado<Serie>>
  borrarSerie: (serieId: string) => Promise<Resultado<null>>
}

const Ctx = createContext<Gym | null>(null)

/**
 * Un 401 casi nunca es "no tienes sesión": es abrir la app después de horas con
 * el access token vencido. Se refresca y se reintenta una vez (regla 3 de
 * documentos/arquitectura/mini-apps.md).
 */
async function pedir(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (res.status !== 401) return res
  const { data } = await createClient().auth.refreshSession()
  if (!data.session) return res
  return fetch(url, init)
}

async function mutar<T>(url: string, init: RequestInit, extraer: (j: Record<string, unknown>) => T): Promise<Resultado<T>> {
  let res: Response
  try {
    res = await pedir(url, init)
  } catch {
    return { ok: false, error: 'No se pudo conectar. Revisa tu internet.' }
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) return { ok: false, error: typeof json.error === 'string' ? json.error : 'Algo salió mal' }
  return { ok: true, valor: extraer(json) }
}

const enviar = (method: string, datos?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: datos === undefined ? undefined : JSON.stringify(datos),
})

/** Aplica `fn` al ítem `itemId` de la sesión que lo contenga. */
function enItem(sesiones: Sesion[], itemId: string, fn: (i: SesionItem) => SesionItem | null): Sesion[] {
  return sesiones.map(s => {
    if (!s.items.some(i => i.id === itemId)) return s
    return {
      ...s,
      items: s.items.flatMap(i => {
        if (i.id !== itemId) return [i]
        const r = fn(i)
        return r ? [r] : []
      }),
    }
  })
}

export function GymProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [ejercicios, setEjercicios] = useState<Ejercicio[]>([])
  const [dias, setDias] = useState<Dia[]>([])
  const [rutina, setRutina] = useState<RutinaItem[]>([])
  const [sesiones, setSesiones] = useState<Sesion[]>([])
  const [ajustesFeriados, setAjustesFeriados] = useState<AjusteFeriado[]>([])
  const [listaMarcas, setListaMarcas] = useState<MarcaRacha[]>([])

  /** `silencioso`: refresco de fondo; si falla, se sigue mostrando lo que había. */
  const traer = useCallback(async (silencioso: boolean) => {
    try {
      const res = await pedir('/api/gym')
      if (!res.ok) { if (!silencioso) setEstado('error'); return }
      const j = await res.json()
      setEjercicios(j.ejercicios ?? [])
      setDias(j.dias ?? [])
      setRutina(j.rutina ?? [])
      setSesiones(j.sesiones ?? [])
      setAjustesFeriados(j.feriados ?? [])
      setListaMarcas(j.marcas ?? [])
      setEstado('listo')
    } catch {
      if (!silencioso) setEstado('error')
    }
  }, [])
  const recargar = useCallback(() => traer(false), [traer])

  useEffect(() => { void recargar() }, [recargar])

  // Al volver a la app (desbloquear el teléfono, cambiar de pestaña) se trae
  // de nuevo lo de la base: si cambió desde otro dispositivo, no queda una
  // pantalla vieja. Como mucho una vez cada 30 segundos.
  useEffect(() => {
    let ultima = Date.now()
    const alVolver = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < 30_000) return
      ultima = Date.now()
      void traer(true)
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [traer])

  const nombres = useMemo(() => new Map(ejercicios.map(e => [e.id, e.nombre])), [ejercicios])
  const nombreDe = useCallback((id: string) => nombres.get(id) ?? '—', [nombres])

  // ── Feriados ──
  const primera = sesiones.length ? sesiones[sesiones.length - 1].fecha : null
  const feriados = useMemo(
    () => feriadosEfectivos(aniosEntre(primera, hoy()), ajustesFeriados),
    [primera, ajustesFeriados],
  )

  const guardarFeriado = useCallback(async (a: AjusteFeriado) => {
    const r = await mutar('/api/gym/feriados', enviar('PUT', a), j => j.feriado as AjusteFeriado)
    if (!r.ok) return r
    setAjustesFeriados(prev => [...prev.filter(x => x.fecha !== a.fecha), r.valor].sort((x, y) => x.fecha.localeCompare(y.fecha)))
    return { ok: true, valor: null } as const
  }, [])

  const borrarAjusteFeriado = useCallback(async (fecha: string) => {
    const r = await mutar<null>(`/api/gym/feriados?fecha=${fecha}`, enviar('DELETE'), () => null)
    if (r.ok) setAjustesFeriados(prev => prev.filter(x => x.fecha !== fecha))
    return r
  }, [])

  // ── Vidas de la racha ──
  const marcas = useMemo<MarcasRacha>(() => ({
    vidas: new Set(listaMarcas.filter(m => m.tipo === 'vida').map(m => m.fecha)),
    reinicios: new Set(listaMarcas.filter(m => m.tipo === 'reinicio').map(m => m.fecha)),
  }), [listaMarcas])

  const marcarRacha = useCallback(async (tipo: MarcaRacha['tipo'], fechas: string[]) => {
    const r = await mutar('/api/gym/racha', enviar('POST', { tipo, fechas }), j => j.marcas as MarcaRacha[])
    if (!r.ok) return r
    const nuevas = new Set(r.valor.map(m => m.fecha))
    setListaMarcas(prev => [...prev.filter(m => !nuevas.has(m.fecha)), ...r.valor])
    return { ok: true, valor: null } as const
  }, [])

  // ── Catálogo ──
  const ponerEjercicio = (e: Ejercicio) =>
    setEjercicios(prev => [...prev.filter(x => x.id !== e.id), e].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))

  const crearEjercicio = useCallback(async (nombre: string, grupo?: string | null) => {
    const r = await mutar('/api/gym/ejercicios', enviar('POST', { nombre, grupo }), j => j.ejercicio as Ejercicio)
    if (r.ok) ponerEjercicio(r.valor)
    return r
  }, [])

  const renombrarEjercicio = useCallback(async (id: string, nombre: string) => {
    const r = await mutar(`/api/gym/ejercicios/${id}`, enviar('PATCH', { nombre }), j => j.ejercicio as Ejercicio)
    if (r.ok) ponerEjercicio(r.valor)
    return r
  }, [])

  // ── Rutina ──
  const guardarDia = useCallback(async (
    dia: DiaSemana,
    datos: { nombre: string; descanso: boolean; items: (Objetivo & { ejercicioId: string; conAnterior: boolean })[] },
  ) => {
    const r = await mutar(`/api/gym/rutina/${dia}`, enviar('PUT', datos), j => j as { dia: Dia; items: RutinaItem[] })
    if (!r.ok) return r
    setDias(prev => [...prev.filter(d => d.dia !== dia), r.valor.dia])
    setRutina(prev => [...prev.filter(x => x.dia !== dia), ...r.valor.items])
    return { ok: true, valor: null } as const
  }, [])

  // ── Sesiones ──
  const ponerSesion = (s: Sesion) =>
    setSesiones(prev => [s, ...prev.filter(x => x.id !== s.id && x.fecha !== s.fecha)].sort((a, b) => b.fecha.localeCompare(a.fecha)))

  /*
    Dos toques seguidos sobre un día sin sesión (marcar la serie 1 y la 2 antes
    de que vuelva la primera respuesta) pedirían crearla dos veces. El servidor
    lo aguanta, pero acá se comparte la promesa en vuelo para no gastar el viaje.
  */
  const enVuelo = useRef(new Map<string, Promise<Resultado<Sesion>>>())
  const sesionesRef = useRef(sesiones)
  useEffect(() => { sesionesRef.current = sesiones }, [sesiones])

  const iniciarSesion = useCallback((fecha: string) => {
    const ya = sesionesRef.current.find(s => s.fecha === fecha)
    if (ya) return Promise.resolve({ ok: true, valor: ya } as Resultado<Sesion>)

    const pendiente = enVuelo.current.get(fecha)
    if (pendiente) return pendiente

    const p = mutar('/api/gym/sesiones', enviar('POST', { fecha }), j => j.sesion as Sesion).then(r => {
      enVuelo.current.delete(fecha)
      if (r.ok) {
        // Para que el próximo toque la encuentre sin esperar al render.
        sesionesRef.current = [r.valor, ...sesionesRef.current]
        ponerSesion(r.valor)
      }
      return r
    })
    enVuelo.current.set(fecha, p)
    return p
  }, [])

  const resolverItem = useCallback(async (fecha: string, item: ItemDelDia): Promise<Resultado<string>> => {
    if (item.sesionItemId) return { ok: true, valor: item.sesionItemId }
    const r = await iniciarSesion(fecha)
    if (!r.ok) return r
    const enSesion = r.valor.items.find(i => i.rutinaItemId === item.rutinaItemId)
    if (!enSesion) return { ok: false, error: 'La rutina cambió. Vuelve a intentarlo.' }
    return { ok: true, valor: enSesion.id }
  }, [iniciarSesion])

  const volverABase = useCallback(async (sesionId: string) => {
    const r = await mutar<null>(`/api/gym/sesiones/${sesionId}`, enviar('DELETE'), () => null)
    if (r.ok) setSesiones(prev => prev.filter(s => s.id !== sesionId))
    return r
  }, [])

  const agregarASesion = useCallback(async (fecha: string, ejercicioId: string, obj: Objetivo, posicion?: number) => {
    const s = await iniciarSesion(fecha)
    if (!s.ok) return s
    const r = await mutar(
      `/api/gym/sesiones/${s.valor.id}/ejercicios`,
      enviar('POST', { ejercicioId, ...obj, ...(posicion === undefined ? {} : { posicion }) }),
      j => j.item as SesionItem,
    )
    if (r.ok) {
      setSesiones(prev => prev.map(x => {
        if (x.id !== s.valor.id) return x
        if (posicion === undefined || posicion >= x.items.length) return { ...x, items: [...x.items, r.valor] }
        // Lo mismo que hizo el servidor: el nuevo en su hueco y el resto renumerado.
        const items = [...x.items]
        items.splice(posicion, 0, r.valor)
        return { ...x, items: items.map((it, k) => ({ ...it, orden: k })) }
      }))
    }
    return r
  }, [iniciarSesion])

  const cambiarItem = useCallback(async (
    fecha: string,
    item: ItemDelDia,
    cambios: Partial<Objetivo> & { ejercicioId?: string; conAnterior?: boolean; nota?: string | null },
  ) => {
    const id = await resolverItem(fecha, item)
    if (!id.ok) return id
    const r = await mutar(`/api/gym/sesion-ejercicios/${id.valor}`, enviar('PATCH', cambios), j => j.item as SesionItem)
    if (r.ok) setSesiones(prev => enItem(prev, id.valor, () => r.valor))
    return r
  }, [resolverItem])

  const quitarItem = useCallback(async (fecha: string, item: ItemDelDia) => {
    const id = await resolverItem(fecha, item)
    if (!id.ok) return id
    const r = await mutar(`/api/gym/sesion-ejercicios/${id.valor}`, enviar('DELETE'), j => (j.soltado as string | null) ?? null)
    if (!r.ok) return r
    // El servidor soltó al que seguía si este encabezaba una biserie.
    setSesiones(prev => {
      const sin = enItem(prev, id.valor, () => null)
      return r.valor ? enItem(sin, r.valor, i => ({ ...i, conAnterior: false })) : sin
    })
    return { ok: true, valor: null } as const
  }, [resolverItem])

  const guardarSerie = useCallback(async (fecha: string, item: ItemDelDia, n: number, reps: number, peso: number | null) => {
    const id = await resolverItem(fecha, item)
    if (!id.ok) return id
    const r = await mutar(
      '/api/gym/series',
      enviar('POST', { sesionEjercicioId: id.valor, n, reps, peso }),
      j => j.serie as Serie,
    )
    if (r.ok) {
      setSesiones(prev => enItem(prev, id.valor, i => ({
        ...i,
        series_: [...i.series_.filter(x => x.n !== n), r.valor].sort((a, b) => a.n - b.n),
      })))
    }
    return r
  }, [resolverItem])

  const borrarSerie = useCallback(async (serieId: string) => {
    const r = await mutar<null>(`/api/gym/series/${serieId}`, enviar('DELETE'), () => null)
    if (r.ok) {
      setSesiones(prev => prev.map(s => ({
        ...s,
        items: s.items.map(i => (i.series_.some(x => x.id === serieId)
          ? { ...i, series_: i.series_.filter(x => x.id !== serieId) }
          : i)),
      })))
    }
    return r
  }, [])

  return (
    <Ctx.Provider value={{
      estado, ejercicios, dias, rutina, sesiones, feriados, ajustesFeriados, guardarFeriado, borrarAjusteFeriado,
      marcas, marcarRacha,
      recargar, nombreDe,
      crearEjercicio, renombrarEjercicio, guardarDia,
      resolverItem, iniciarSesion, volverABase, agregarASesion, cambiarItem, quitarItem,
      guardarSerie, borrarSerie,
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function useGym(): Gym {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useGym necesita <GymProvider> arriba')
  return ctx
}
