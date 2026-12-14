import { createAdminClient } from '@/lib/supabase-server'
import { requireApiAdmin } from '@/lib/access'
import { NextResponse } from 'next/server'

const MIN_PASSWORD = 8
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * El admin crea una cuenta con correo y contraseña elegidos por él, sin pasar
 * por la invitación: la cuenta queda lista para entrar.
 *
 * Crear el usuario es una llamada a la Auth API (no hay policy de RLS que la
 * cubra), igual que en /api/invite/accept: va con el cliente admin. El perfil
 * lo crea el trigger `on_auth_user_created`, y los accesos se insertan con el
 * cliente del propio admin (la policy "Solo admin gestiona accesos" lo deja).
 */
export async function POST(request: Request) {
  const gate = await requireApiAdmin()
  if (!gate.ok) return gate.response

  const body = await request.json().catch(() => null)
  const email = String(body?.email ?? '').toLowerCase().trim()
  const password = String(body?.password ?? '')
  const name = String(body?.name ?? '').trim()
  const projectIds: string[] = Array.isArray(body?.projectIds)
    ? body.projectIds.filter((x: unknown): x is string => typeof x === 'string')
    : []

  if (!EMAIL.test(email)) return NextResponse.json({ error: 'Correo inválido' }, { status: 400 })
  if (password.length < MIN_PASSWORD) {
    return NextResponse.json({ error: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres` }, { status: 400 })
  }
  if (name.length > 80) return NextResponse.json({ error: 'El nombre es demasiado largo' }, { status: 400 })

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    // Lo crea el admin: no hay correo que confirmar.
    email_confirm: true,
    user_metadata: { name: name || email.split('@')[0] },
  })
  if (error || !data.user) {
    const yaExiste = error?.status === 422 || /already/i.test(error?.message ?? '')
    return NextResponse.json(
      { error: yaExiste ? 'Ya existe una cuenta con este correo' : (error?.message ?? 'No se pudo crear el usuario') },
      { status: yaExiste ? 409 : 400 },
    )
  }
  const userId = data.user.id

  if (projectIds.length > 0) {
    const { error: accesoError } = await gate.supabase.from('project_access').insert(
      projectIds.map(projectId => ({ user_id: userId, project_id: projectId, granted_by: gate.userId })),
    )
    if (accesoError) {
      // Sin los accesos pedidos la cuenta queda a medias: se deshace entera.
      await admin.auth.admin.deleteUser(userId)
      return NextResponse.json({ error: `No se pudieron dar los accesos: ${accesoError.message}` }, { status: 400 })
    }
  }

  // Una invitación pendiente a este correo ya no sirve: la cuenta existe. La
  // tabla no tiene policy de delete, como en /api/invite/[id].
  await admin.from('invitations').delete().eq('email', email).is('used_at', null)

  return NextResponse.json({ success: true, user: { id: userId, email, name: name || email.split('@')[0] } })
}
