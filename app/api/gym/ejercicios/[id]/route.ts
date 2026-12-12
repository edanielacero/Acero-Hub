import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { EJ_COLS, mapEjercicio } from '@/lib/gym/load'
import { texto } from '@/lib/gym/validar'

/** Renombrar: corrige el nombre en la rutina y en todo el historial a la vez. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const nombre = texto(body?.nombre, 80)
  if (!nombre) return NextResponse.json({ error: 'Falta el nombre del ejercicio' }, { status: 400 })

  const { data, error } = await supabase
    .from('gym_ejercicios')
    .update({ nombre })
    .eq('id', id)
    .eq('user_id', userId)
    .select(EJ_COLS)
    .maybeSingle()

  if (error?.code === '23505') {
    return NextResponse.json({ error: 'Ya tienes un ejercicio con ese nombre' }, { status: 409 })
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Ese ejercicio no existe' }, { status: 404 })

  return NextResponse.json({ ejercicio: mapEjercicio(data) })
}
