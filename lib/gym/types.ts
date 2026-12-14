/**
 * Tipos de la mini-app Gym. Ver el modelo completo en
 * supabase/migrations/20261212000000_gym_foundation.sql.
 */

/** ISO: 1 = lunes … 7 = domingo. */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface Ejercicio {
  id: string
  nombre: string
  grupo: string | null
}

export interface Dia {
  dia: DiaSemana
  nombre: string
  descanso: boolean
}

/** Objetivo de un ejercicio: series × reps (fijas o en rango). */
export interface Objetivo {
  series: number
  repsMin: number
  /** `null` = número fijo. */
  repsMax: number | null
}

/**
 * `conAnterior`: se hace seguido del ejercicio de arriba, sin descanso entre
 * medio. Dos seguidos son una biserie; tres, una triserie.
 */
export interface Enlace {
  conAnterior: boolean
}

export interface RutinaItem extends Objetivo, Enlace {
  id: string
  dia: DiaSemana
  ejercicioId: string
  orden: number
}

export interface Serie {
  id: string
  n: number
  reps: number
  /** `null` = peso corporal. */
  peso: number | null
}

export interface SesionItem extends Objetivo, Enlace {
  id: string
  ejercicioId: string
  orden: number
  rutinaItemId: string | null
  /** Nota de ese día en este ejercicio. */
  nota: string | null
  series_: Serie[]
}

export interface Sesion {
  id: string
  /** YYYY-MM-DD, fecha local del usuario. */
  fecha: string
  nombre: string
  nota: string | null
  items: SesionItem[]
}

/** Lo que decidió el usuario sobre un día fallado: gastar una vida o empezar de cero. */
export interface MarcaRacha {
  fecha: string
  tipo: 'vida' | 'reinicio'
}
