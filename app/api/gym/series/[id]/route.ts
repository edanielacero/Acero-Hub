import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'

/** Desmarcar una serie: deja de contar para el progreso. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data, error } = await supabase
    .from('gym_series')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Esa serie no existe' }, { status: 404 })

  return NextResponse.json({ success: true })
}
