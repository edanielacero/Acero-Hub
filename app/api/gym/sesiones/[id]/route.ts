import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'

/**
 * Borrar la sesión de una fecha = volver a la rutina base ese día. Se lleva
 * los cambios del día y las series registradas (cascade); el cliente lo
 * confirma antes cuando hay series.
 */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data, error } = await supabase
    .from('gym_sesiones')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Esa sesión no existe' }, { status: 404 })

  return NextResponse.json({ success: true })
}
