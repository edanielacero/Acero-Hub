import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { SESION_COLS, mapSesion } from '@/lib/gym/load'
import { fecha as validarFecha } from '@/lib/gym/validar'

/**
 * Devuelve la sesión de una fecha, creándola desde la rutina base si todavía no
 * existe. Idempotente: el cliente la llama antes del primer cambio de un día y
 * no tiene que saber si otra pestaña ya la creó.
 */
export async function POST(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const fecha = validarFecha(body?.fecha)
  if (!fecha) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 })

  const { data: id, error } = await supabase.rpc('gym_iniciar_sesion', { p_fecha: fecha })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  const { data, error: e2 } = await supabase
    .from('gym_sesiones')
    .select(SESION_COLS)
    .eq('id', id)
    .single()
  if (e2) return NextResponse.json({ error: e2.message }, { status: 400 })

  return NextResponse.json({ sesion: mapSesion(data) })
}
