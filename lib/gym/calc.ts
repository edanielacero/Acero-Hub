import { diaSemana, lunesDe, sumarDias } from './fechas'
import { pesoACampo } from './numero'
import type { Dia, DiaSemana, Enlace, Objetivo, RutinaItem, Serie, Sesion } from './types'

/**
 * Las cuentas de Gym, todas en el cliente sobre los datos ya cargados. Es una
 * persona registrando unas 20 series por día: un año entero entra cómodo en
 * memoria y así ninguna pantalla espera a la red para pintar.
 */

// ── El día ───────────────────────────────────────────────────────────────────

/** Un ejercicio tal como se ve en una fecha, venga de la sesión o de la rutina. */
export interface ItemDelDia extends Objetivo, Enlace {
  /** Estable entre renders, también al pasar de rutina base a sesión. */
  key: string
  ejercicioId: string
  /** `null` mientras la fecha no tiene sesión y se está viendo la rutina base. */
  sesionItemId: string | null
  rutinaItemId: string | null
  series_: Serie[]
}

export interface VistaDelDia {
  fecha: string
  dia: DiaSemana
  sesion: Sesion | null
  nombre: string
  descanso: boolean
  items: ItemDelDia[]
}

export function vistaDelDia(
  fecha: string,
  sesiones: Sesion[],
  rutina: RutinaItem[],
  dias: Dia[],
): VistaDelDia {
  const dia = diaSemana(fecha)
  const base = dias.find(d => d.dia === dia)
  const sesion = sesiones.find(s => s.fecha === fecha) ?? null

  if (sesion) {
    return {
      fecha, dia, sesion,
      nombre: sesion.nombre || base?.nombre || '',
      // Con sesión ya no es descanso: si agregó ejercicios a un domingo, entrenó.
      descanso: sesion.items.length === 0 && Boolean(base?.descanso),
      items: sesion.items.map(i => ({
        // La misma key que tenía mientras se veía la rutina base: así el bloque
        // no se vuelve a montar (y no pierde lo tipeado) cuando el primer toque
        // crea la sesión.
        key: i.rutinaItemId ?? i.id,
        ejercicioId: i.ejercicioId,
        series: i.series, repsMin: i.repsMin, repsMax: i.repsMax,
        sesionItemId: i.id,
        rutinaItemId: i.rutinaItemId,
        conAnterior: i.conAnterior,
        series_: i.series_,
      })),
    }
  }

  return {
    fecha, dia, sesion: null,
    nombre: base?.nombre ?? '',
    descanso: Boolean(base?.descanso),
    items: rutina
      .filter(r => r.dia === dia)
      .sort((a, b) => a.orden - b.orden)
      .map(r => ({
        key: r.id,
        ejercicioId: r.ejercicioId,
        series: r.series, repsMin: r.repsMin, repsMax: r.repsMax,
        sesionItemId: null,
        rutinaItemId: r.id,
        conAnterior: r.conAnterior,
        series_: [],
      })),
  }
}

/**
 * Parte una lista ordenada en bloques: cada ejercicio suelto es un bloque de
 * uno, y una biserie o triserie es un bloque de dos o tres. La marca del
 * primero de la lista se ignora: no tiene anterior al que unirse.
 */
export function agrupar<T extends Enlace>(items: T[]): T[][] {
  const bloques: T[][] = []
  items.forEach((it, i) => {
    if (i > 0 && it.conAnterior) bloques[bloques.length - 1].push(it)
    else bloques.push([it])
  })
  return bloques
}

/** "Biserie", "Triserie", o "Circuito" de 4 en adelante. */
export const nombreGrupo = (n: number) => (n === 2 ? 'Biserie' : n === 3 ? 'Triserie' : 'Circuito')

export const objetivoTexto = (o: Objetivo) =>
  `${o.series} × ${o.repsMax ? `${o.repsMin}–${o.repsMax}` : o.repsMin}`

