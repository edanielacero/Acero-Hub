import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { DIA_COLS, RUTINA_COLS, mapDia, mapRutina } from '@/lib/gym/load'
import { entero, objetivo, texto } from '@/lib/gym/validar'

const MAX_EJERCICIOS = 30

/**
 * Reescribe un día entero de la rutina base. Las sesiones que ya existen no se
 * enteran: guardan su propia copia (ver gym_iniciar_sesion).
 */
export async function PUT(request: Request, { params }: { params: Promise<{ dia: string }> }) {
  const { dia: diaParam } = await params
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const dia = entero(diaParam, 1, 7)
  if (dia === null) return NextResponse.json({ error: 'Día inválido' }, { status: 400 })

  const body = await request.json().catch(() => null)
  const nombre = texto(body?.nombre ?? '', 60)
  if (nombre === null) return NextResponse.json({ error: 'El nombre del día es muy largo' }, { status: 400 })
  const descanso = Boolean(body?.descanso)

  const crudos: unknown[] = Array.isArray(body?.items) ? body.items : []
  if (crudos.length > MAX_EJERCICIOS) {
    return NextResponse.json({ error: `Máximo ${MAX_EJERCICIOS} ejercicios por día` }, { status: 400 })
  }

  const items: { ejercicioId: string; series: number; repsMin: number; repsMax: number | null; conAnterior: boolean }[] = []
  for (const c of crudos) {
    const r = c as Record<string, unknown>
    if (typeof r?.ejercicioId !== 'string') {
      return NextResponse.json({ error: 'Falta un ejercicio' }, { status: 400 })
    }
    const o = objetivo(r)
    if ('error' in o) return NextResponse.json({ error: o.error }, { status: 400 })
    // El primero del día no tiene a quién unirse (la función lo fuerza igual).
    const conAnterior: boolean = items.length > 0 && r.conAnterior === true
    items.push({ ejercicioId: r.ejercicioId, series: o.series, repsMin: o.repsMin, repsMax: o.repsMax, conAnterior })
  }

  const { error } = await supabase.rpc('gym_guardar_dia', {
    p_dia: dia,
    p_nombre: nombre,
    p_descanso: descanso,
    p_items: items,
  })
  // 42501 = la policy rechazó un ejercicio que no es del usuario.
  if (error?.code === '42501') return NextResponse.json({ error: 'Ese ejercicio no existe' }, { status: 400 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  const [d, r] = await Promise.all([
    supabase.from('gym_dias').select(DIA_COLS).eq('user_id', userId).eq('dia', dia).single(),
    supabase.from('gym_rutina').select(RUTINA_COLS).eq('user_id', userId).eq('dia', dia).order('orden'),
  ])

  return NextResponse.json({
    dia: d.data ? mapDia(d.data) : { dia, nombre, descanso },
    items: (r.data ?? []).map(mapRutina),
  })
}
