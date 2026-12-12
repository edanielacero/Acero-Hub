/**
 * Números para mostrar y para tipear, con coma decimal.
 *
 * El usuario está en Bolivia: el teclado decimal de iOS muestra la coma, y un
 * filtro que solo acepte punto convierte `82,5` en `825` sin que nada avise.
 * Por eso la coma se pasa a punto ANTES de filtrar.
 */

/**
 * Limpia lo que se va tipeando en un campo de peso: dígitos y un solo
 * separador, máximo 2 decimales. Devuelve el texto con coma, que es como lo ve
 * el usuario.
 */
export function limpiarDecimal(raw: string): string {
  const s = raw.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const [ent, ...resto] = s.split('.')
  if (resto.length === 0) return ent
  return `${ent}.${resto.join('').slice(0, 2)}`.replace('.', ',')
}

export function limpiarEntero(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 3)
}

/** Texto del campo → número. `''` es `null` (peso corporal, o campo vacío). */
export function leerDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '' || t === '.') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** 82.5 → "82,5"; 80 → "80". */
export function num(n: number, decimales = 2): string {
  const r = Math.round(n * 10 ** decimales) / 10 ** decimales
  const [ent, dec] = String(r).split('.')
  const conMiles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec ? `${conMiles},${dec}` : conMiles
}

/** Peso para mostrar; `null` es peso corporal. */
export const kg = (p: number | null) => (p === null ? 'PC' : num(p))

/** Peso para precargar un campo. */
export const pesoACampo = (p: number | null) => (p === null ? '' : num(p).replace(/\./g, ''))
