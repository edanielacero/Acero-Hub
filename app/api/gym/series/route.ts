import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { SERIE_COLS, mapSerie } from '@/lib/gym/load'
import { entero, peso as validarPeso } from '@/lib/gym/validar'

/**
 * Confirmar la serie N de un ejercicio de la sesión. Es un upsert sobre
 * `(sesion_ejercicio_id, n)`: el doble toque, o confirmar de nuevo una fila
 * corregida, no duplica nada.
 */
export async function POST(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const itemId = typeof body?.sesionEjercicioId === 'string' ? body.sesionEjercicioId : ''
  const n = entero(body?.n, 1, 30)
  const reps = entero(body?.reps, 0, 500)
  const p = validarPeso(body?.peso)

  if (!itemId) return NextResponse.json({ error: 'Falta el ejercicio' }, { status: 400 })
  if (n === null) return NextResponse.json({ error: 'Número de serie inválido' }, { status: 400 })
  if (reps === null) return NextResponse.json({ error: 'Las reps van de 0 a 500' }, { status: 400 })
  if (!p.ok) return NextResponse.json({ error: 'El peso no es válido' }, { status: 400 })

  const { data, error } = await supabase
    .from('gym_series')
    .upsert(
      { user_id: userId, sesion_ejercicio_id: itemId, n, reps, peso: p.valor },
      { onConflict: 'sesion_ejercicio_id,n' },
    )
    .select(SERIE_COLS)
    .single()

  if (error?.code === '42501') return NextResponse.json({ error: 'Ese ejercicio no está en la sesión' }, { status: 404 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  return NextResponse.json({ serie: mapSerie(data) }, { status: 201 })
}
