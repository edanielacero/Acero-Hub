import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { FERIADO_COLS, mapFeriado } from '@/lib/gym/load'
import { fecha as validarFecha, texto } from '@/lib/gym/validar'

/**
 * Los cambios del usuario sobre los feriados calculados (lib/gym/feriados.ts):
 * desactivar uno nacional, o agregar uno propio (departamental o decretado).
 * Una fila por fecha; PUT la crea o la pisa.
 */
export async function PUT(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const fecha = validarFecha(body?.fecha)
  if (!fecha) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 })
  const nombre = texto(body?.nombre, 60)
  if (!nombre) return NextResponse.json({ error: 'Ponle un nombre al feriado' }, { status: 400 })
  if (typeof body?.activo !== 'boolean') return NextResponse.json({ error: 'Valor inválido' }, { status: 400 })

  const { data, error } = await supabase
    .from('gym_feriados')
    .upsert({ user_id: userId, fecha, nombre, activo: body.activo }, { onConflict: 'user_id,fecha' })
    .select(FERIADO_COLS)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ feriado: mapFeriado(data) })
}

/** Borra el cambio de esa fecha: vuelve a valer el cálculo. */
export async function DELETE(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const fecha = validarFecha(new URL(request.url).searchParams.get('fecha'))
  if (!fecha) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 })

  const { error } = await supabase.from('gym_feriados').delete().eq('user_id', userId).eq('fecha', fecha)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ success: true })
}
