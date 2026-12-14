import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import {
  DIA_COLS, EJ_COLS, FERIADO_COLS, MARCA_COLS, RUTINA_COLS, SESION_COLS,
  mapDia, mapEjercicio, mapFeriado, mapMarca, mapRutina, mapSesion,
} from '@/lib/gym/load'

/**
 * Todo lo que la mini-app necesita para pintar, en un solo viaje: las seis
 * consultas salen en paralelo. El progreso y la "última vez" se calculan en el
 * cliente sobre esto (lib/gym/calc.ts).
 */
export async function GET() {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const [ej, dias, rutina, sesiones, feriados, marcas] = await Promise.all([
    supabase.from('gym_ejercicios').select(EJ_COLS).eq('user_id', userId).order('nombre'),
    supabase.from('gym_dias').select(DIA_COLS).eq('user_id', userId),
    supabase.from('gym_rutina').select(RUTINA_COLS).eq('user_id', userId).order('dia').order('orden'),
    supabase.from('gym_sesiones').select(SESION_COLS).eq('user_id', userId).order('fecha', { ascending: false }),
    supabase.from('gym_feriados').select(FERIADO_COLS).eq('user_id', userId).order('fecha'),
    supabase.from('gym_racha_marcas').select(MARCA_COLS).eq('user_id', userId).order('fecha'),
  ])

  const error = ej.error ?? dias.error ?? rutina.error ?? sesiones.error ?? feriados.error ?? marcas.error
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    ejercicios: (ej.data ?? []).map(mapEjercicio),
    dias: (dias.data ?? []).map(mapDia),
    rutina: (rutina.data ?? []).map(mapRutina),
    sesiones: (sesiones.data ?? []).map(mapSesion),
    feriados: (feriados.data ?? []).map(mapFeriado),
    marcas: (marcas.data ?? []).map(mapMarca),
  })
}
