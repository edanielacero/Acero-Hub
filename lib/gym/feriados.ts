import { aFecha, aTexto, diaSemana, sumarDias } from './fechas'

/**
 * Feriados nacionales de Bolivia, calculados para cualquier año.
 *
 * Base: DS 2750 (2016), modificado por el DS 5019 (2023) y el DS 5483 (2025).
 * Un feriado de fecha fija que cae en domingo pasa al lunes. Los móviles
 * (Carnaval, Viernes Santo, Corpus Christi) caen siempre entre semana.
 *
 * Lo que no se puede calcular —traslados que el gobierno decreta cada año,
 * feriados departamentales— lo agrega o lo quita el usuario en Ajustes, y eso
 * se guarda en gym_feriados (ver `aplicarAjustes`).
 */

export interface FeriadoDelAnio {
  fecha: string
  nombre: string
}

/** Lo que el usuario cambió sobre el cálculo: `activo: false` lo quita, `true` agrega uno propio. */
export interface AjusteFeriado {
  fecha: string
  nombre: string
  activo: boolean
}

const FIJOS: [mes: number, dia: number, nombre: string][] = [
  [1, 1, 'Año Nuevo'],
  [1, 22, 'Día del Estado Plurinacional'],
  [5, 1, 'Día del Trabajo'],
  [6, 21, 'Año Nuevo Andino Amazónico'],
  [8, 6, 'Día de la Independencia'],
  [11, 2, 'Todos Santos'],
  [12, 25, 'Navidad'],
]

/** Domingo de Pascua (algoritmo anónimo gregoriano). */
export function pascua(anio: number): string {
  const a = anio % 19
  const b = Math.floor(anio / 100)
  const c = anio % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return aTexto(new Date(anio, mes - 1, dia))
}

export function feriadosNacionales(anio: number): FeriadoDelAnio[] {
  const fijos = FIJOS.map(([mes, dia, nombre]) => {
    const fecha = aTexto(new Date(anio, mes - 1, dia))
    // En domingo, se descansa el lunes.
    return diaSemana(fecha) === 7 ? { fecha: sumarDias(fecha, 1), nombre: `${nombre} (trasladado)` } : { fecha, nombre }
  })
  const p = pascua(anio)
  const moviles = [
    { fecha: sumarDias(p, -48), nombre: 'Carnaval' },
    { fecha: sumarDias(p, -47), nombre: 'Carnaval' },
    { fecha: sumarDias(p, -2), nombre: 'Viernes Santo' },
    { fecha: sumarDias(p, 60), nombre: 'Corpus Christi' },
  ]
  return [...fijos, ...moviles].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/**
 * Los feriados que cuentan como descanso en esos años: los nacionales, menos
 * los que el usuario desactivó, más los que agregó.
 */
export function feriadosEfectivos(anios: number[], ajustes: AjusteFeriado[]): Map<string, string> {
  const mapa = new Map<string, string>()
  for (const anio of anios) for (const f of feriadosNacionales(anio)) mapa.set(f.fecha, f.nombre)
  return aplicarAjustes(mapa, ajustes)
}

export function aplicarAjustes(mapa: Map<string, string>, ajustes: AjusteFeriado[]): Map<string, string> {
  const r = new Map(mapa)
  for (const a of ajustes) {
    if (a.activo) r.set(a.fecha, a.nombre)
    else r.delete(a.fecha)
  }
  return r
}

/** Los años que importan para la racha y la semana: del primer entreno a hoy, más el que viene. */
export function aniosEntre(desde: string | null, hasta: string): number[] {
  const fin = aFecha(hasta).getFullYear() + 1
  const ini = desde ? aFecha(desde).getFullYear() : fin - 1
  return Array.from({ length: fin - ini + 1 }, (_, k) => ini + k)
}