/** Una sesión cuenta como entrenada si tiene al menos una serie registrada. */
export const entreno = (s: Sesion) => s.items.some(i => i.series_.length > 0)

// ── La última vez ────────────────────────────────────────────────────────────

export interface UltimaVez {
  fecha: string
  series_: Serie[]
}

/**
 * Lo último que se registró de un ejercicio ANTES de esa fecha. Es lo que se
 * precarga: la semana siguiente, o la próxima vez que aparezca aunque sea otro
 * día de la semana, arranca con los pesos de la vez anterior.
 */
export function ultimaVez(ejercicioId: string, antesDe: string, sesiones: Sesion[]): UltimaVez | null {
  let mejor: UltimaVez | null = null
  for (const s of sesiones) {
    if (s.fecha >= antesDe) continue
    if (mejor && s.fecha <= mejor.fecha) continue
    const series_ = s.items
      .filter(i => i.ejercicioId === ejercicioId)
      .flatMap(i => i.series_)
    if (series_.length) mejor = { fecha: s.fecha, series_: [...series_].sort((a, b) => a.n - b.n) }
  }
  return mejor
}

/** Lo que se precarga en la fila N: la serie N de la vez anterior, o la última que hubo. */
export function precarga(n: number, previo: UltimaVez | null, obj: Objetivo): { peso: string; reps: string } {
  const s = previo?.series_[n - 1] ?? previo?.series_[previo.series_.length - 1]
  if (s) return { peso: pesoACampo(s.peso), reps: String(s.reps) }
  return { peso: '', reps: String(obj.repsMin) }
}

// ── Progreso ─────────────────────────────────────────────────────────────────

export type Metrica = 'peso' | 'reps' | 'series' | 'volumen'

export const METRICAS: { id: Metrica; nombre: string; unidad: string }[] = [
  { id: 'peso', nombre: 'Peso', unidad: 'kg' },
  { id: 'reps', nombre: 'Reps', unidad: 'reps' },
  { id: 'series', nombre: 'Series', unidad: 'series' },
  { id: 'volumen', nombre: 'Volumen', unidad: 'kg' },
]

export interface Punto {
  fecha: string
  /** La serie más pesada; a igual peso, la de más reps. */
  peso: number
  reps: number
  series: number
  volumen: number
  /** Para el texto "80 × 8". */
  mejor: Serie
  /** Superó todo lo anterior en peso, o en reps al mismo peso. */
  record: boolean
}

/** Un punto por sesión en que se hizo el ejercicio, del más viejo al más nuevo. */
export function progreso(ejercicioId: string, sesiones: Sesion[]): Punto[] {
  const puntos: Punto[] = []
  const ordenadas = [...sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha))
  let techo: { peso: number; reps: number } | null = null

  for (const s of ordenadas) {
    const series_ = s.items.filter(i => i.ejercicioId === ejercicioId).flatMap(i => i.series_)
    if (!series_.length) continue

    const mejor = series_.reduce((a, b) => {
      const pa = a.peso ?? 0, pb = b.peso ?? 0
      return pb > pa || (pb === pa && b.reps > a.reps) ? b : a
    })
    const peso = mejor.peso ?? 0
    const record = techo === null
      ? false
      : peso > techo.peso || (peso === techo.peso && mejor.reps > techo.reps)
    if (!techo || record) techo = { peso, reps: mejor.reps }

    puntos.push({
      fecha: s.fecha,
      peso,
      reps: series_.reduce((t, x) => t + x.reps, 0),
      series: series_.length,
      volumen: series_.reduce((t, x) => t + (x.peso ?? 0) * x.reps, 0),
      mejor,
      record,
    })
  }
  return puntos
}

/**
 * La métrica que conviene mostrar primero para un ejercicio: el peso, salvo que
 * sea de peso corporal y entonces lo que crece son las reps.
 */
export const metricaNatural = (p: Punto[]): Metrica => (p.some(x => x.peso > 0) ? 'peso' : 'reps')

