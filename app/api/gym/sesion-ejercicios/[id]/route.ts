import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { ITEM_COLS, mapItem } from '@/lib/gym/load'
import { objetivo } from '@/lib/gym/validar'

/**
 * Cambiar un ejercicio de la sesión: reemplazarlo por otro, ajustar su
 * objetivo o escribirle la nota del día. Solo para esta fecha.
 *
 * Al reemplazarlo, las series ya registradas pasan al ejercicio nuevo: el caso
 * real es "anoté en el que no era", no "hice dos ejercicios en la misma fila".
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const cambios: Record<string, unknown> = {}

  if (body?.ejercicioId !== undefined) {
    if (typeof body.ejercicioId !== 'string') return NextResponse.json({ error: 'Ejercicio inválido' }, { status: 400 })
    cambios.ejercicio_id = body.ejercicioId
  }
  if (body?.series !== undefined || body?.repsMin !== undefined) {
    const o = objetivo(body)
    if ('error' in o) return NextResponse.json({ error: o.error }, { status: 400 })
    cambios.series = o.series
    cambios.reps_min = o.repsMin
    cambios.reps_max = o.repsMax
  }
  // Unir con el de arriba (biserie) o separarlo, solo para esta sesión.
  if (body?.conAnterior !== undefined) {
    if (typeof body.conAnterior !== 'boolean') return NextResponse.json({ error: 'Valor inválido' }, { status: 400 })
    cambios.con_anterior = body.conAnterior
  }
  // La nota del día. Vacía la borra. Se respetan los saltos de línea.
  if (body?.nota !== undefined) {
    if (body.nota !== null && typeof body.nota !== 'string') return NextResponse.json({ error: 'Nota inválida' }, { status: 400 })
    const nota = typeof body.nota === 'string' ? body.nota.trim() : ''
    if (nota.length > 500) return NextResponse.json({ error: 'La nota puede tener hasta 500 caracteres' }, { status: 400 })
    cambios.nota = nota || null
  }
  if (!Object.keys(cambios).length) return NextResponse.json({ error: 'Nada que cambiar' }, { status: 400 })

  const { data, error } = await supabase
    .from('gym_sesion_ejercicios')
    .update(cambios)
    .eq('id', id)
    .eq('user_id', userId)
    .select(ITEM_COLS)
    .maybeSingle()

  if (error?.code === '42501') return NextResponse.json({ error: 'Ese ejercicio no existe' }, { status: 400 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Ese ejercicio no está en la sesión' }, { status: 404 })

  return NextResponse.json({ item: mapItem(data) })
}

/**
 * Quitarlo de esta sesión, con sus series.
 *
 * Si era el PRIMERO de una biserie, el que lo seguía queda marcado como "unido
 * al anterior" y se pegaría al bloque de arriba, que no tiene nada que ver. Por
 * eso se lo suelta, y se devuelve su id para que el cliente haga lo mismo.
 */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data, error } = await supabase
    .from('gym_sesion_ejercicios')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('sesion_id, orden, con_anterior')
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Ese ejercicio no está en la sesión' }, { status: 404 })

  let soltado: string | null = null
  if (!data.con_anterior) {
    const { data: siguiente } = await supabase
      .from('gym_sesion_ejercicios')
      .select('id, con_anterior')
      .eq('sesion_id', data.sesion_id)
      .gt('orden', data.orden)
      .order('orden')
      .limit(1)
      .maybeSingle()
    if (siguiente?.con_anterior) {
      await supabase.from('gym_sesion_ejercicios').update({ con_anterior: false }).eq('id', siguiente.id)
      soltado = siguiente.id
    }
  }

  return NextResponse.json({ success: true, soltado })
}
