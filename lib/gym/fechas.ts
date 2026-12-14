import type { DiaSemana } from './types'

/**
 * Fechas como texto YYYY-MM-DD en el huso LOCAL del usuario.
 *
 * Nunca `toISOString()` para sacar "hoy": eso es UTC, y en Bolivia (UTC-4) un
 * entrenamiento de las 21:00 caería en el día siguiente.
 */

const pad = (n: number) => String(n).padStart(2, '0')

export function aTexto(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function aFecha(f: string): Date {
  const [y, m, d] = f.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const hoy = () => aTexto(new Date())

export function sumarDias(f: string, n: number): string {
  const d = aFecha(f)
  d.setDate(d.getDate() + n)
  return aTexto(d)
}

export function diaSemana(f: string): DiaSemana {
  return (((aFecha(f).getDay() + 6) % 7) + 1) as DiaSemana
}

/** El lunes de la semana de esa fecha. */
export const lunesDe = (f: string) => sumarDias(f, 1 - diaSemana(f))

export function diasEntre(a: string, b: string): number {
  return Math.round((aFecha(b).getTime() - aFecha(a).getTime()) / 86_400_000)
}

export const DIAS: Record<DiaSemana, { largo: string; corto: string; letra: string }> = {
  1: { largo: 'Lunes', corto: 'Lun', letra: 'L' },
  2: { largo: 'Martes', corto: 'Mar', letra: 'M' },
  3: { largo: 'Miércoles', corto: 'Mié', letra: 'X' },
  4: { largo: 'Jueves', corto: 'Jue', letra: 'J' },
  5: { largo: 'Viernes', corto: 'Vie', letra: 'V' },
  6: { largo: 'Sábado', corto: 'Sáb', letra: 'S' },
  7: { largo: 'Domingo', corto: 'Dom', letra: 'D' },
}

export const DIAS_SEMANA: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7]

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "12 dic" */
export function corta(f: string): string {
  const d = aFecha(f)
  return `${d.getDate()} ${MESES[d.getMonth()]}`
}

/** "Sábado 12 de diciembre" sin depender de que el navegador traiga el locale. */
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre']

export function larga(f: string): string {
  const d = aFecha(f)
  return `${DIAS[diaSemana(f)].largo} ${d.getDate()} de ${MESES_LARGOS[d.getMonth()]}`
}

/** "Diciembre 2026". */
export function mesLargo(f: string): string {
  const d = aFecha(f)
  const m = MESES_LARGOS[d.getMonth()]
  return `${m[0].toUpperCase()}${m.slice(1)} ${d.getFullYear()}`
}

/** "hoy", "ayer", "hace 6 días", "hace 3 sem". */
export function hace(f: string, desde: string = hoy()): string {
  const n = diasEntre(f, desde)
  if (n <= 0) return 'hoy'
  if (n === 1) return 'ayer'
  if (n < 14) return `hace ${n} días`
  if (n < 60) return `hace ${Math.round(n / 7)} sem`
  return `hace ${Math.round(n / 30)} meses`
}
