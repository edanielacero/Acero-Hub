import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { MARCA_COLS, mapMarca } from '@/lib/gym/load'
import { fecha as validarFecha } from '@/lib/gym/validar'
import { VIDAS_MAX } from '@/lib/gym/calc'

/**
 * Lo que decide el usuario cuando se le corta la racha: gastar vidas en los
 * días fallados (`vida`) o empezar de cero (`reinicio`).
 *
 * Cuántas vidas tiene se calcula en el cliente desde las sesiones
 * (lib/gym/calc.ts); acá no se vuelve a contar. Es una racha personal: quien
 * mande vidas de más solo se hace trampa a sí mismo, y RLS impide tocar las de
 * otro. Sí se acota lo que entra: fechas pasadas y como mucho VIDAS_MAX.
 */
export async function POST(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const tipo = body?.tipo
  if (tipo !== 'vida' && tipo !== 'reinicio') return NextResponse.json({ error: 'Acción inválida' }, { status: 400 })

  const crudas: unknown[] = Array.isArray(body?.fechas) ? body.fechas : []
  const fechas = [...new Set(crudas.map(validarFecha))]
  if (!fechas.length || fechas.length > VIDAS_MAX || fechas.some(f => !f)) {
    return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 })
  }
  // Solo días que ya pasaron: hoy todavía se puede entrenar. (UTC alcanza para acotar.)
  const manana = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  if (fechas.some(f => f! >= manana)) return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 })

  const { data, error } = await supabase
    .from('gym_racha_marcas')
    .upsert(fechas.map(fecha => ({ user_id: userId, fecha, tipo })), { onConflict: 'user_id,fecha' })
    .select(MARCA_COLS)

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ marcas: (data ?? []).map(mapMarca) })
}
