/**
 * Validación de lo que llega a las rutas de /api/gym. Devuelven `null` cuando el
 * valor no sirve, para que cada ruta arme su propio mensaje.
 */

export function entero(v: unknown, min: number, max: number): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}

/** Peso en kg con hasta 2 decimales. `null`/`''` es peso corporal y es válido. */
export function peso(v: unknown): { ok: true; valor: number | null } | { ok: false } {
  if (v === null || v === undefined || v === '') return { ok: true, valor: null }
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 9999) return { ok: false }
  return { ok: true, valor: Math.round(n * 100) / 100 }
}

export function fecha(v: unknown): string | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v
}

export function texto(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().replace(/\s+/g, ' ')
  return t.length <= max ? t : null
}

/** El objetivo series × reps de un ejercicio. */
export function objetivo(body: Record<string, unknown> | null) {
  const series = entero(body?.series, 1, 20)
  const repsMin = entero(body?.repsMin, 1, 100)
  const repsMaxRaw = body?.repsMax
  const repsMax = repsMaxRaw === null || repsMaxRaw === undefined || repsMaxRaw === ''
    ? null
    : entero(repsMaxRaw, 1, 100)

  if (series === null) return { error: 'Las series van de 1 a 20' } as const
  if (repsMin === null) return { error: 'Las reps van de 1 a 100' } as const
  if (repsMaxRaw !== null && repsMaxRaw !== undefined && repsMaxRaw !== '' && repsMax === null) {
    return { error: 'Las reps van de 1 a 100' } as const
  }
  // Un rango "10–10" es un número fijo; uno al revés se da vuelta.
  const [lo, hi] = repsMax !== null && repsMax < repsMin ? [repsMax, repsMin] : [repsMin, repsMax]
  return { series, repsMin: lo, repsMax: hi === lo ? null : hi } as const
}
