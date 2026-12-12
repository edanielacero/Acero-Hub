import { requireUser } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { grupoSugerido } from '@/lib/gym/calc'
import { EJ_COLS, mapEjercicio } from '@/lib/gym/load'
import { texto } from '@/lib/gym/validar'

/**
 * Alta de un ejercicio en el catálogo. Si ya existe uno con ese nombre (sin
 * mirar mayúsculas) devuelve ESE en vez de fallar: para quien lo pide desde el
 * selector, "crear Press banca" y "elegir Press banca" son lo mismo.
 */
export async function POST(request: Request) {
  const { supabase, userId } = await requireUser()
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const nombre = texto(body?.nombre, 80)
  if (!nombre) return NextResponse.json({ error: 'Falta el nombre del ejercicio' }, { status: 400 })
  // Sin grupo, se adivina por el nombre: las listas se separan por grupo y un
  // ejercicio sin él cae en "Otros".
  const grupo = (body?.grupo ? texto(body.grupo, 40) : null) || grupoSugerido(nombre)

  const { data, error } = await supabase
    .from('gym_ejercicios')
    .insert({ user_id: userId, nombre, grupo: grupo || null })
    .select(EJ_COLS)
    .single()

  if (error?.code === '23505') {
    const { data: todos } = await supabase.from('gym_ejercicios').select(EJ_COLS).eq('user_id', userId)
    const existente = (todos ?? []).find(e => e.nombre.trim().toLowerCase() === nombre.toLowerCase())
    if (existente) return NextResponse.json({ ejercicio: mapEjercicio(existente) })
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  return NextResponse.json({ ejercicio: mapEjercicio(data) }, { status: 201 })
}
