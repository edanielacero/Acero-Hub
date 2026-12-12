import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { ITEM_COLS, mapItem } from '@/lib/gym/load'
import { objetivo } from '@/lib/gym/validar'

/** Agregar un ejercicio solo a esta sesión. La rutina base no se toca. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: sesionId } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (typeof body?.ejercicioId !== 'string') {
    return NextResponse.json({ error: 'Falta el ejercicio' }, { status: 400 })
  }
  const o = objetivo(body)
  if ('error' in o) return NextResponse.json({ error: o.error }, { status: 400 })

  // Va al final. El orden no tiene que ser contiguo, solo creciente.
  const { data: ultimo } = await supabase
    .from('gym_sesion_ejercicios')
    .select('orden')
    .eq('sesion_id', sesionId)
    .order('orden', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data, error } = await supabase
    .from('gym_sesion_ejercicios')
    .insert({
      user_id: userId,
      sesion_id: sesionId,
      ejercicio_id: body.ejercicioId,
      orden: (ultimo?.orden ?? -1) + 1,
      series: o.series,
      reps_min: o.repsMin,
      reps_max: o.repsMax,
    })
    .select(ITEM_COLS)
    .single()

  // La policy exige que sesión y ejercicio sean del usuario.
  if (error?.code === '42501') return NextResponse.json({ error: 'Esa sesión no existe' }, { status: 404 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  return NextResponse.json({ item: mapItem(data) }, { status: 201 })
}
