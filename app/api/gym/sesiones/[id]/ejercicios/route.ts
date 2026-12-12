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

  // `posicion` = cuántos ejercicios quedan antes del nuevo (0 = al principio).
  // Sin ella, va al final.
  const posicion = body?.posicion
  if (posicion !== undefined && (!Number.isInteger(posicion) || posicion < 0)) {
    return NextResponse.json({ error: 'Posición inválida' }, { status: 400 })
  }

  const { data: actuales, error: e1 } = await supabase
    .from('gym_sesion_ejercicios')
    .select('id, orden')
    .eq('sesion_id', sesionId)
    .eq('user_id', userId)
    .order('orden', { ascending: true })
  if (e1) return NextResponse.json({ error: e1.message }, { status: 400 })

  const lista = actuales ?? []
  let orden: number
  if (posicion === undefined || posicion >= lista.length) {
    // Al final. El orden no tiene que ser contiguo, solo creciente.
    orden = (lista[lista.length - 1]?.orden ?? -1) + 1
  } else {
    // Hacerle lugar: se renumera 0, 1, 2… dejando libre el hueco de `posicion`.
    // Son los ejercicios de un día (diez, quince): una actualización por fila
    // alcanza y no hace falta una función en la base.
    for (const [k, fila] of lista.entries()) {
      const nuevo = k < posicion ? k : k + 1
      if (fila.orden === nuevo) continue
      const { error } = await supabase.from('gym_sesion_ejercicios').update({ orden: nuevo }).eq('id', fila.id).eq('user_id', userId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    }
    orden = posicion
  }

  const { data, error } = await supabase
    .from('gym_sesion_ejercicios')
    .insert({
      user_id: userId,
      sesion_id: sesionId,
      ejercicio_id: body.ejercicioId,
      orden,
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
