import type { AjusteFeriado } from './feriados'
import type { MarcaRacha } from './types'
import type { Dia, DiaSemana, Ejercicio, RutinaItem, Serie, Sesion, SesionItem } from './types'

export const EJ_COLS = 'id, nombre, grupo'
export const DIA_COLS = 'dia, nombre, descanso'
export const RUTINA_COLS = 'id, dia, ejercicio_id, orden, series, reps_min, reps_max, con_anterior'
export const SERIE_COLS = 'id, n, reps, peso'
export const ITEM_COLS =
  `id, ejercicio_id, orden, series, reps_min, reps_max, rutina_item_id, con_anterior, nota, gym_series(${SERIE_COLS})`
export const FERIADO_COLS = 'fecha, nombre, activo'
export const MARCA_COLS = 'fecha, tipo'
export const SESION_COLS = `id, fecha, nombre, nota, gym_sesion_ejercicios(${ITEM_COLS})`

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = any

export const mapEjercicio = (r: Row): Ejercicio => ({
  id: r.id,
  nombre: r.nombre,
  grupo: r.grupo ?? null,
})

export const mapDia = (r: Row): Dia => ({
  dia: Number(r.dia) as DiaSemana,
  nombre: r.nombre ?? '',
  descanso: Boolean(r.descanso),
})

export const mapRutina = (r: Row): RutinaItem => ({
  id: r.id,
  dia: Number(r.dia) as DiaSemana,
  ejercicioId: r.ejercicio_id,
  orden: Number(r.orden),
  series: Number(r.series),
  repsMin: Number(r.reps_min),
  repsMax: r.reps_max === null ? null : Number(r.reps_max),
  conAnterior: Boolean(r.con_anterior),
})

export const mapSerie = (r: Row): Serie => ({
  id: r.id,
  n: Number(r.n),
  reps: Number(r.reps),
  peso: r.peso === null ? null : Number(r.peso),
})

export const mapItem = (r: Row): SesionItem => ({
  id: r.id,
  ejercicioId: r.ejercicio_id,
  orden: Number(r.orden),
  series: Number(r.series),
  repsMin: Number(r.reps_min),
  repsMax: r.reps_max === null ? null : Number(r.reps_max),
  rutinaItemId: r.rutina_item_id ?? null,
  conAnterior: Boolean(r.con_anterior),
  nota: r.nota ?? null,
  series_: ((r.gym_series ?? []) as Row[]).map(mapSerie).sort((a, b) => a.n - b.n),
})

export const mapSesion = (r: Row): Sesion => ({
  id: r.id,
  fecha: r.fecha,
  nombre: r.nombre ?? '',
  nota: r.nota ?? null,
  items: ((r.gym_sesion_ejercicios ?? []) as Row[]).map(mapItem).sort((a, b) => a.orden - b.orden),
})

export const mapFeriado = (r: Row): AjusteFeriado => ({
  fecha: r.fecha,
  nombre: r.nombre ?? '',
  activo: Boolean(r.activo),
})

export const mapMarca = (r: Row): MarcaRacha => ({
  fecha: r.fecha,
  tipo: r.tipo === 'vida' ? 'vida' : 'reinicio',
})
