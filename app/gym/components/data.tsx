'use client'

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import { createClient } from '@/lib/supabase'
import type { ItemDelDia } from '@/lib/gym/calc'
import type { Dia, DiaSemana, Ejercicio, Objetivo, RutinaItem, Serie, Sesion, SesionItem } from '@/lib/gym/types'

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
  cambiarItem: (fecha: string, item: ItemDelDia, cambios: Partial<Objetivo> & { ejercicioId?: string; conAnterior?: boolean }) => Promise<Resultado<SesionItem>>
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

  const recargar = useCallback(async () => {
    try {
      const res = await pedir('/api/gym')
      if (!res.ok) { setEstado('error'); return }
      const j = await res.json()
      setEjercicios(j.ejercicios ?? [])
      setDias(j.dias ?? [])
      setRutina(j.rutina ?? [])
      setSesiones(j.sesiones ?? [])
      setEstado('listo')
    } catch {
      setEstado('error')
    }
  }, [])

  useEffect(() => { void recargar() }, [recargar])

  const nombres = useMemo(() => new Map(ejercicios.map(e => [e.id, e.nombre])), [ejercicios])
  const nombreDe = useCallback((id: string) => nombres.get(id) ?? '—', [nombres])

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
    cambios: Partial<Objetivo> & { ejercicioId?: string; conAnterior?: boolean },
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
      estado, ejercicios, dias, rutina, sesiones, recargar, nombreDe,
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