// ── La semana ────────────────────────────────────────────────────────────────

export interface ResumenSemana {
  lunes: string
  /** Fechas entrenadas de esa semana. */
  entrenadas: Set<string>
  series: number
  volumen: number
}

export function resumenSemana(fecha: string, sesiones: Sesion[]): ResumenSemana {
  const lunes = lunesDe(fecha)
  const domingo = sumarDias(lunes, 6)
  const entrenadas = new Set<string>()
  let series = 0
  let volumen = 0
  for (const s of sesiones) {
    if (s.fecha < lunes || s.fecha > domingo) continue
    for (const i of s.items) {
      series += i.series_.length
      for (const x of i.series_) volumen += (x.peso ?? 0) * x.reps
    }
    if (entreno(s)) entrenadas.add(s.fecha)
  }
  return { lunes, entrenadas, series, volumen }
}

// ── La racha ─────────────────────────────────────────────────────────────────

/**
 * Cómo quedó un día para la racha:
 * · hecho     → hay al menos una serie registrada (abrir el día no alcanza).
 * · pendiente → hoy toca y todavía no hay series. No corta la racha.
 * · perdido   → tocaba, ya pasó y no hubo series. Corta la racha.
 * · descanso  → la rutina no pide nada ese día. No suma ni corta.
 * · futuro    → toca, pero todavía no llegó.
 */
export type EstadoDia = 'hecho' | 'pendiente' | 'perdido' | 'descanso' | 'futuro'

/** ¿La rutina base pide entrenar ese día de la semana? */
export function tocaEntrenar(fecha: string, rutina: RutinaItem[], dias: Dia[]): boolean {
  const d = diaSemana(fecha)
  if (dias.find(x => x.dia === d)?.descanso) return false
  return rutina.some(r => r.dia === d)
}

export const diasEntrenados = (sesiones: Sesion[]) =>
  new Set(sesiones.filter(entreno).map(s => s.fecha))

export function estadoDelDia(
  fecha: string, hoyF: string, hechos: Set<string>, rutina: RutinaItem[], dias: Dia[],
): EstadoDia {
  // Entrenar un día de descanso también suma: el esfuerzo cuenta igual.
  if (hechos.has(fecha)) return 'hecho'
  if (!tocaEntrenar(fecha, rutina, dias)) return 'descanso'
  if (fecha > hoyF) return 'futuro'
  return fecha === hoyF ? 'pendiente' : 'perdido'
}

export interface Racha {
  /** Días entrenados seguidos, sin contar los de descanso. */
  dias: number
  mejor: number
  hoy: EstadoDia
}

/**
 * Recorre desde el primer día entrenado hasta hoy. Se juzga con la rutina base
 * de ahora: es la única que se guarda, y para una racha alcanza.
 */
export function racha(hoyF: string, sesiones: Sesion[], rutina: RutinaItem[], dias: Dia[]): Racha {
  const hechos = diasEntrenados(sesiones)
  const hoyE = estadoDelDia(hoyF, hoyF, hechos, rutina, dias)
  const primero = [...hechos].filter(f => f <= hoyF).sort()[0]
  if (!primero) return { dias: 0, mejor: 0, hoy: hoyE }

  let actual = 0
  let mejor = 0
  for (let f = primero; f <= hoyF; f = sumarDias(f, 1)) {
    const e = estadoDelDia(f, hoyF, hechos, rutina, dias)
    if (e === 'hecho') mejor = Math.max(mejor, ++actual)
    else if (e === 'perdido') actual = 0
  }
  return { dias: actual, mejor, hoy: hoyE }
}

/** Cuánto arde la mascota: 0 apagada, 4 en su máximo. */
export const nivelRacha = (d: number) => (d === 0 ? 0 : d < 3 ? 1 : d < 7 ? 2 : d < 14 ? 3 : 4)

export interface DiaDeLaSemana {
  fecha: string
  dia: DiaSemana
  /** `previo`: tocaba, pero fue antes del primer entreno: no se cuenta como fallado. */
  estado: EstadoDia | 'previo'
  /** Para los días hechos, cuál es en la semana (1.º, 2.º…): la llama crece con él. */
  orden: number
}

export function semanaDeRacha(hoyF: string, sesiones: Sesion[], rutina: RutinaItem[], dias: Dia[]): DiaDeLaSemana[] {
  const hechos = diasEntrenados(sesiones)
  const lunes = lunesDe(hoyF)
  const primero = [...hechos].sort()[0]
  let n = 0
  return ([1, 2, 3, 4, 5, 6, 7] as DiaSemana[]).map(d => {
    const fecha = sumarDias(lunes, d - 1)
    const e = estadoDelDia(fecha, hoyF, hechos, rutina, dias)
    const estado = e === 'perdido' && (!primero || fecha < primero) ? 'previo' : e
    return { fecha, dia: d, estado, orden: estado === 'hecho' ? ++n : 0 }
  })
}

// ── Grupos musculares ────────────────────────────────────────────────────────

/** El orden de los separadores en toda lista de ejercicios. */
export const GRUPOS = ['Pecho', 'Espalda', 'Hombros', 'Brazos', 'Piernas', 'Core'] as const
export const SIN_GRUPO = 'Otros'

export const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * Para un ejercicio nuevo: adivina el grupo por el nombre. El orden importa,
 * "curl femoral" es pierna aunque diga curl, y "peso muerto rumano" también
 * aunque el peso muerto libre vaya en espalda.
 */
const PISTAS: [string, RegExp][] = [
  ['Piernas', /femoral|cuadricep|sentadilla|prensa|zancada|estocada|bulgara|gluteo|cadera|abduc|aduc|pantorrilla|gemelo|talon|hip thrust|rumano|pierna|hack/],
  ['Core', /crunch|abdominal|plancha|core|oblicuo|elevacion de piernas|rueda/],
  ['Brazos', /curl|bicep|tricep|martillo|frances|trasnuca|antebrazo|muneca/],
  ['Hombros', /lateral|militar|hombro|pajaro|face pull|deltoide|arnold|press de hombro|posterior/],
  ['Pecho', /banca|pecho|apertura|cruce|fondo|pec deck|inclinado|declinado|flexion/],
  ['Espalda', /remo|dominada|jalon|peso muerto|espalda|pull|lumbar|encogimiento|trapecio/],
]

export function grupoSugerido(nombre: string): string | null {
  const n = normalizar(nombre)
  return PISTAS.find(([, re]) => re.test(n))?.[0] ?? null
}

// ── Músculos de cada ejercicio (el dibujo) ───────────────────────────────────

export type Musculo =
  | 'pecho' | 'deltoide' | 'biceps' | 'triceps' | 'antebrazo' | 'abdomen' | 'oblicuo'
  | 'trapecio' | 'dorsal' | 'lumbar' | 'gluteo' | 'cuadriceps' | 'isquios' | 'gemelo'

export type Vista = 'frente' | 'espalda'

export interface Musculos { vista: Vista; musculos: Musculo[] }

/**
 * Qué músculos pintar para un ejercicio, por su nombre. El grupo no alcanza:
 * "Brazos" no distingue un curl de un tríceps, ni "Piernas" un femoral de una
 * sentadilla. El orden importa igual que en PISTAS: "curl femoral" es isquio
 * antes que bíceps, "face pull" es hombro posterior antes que espalda, y
 * "jalón unilateral" no es una elevación lateral.
 *
 * La vista es la que deja ver el músculo principal: tríceps, isquios, glúteo,
 * gemelo, deltoide posterior y toda la espalda van de espaldas.
 */
const MUSCULOS: [RegExp, Vista, Musculo[]][] = [
  [/tricep|frances|trasnuca|press cerrado/, 'espalda', ['triceps']],
  [/femoral|isquio|rumano|piernas rigidas/, 'espalda', ['isquios', 'gluteo']],
  [/abduc|gluteo|hip thrust|puente|patada/, 'espalda', ['gluteo']],
  [/pantorrilla|gemelo|talon|soleo/, 'espalda', ['gemelo']],
  [/cuadricep|sentadilla|prensa|zancada|estocada|bulgara|hack|aduc/, 'frente', ['cuadriceps']],
  [/martillo/, 'frente', ['biceps', 'antebrazo']],
  [/curl|bicep/, 'frente', ['biceps']],
  [/antebrazo|muneca/, 'frente', ['antebrazo']],
  [/face pull|posterior|pajaro|invertid/, 'espalda', ['deltoide']],
  [/elevaci\w* (lateral|frontal)|militar|hombro|arnold|deltoide/, 'frente', ['deltoide']],
  [/rack pull|peso muerto parcial/, 'espalda', ['trapecio', 'lumbar']],
  [/encogimiento|trapecio/, 'espalda', ['trapecio']],
  [/peso muerto/, 'espalda', ['lumbar', 'isquios', 'gluteo', 'trapecio']],
  [/lumbar|hiperextension|buenos dias/, 'espalda', ['lumbar']],
  [/remo/, 'espalda', ['dorsal', 'trapecio']],
  [/dominada|jalon|pullover|pull ?down|pull ?up/, 'espalda', ['dorsal']],
  [/oblicuo|russian|lenador/, 'frente', ['oblicuo', 'abdomen']],
  [/crunch|abdom|plancha|elevacion de piernas|rueda|core/, 'frente', ['abdomen']],
  [/press|banca|pecho|apertura|cruce|fondo|flexion|pec deck|inclinado|declinado/, 'frente', ['pecho']],
]

/** Si el nombre no dice nada, lo que sugiere el grupo cargado. */
const POR_GRUPO: Record<string, Musculos> = {
  Pecho: { vista: 'frente', musculos: ['pecho'] },
  Espalda: { vista: 'espalda', musculos: ['dorsal', 'trapecio', 'lumbar'] },
  Hombros: { vista: 'frente', musculos: ['deltoide'] },
  Brazos: { vista: 'frente', musculos: ['biceps', 'antebrazo'] },
  Piernas: { vista: 'frente', musculos: ['cuadriceps', 'gemelo'] },
  Core: { vista: 'frente', musculos: ['abdomen', 'oblicuo'] },
}

export function musculosDe(nombre: string, grupo: string | null | undefined): Musculos {
  const n = normalizar(nombre)
  const regla = MUSCULOS.find(([re]) => re.test(n))
  if (regla) return { vista: regla[1], musculos: regla[2] }
  return POR_GRUPO[grupo ?? ''] ?? { vista: 'frente', musculos: [] }
}

/** Los músculos de la pierna: con solo estos, el dibujo chico se acerca a las piernas. */
export const DE_PIERNA: readonly Musculo[] = ['gluteo', 'cuadriceps', 'isquios', 'gemelo']

/**
 * Parte una lista en tramos por grupo, en el orden de GRUPOS y con "Otros" al
 * final. Dentro de cada grupo respeta el orden en que llegaron.
 */
export function porGrupo<T>(items: T[], grupoDe: (x: T) => string | null | undefined): { grupo: string; items: T[] }[] {
  const mapa = new Map<string, T[]>()
  for (const x of items) {
    const g = grupoDe(x)?.trim() || SIN_GRUPO
    if (!mapa.has(g)) mapa.set(g, [])
    mapa.get(g)!.push(x)
  }
  const rango = (g: string) => {
    const i = (GRUPOS as readonly string[]).indexOf(g)
    return i >= 0 ? i : g === SIN_GRUPO ? GRUPOS.length + 1 : GRUPOS.length
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => rango(a) - rango(b) || a.localeCompare(b, 'es'))
    .map(([grupo, items]) => ({ grupo, items }))
}
