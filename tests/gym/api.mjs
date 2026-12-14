import { URL_, SRV, ANON } from '../finanzas/env.mjs'
import { eq, ok, section, summary, sweepTestUsers } from '../finanzas/harness.mjs'

/**
 * La API de Gym contra la base real, con dos usuarios temporales que se borran
 * al terminar. El segundo existe solo para comprobar que no puede leer ni
 * escribir nada del primero.
 */

const BASE = process.env.GYM_BASE_URL ?? 'http://localhost:3000'
const REF = URL_.match(/https:\/\/([a-z0-9]+)\./)[1]

const admin = (p, i = {}) => fetch(`${URL_}${p}`, {
  ...i, headers: { apikey: SRV, Authorization: `Bearer ${SRV}`, 'Content-Type': 'application/json', ...i.headers },
})

const usuarios = []

async function crearUsuario(etiqueta) {
  const email = `gym-${etiqueta}-${Date.now()}@acerotest.local`
  const password = `Test-${Math.random().toString(36).slice(2)}-9xQ!`
  const u = await admin('/auth/v1/admin/users', {
    method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }),
  }).then(r => r.json())
  if (!u.id) throw new Error('sin usuario: ' + JSON.stringify(u))
  usuarios.push(u.id)

  const proyecto = await admin('/rest/v1/projects?slug=eq.gym&select=id').then(r => r.json())
  if (!proyecto[0]) throw new Error('falta la fila de "gym" en projects')
  await admin('/rest/v1/project_access', {
    method: 'POST',
    body: JSON.stringify({ user_id: u.id, project_id: proyecto[0].id, granted_by: u.id }),
  })

  const sesion = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(r => r.json())
  if (!sesion.access_token) throw new Error('sin sesión: ' + JSON.stringify(sesion))

  // Formato de cookie de @supabase/ssr: base64- + base64url(JSON de la sesión).
  const cookie = `sb-${REF}-auth-token=base64-${Buffer.from(JSON.stringify(sesion)).toString('base64url')}`
  return (p, i = {}) => fetch(`${BASE}${p}`, {
    ...i, headers: { cookie, 'Content-Type': 'application/json', ...i.headers },
  })
}

async function limpiar() {
  for (const id of usuarios) {
    // Todas las tablas gym_* se van solas por el `on delete cascade` de user_id.
    await admin(`/rest/v1/project_access?user_id=eq.${id}`, { method: 'DELETE' })
    await admin(`/rest/v1/profiles?id=eq.${id}`, { method: 'DELETE' })
    await admin(`/auth/v1/admin/users/${id}`, { method: 'DELETE' })
  }
}

const post = (body) => ({ method: 'POST', body: JSON.stringify(body) })
const json = r => r.json()

try {
  await sweepTestUsers(URL_, SRV)
  const api = await crearUsuario('a')
  const intruso = await crearUsuario('b')

  section('ARRANQUE · todo vacío')
  let res = await api('/api/gym')
  let d = await res.json()
  ok('GET /api/gym responde 200', res.status === 200, `status ${res.status}`)
  eq('sin ejercicios', d.ejercicios?.length, 0)
  eq('sin rutina', d.rutina?.length, 0)
  eq('sin sesiones', d.sesiones?.length, 0)

  section('CATÁLOGO')
  res = await api('/api/gym/ejercicios', post({ nombre: '  Sentadilla  ', grupo: 'Piernas' }))
  const sent = (await res.json()).ejercicio
  ok('crea Sentadilla', res.status === 201, `status ${res.status}`)
  eq('recorta espacios', sent?.nombre, 'Sentadilla')
  res = await api('/api/gym/ejercicios', post({ nombre: 'sentadilla' }))
  const dup = (await res.json()).ejercicio
  ok('el mismo nombre en minúsculas devuelve el existente', res.status === 200 && dup?.id === sent.id, `status ${res.status}`)
  const remo = (await api('/api/gym/ejercicios', post({ nombre: 'Remo con barra' })).then(json)).ejercicio
  const curl = (await api('/api/gym/ejercicios', post({ nombre: 'Curl martillo' })).then(json)).ejercicio
  eq('respeta el grupo que se manda', sent?.grupo, 'Piernas')
  eq('sin grupo, lo deduce del nombre', remo?.grupo, 'Espalda')
  eq('curl es brazo', curl?.grupo, 'Brazos')
  const raro = (await api('/api/gym/ejercicios', post({ nombre: 'Burpees' })).then(json)).ejercicio
  eq('si no lo reconoce, queda sin grupo', raro?.grupo, null)
  res = await api('/api/gym/ejercicios', post({ nombre: '   ' }))
  ok('rechaza nombre vacío', res.status === 400, `status ${res.status}`)

  res = await api(`/api/gym/ejercicios/${curl.id}`, { method: 'PATCH', body: JSON.stringify({ nombre: 'Curl martillo alterno' }) })
  ok('renombra', res.status === 200, `status ${res.status}`)
  res = await api(`/api/gym/ejercicios/${curl.id}`, { method: 'PATCH', body: JSON.stringify({ nombre: 'remo con barra' }) })
  ok('no deja renombrar a un nombre ya usado', res.status === 409, `status ${res.status}`)

  section('RUTINA BASE · sábado (6)')
  res = await api('/api/gym/rutina/6', {
    method: 'PUT',
    body: JSON.stringify({
      nombre: 'Pierna',
      descanso: false,
      items: [
        { ejercicioId: sent.id, series: 4, repsMin: 8, repsMax: 10 },
        { ejercicioId: remo.id, series: 3, repsMin: 12, repsMax: 12 },
      ],
    }),
  })
  d = await res.json()
  ok('guarda el día', res.status === 200, `status ${res.status} ${JSON.stringify(d)}`)
  eq('nombre del día', d.dia?.nombre, 'Pierna')
  eq('dos ejercicios en orden', d.items?.map(i => i.ejercicioId), [sent.id, remo.id])
  eq('rango 12–12 queda como fijo', d.items?.[1].repsMax, null)

  res = await api('/api/gym/rutina/8', { method: 'PUT', body: JSON.stringify({ items: [] }) })
  ok('rechaza el día 8', res.status === 400, `status ${res.status}`)
  res = await api('/api/gym/rutina/6', { method: 'PUT', body: JSON.stringify({ items: [{ ejercicioId: sent.id, series: 0, repsMin: 8 }] }) })
  ok('rechaza 0 series', res.status === 400, `status ${res.status}`)
  d = await api('/api/gym').then(json)
  eq('un PUT rechazado no borró el día', d.rutina.filter(r => r.dia === 6).length, 2)

  await api('/api/gym/rutina/7', { method: 'PUT', body: JSON.stringify({ nombre: '', descanso: true, items: [] }) })

  section('SESIÓN · se crea copiando la base')
  const SAB = '2026-12-12', SAB2 = '2026-12-19', SAB0 = '2026-12-05'
  res = await api('/api/gym/sesiones', post({ fecha: SAB }))
  const ses = (await res.json()).sesion
  ok('crea la sesión del sábado', res.status === 200, `status ${res.status}`)
  eq('copia el nombre del día', ses?.nombre, 'Pierna')
  eq('copia los ejercicios de la rutina', ses?.items.map(i => i.ejercicioId), [sent.id, remo.id])
  ok('cada uno recuerda de qué fila de la rutina salió', ses?.items.every(i => i.rutinaItemId))

  const [a, b] = await Promise.all([
    api('/api/gym/sesiones', post({ fecha: SAB })).then(json),
    api('/api/gym/sesiones', post({ fecha: SAB })).then(json),
  ])
  ok('pedirla de nuevo (dos a la vez) devuelve la misma', a.sesion.id === ses.id && b.sesion.id === ses.id)
  eq('y no duplica los ejercicios', a.sesion.items.length, 2)
  res = await api('/api/gym/sesiones', post({ fecha: '2026-02-30' }))
  ok('rechaza fecha imposible', res.status === 400, `status ${res.status}`)

  section('CAMBIOS SOLO PARA ESE DÍA')
  const itemSent = ses.items[0], itemRemo = ses.items[1]
  res = await api(`/api/gym/sesiones/${ses.id}/ejercicios`, post({ ejercicioId: curl.id, series: 3, repsMin: 10 }))
  const itemCurl = (await res.json()).item
  ok('agrega curl solo a esta sesión', res.status === 201, `status ${res.status}`)
  eq('va al final', itemCurl?.orden, 2)

  // En otra posición: al principio y en medio. El resto se corre para hacerle lugar.
  const ordenDelDia = async () => (await api('/api/gym').then(json)).sesiones.find(x => x.id === ses.id).items.map(i => i.ejercicioId)
  res = await api(`/api/gym/sesiones/${ses.id}/ejercicios`, post({ ejercicioId: raro.id, series: 3, repsMin: 10, posicion: 0 }))
  const alPrincipio = (await res.json()).item
  ok('agrega al principio', res.status === 201 && alPrincipio?.orden === 0, `status ${res.status} orden ${alPrincipio?.orden}`)
  eq('queda primero y los demás se corren', await ordenDelDia(), [raro.id, sent.id, remo.id, curl.id])
  res = await api(`/api/gym/sesiones/${ses.id}/ejercicios`, post({ ejercicioId: remo.id, series: 2, repsMin: 8, posicion: 2 }))
  const enMedio = (await res.json()).item
  eq('agrega en medio (después del segundo)', (await ordenDelDia()).indexOf(remo.id), 2)
  res = await api(`/api/gym/sesiones/${ses.id}/ejercicios`, post({ ejercicioId: curl.id, series: 3, repsMin: 10, posicion: -1 }))
  ok('rechaza una posición negativa', res.status === 400, `status ${res.status}`)
  await api(`/api/gym/sesion-ejercicios/${alPrincipio.id}`, { method: 'DELETE' })
  await api(`/api/gym/sesion-ejercicios/${enMedio.id}`, { method: 'DELETE' })
  eq('al sacarlos vuelve el orden de antes', await ordenDelDia(), [sent.id, remo.id, curl.id])
  res = await api(`/api/gym/sesion-ejercicios/${itemRemo.id}`, { method: 'DELETE' })
  ok('quita el remo de esta sesión', res.status === 200, `status ${res.status}`)
  res = await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ series: 5, repsMin: 5, repsMax: null }) })
  ok('cambia el objetivo de sentadilla a 5×5', res.status === 200, `status ${res.status}`)

  d = await api('/api/gym').then(json)
  eq('la rutina base sigue intacta', d.rutina.filter(r => r.dia === 6).map(r => [r.ejercicioId, r.series]), [[sent.id, 4], [remo.id, 3]])
  ok('la semana siguiente no tiene sesión (sale la base)', !d.sesiones.some(s => s.fecha === SAB2))

  section('SERIES')
  res = await api('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 1, reps: 5, peso: 82.5 }))
  let s1 = (await res.json()).serie
  ok('registra 82,5 × 5', res.status === 201, `status ${res.status}`)
  eq('guarda el decimal', s1?.peso, 82.5)
  res = await api('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 1, reps: 6, peso: 82.5 }))
  const s1b = (await res.json()).serie
  ok('confirmar la misma serie corrige, no duplica', s1b?.id === s1.id && s1b.reps === 6)
  await api('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 2, reps: 5, peso: 85 }))
  res = await api('/api/gym/series', post({ sesionEjercicioId: itemCurl.id, n: 1, reps: 12, peso: '' }))
  const pc = (await res.json()).serie
  eq('peso vacío = peso corporal', pc?.peso, null)
  res = await api('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 3, reps: 5, peso: -1 }))
  ok('rechaza peso negativo', res.status === 400, `status ${res.status}`)
  res = await api('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 0, reps: 5, peso: 80 }))
  ok('rechaza la serie 0', res.status === 400, `status ${res.status}`)

  d = await api('/api/gym').then(json)
  const leida = d.sesiones.find(s => s.id === ses.id)
  eq('se lee de vuelta: sentadilla con 2 series', leida.items.find(i => i.id === itemSent.id).series_.map(s => [s.n, s.reps, s.peso]), [[1, 6, 82.5], [2, 5, 85]])

  res = await api(`/api/gym/series/${pc.id}`, { method: 'DELETE' })
  ok('desmarca una serie', res.status === 200, `status ${res.status}`)

  section('CAMBIAR EL EJERCICIO CON SERIES YA ANOTADAS')
  res = await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ ejercicioId: remo.id }) })
  const cambiado = (await res.json()).item
  ok('lo reemplaza', res.status === 200 && cambiado.ejercicioId === remo.id, `status ${res.status}`)
  eq('las series pasan al nuevo', cambiado?.series_.length, 2)
  await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ ejercicioId: sent.id }) })

  section('VOLVER A LA BASE')
  const otra = (await api('/api/gym/sesiones', post({ fecha: SAB0 })).then(json)).sesion
  await api('/api/gym/series', post({ sesionEjercicioId: otra.items[0].id, n: 1, reps: 8, peso: 80 }))
  res = await api(`/api/gym/sesiones/${otra.id}`, { method: 'DELETE' })
  ok('borra la sesión', res.status === 200, `status ${res.status}`)
  d = await api('/api/gym').then(json)
  ok('se fue con sus series', !d.sesiones.some(s => s.id === otra.id))
  ok('la otra sesión sigue', d.sesiones.some(s => s.id === ses.id))

  section('RUTINA REESCRITA · las sesiones no se enteran')
  await api('/api/gym/rutina/6', {
    method: 'PUT', body: JSON.stringify({ nombre: 'Pierna B', items: [{ ejercicioId: remo.id, series: 2, repsMin: 6 }] }),
  })
  d = await api('/api/gym').then(json)
  const sesTrasCambio = d.sesiones.find(s => s.id === ses.id)
  eq('la sesión conserva su nombre', sesTrasCambio.nombre, 'Pierna')
  eq('y sus ejercicios', sesTrasCambio.items.map(i => i.ejercicioId), [sent.id, curl.id])
  const nueva = (await api('/api/gym/sesiones', post({ fecha: SAB2 })).then(json)).sesion
  eq('una sesión nueva sale de la rutina nueva', nueva.items.map(i => i.ejercicioId), [remo.id])

  section('BISERIES · se guardan, se copian y se sueltan')
  res = await api('/api/gym/rutina/3', {
    method: 'PUT',
    body: JSON.stringify({
      nombre: 'Biseries',
      items: [
        { ejercicioId: sent.id, series: 3, repsMin: 10, conAnterior: true },
        { ejercicioId: remo.id, series: 3, repsMin: 10, conAnterior: true },
        { ejercicioId: curl.id, series: 3, repsMin: 12 },
      ],
    }),
  })
  d = await res.json()
  ok('guarda el miércoles', res.status === 200, `status ${res.status} ${JSON.stringify(d)}`)
  eq('el primero no puede ir unido a nada; el segundo sí', d.items?.map(i => i.conAnterior), [false, true, false])
  const MIE = '2026-12-16'
  const sesMie = (await api('/api/gym/sesiones', post({ fecha: MIE })).then(json)).sesion
  eq('la sesión copia los enlaces', sesMie?.items.map(i => i.conAnterior), [false, true, false])
  res = await api(`/api/gym/sesion-ejercicios/${sesMie.items[2].id}`, { method: 'PATCH', body: JSON.stringify({ conAnterior: true }) })
  ok('une el curl solo ese día (triserie)', res.status === 200 && (await res.json()).item?.conAnterior === true, `status ${res.status}`)
  res = await api(`/api/gym/sesion-ejercicios/${sesMie.items[2].id}`, { method: 'PATCH', body: JSON.stringify({ conAnterior: 'si' }) })
  ok('rechaza un enlace que no es booleano', res.status === 400, `status ${res.status}`)
  d = await api('/api/gym').then(json)
  eq('la rutina base no se enteró', d.rutina.filter(r => r.dia === 3).map(r => r.conAnterior), [false, true, false])
  res = await api(`/api/gym/sesion-ejercicios/${sesMie.items[0].id}`, { method: 'DELETE' })
  const borrado = await res.json()
  eq('quitar la cabeza suelta al siguiente', borrado.soltado, sesMie.items[1].id)
  d = await api('/api/gym').then(json)
  eq('el que queda primero ya no va unido; el curl sigue con él', d.sesiones.find(s => s.id === sesMie.id).items.map(i => i.conAnterior), [false, true])
  res = await api(`/api/gym/sesion-ejercicios/${sesMie.items[2].id}`, { method: 'DELETE' })
  eq('quitar uno del medio o del final no suelta nada', (await res.json()).soltado, null)

  section('NOTAS · una por ejercicio y por día')
  const notaDe = async () => (await api('/api/gym').then(json)).sesiones.find(s => s.id === ses.id).items.find(i => i.id === itemSent.id).nota
  eq('arranca sin nota', await notaDe(), null)
  res = await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: '  Rodillas afuera\nbajar lento  ' }) })
  ok('guarda la nota', res.status === 200, `status ${res.status}`)
  eq('recorta espacios y respeta el salto de línea', await notaDe(), 'Rodillas afuera\nbajar lento')
  res = await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: 'x'.repeat(501) }) })
  ok('rechaza más de 500 caracteres', res.status === 400, `status ${res.status}`)
  res = await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: 42 }) })
  ok('rechaza una nota que no es texto', res.status === 400, `status ${res.status}`)
  await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: '   ' }) })
  eq('vacía la borra', await notaDe(), null)
  await api(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: 'Queda para el intruso' }) })

  section('FERIADOS · cambios sobre el cálculo')
  eq('arranca sin cambios', (await api('/api/gym').then(json)).feriados, [])
  res = await api('/api/gym/feriados', { method: 'PUT', body: JSON.stringify({ fecha: '2026-05-01', nombre: 'Día del Trabajo', activo: false }) })
  eq('desactiva uno nacional', (await res.json()).feriado, { fecha: '2026-05-01', nombre: 'Día del Trabajo', activo: false })
  res = await api('/api/gym/feriados', { method: 'PUT', body: JSON.stringify({ fecha: '2026-09-24', nombre: 'Santa Cruz', activo: true }) })
  ok('agrega uno propio', res.status === 200, `status ${res.status}`)
  res = await api('/api/gym/feriados', { method: 'PUT', body: JSON.stringify({ fecha: '2026-09-24', nombre: 'Día de Santa Cruz', activo: true }) })
  ok('la misma fecha se pisa, no se duplica', res.status === 200, `status ${res.status}`)
  d = await api('/api/gym').then(json)
  eq('quedan los dos', d.feriados.map(f => [f.fecha, f.nombre, f.activo]).sort(), [['2026-05-01', 'Día del Trabajo', false], ['2026-09-24', 'Día de Santa Cruz', true]])
  for (const [nombre, body] of [
    ['fecha inválida', { fecha: '2026-02-30', nombre: 'X', activo: true }],
    ['sin nombre', { fecha: '2026-03-01', nombre: '  ', activo: true }],
    ['nombre muy largo', { fecha: '2026-03-01', nombre: 'x'.repeat(61), activo: true }],
    ['activo que no es booleano', { fecha: '2026-03-01', nombre: 'X', activo: 'si' }],
  ]) {
    res = await api('/api/gym/feriados', { method: 'PUT', body: JSON.stringify(body) })
    ok(`rechaza ${nombre}`, res.status === 400, `status ${res.status}`)
  }
  res = await api('/api/gym/feriados?fecha=2026-05-01', { method: 'DELETE' })
  ok('borrar el cambio vuelve al cálculo', res.status === 200, `status ${res.status}`)
  eq('queda solo el propio', (await api('/api/gym').then(json)).feriados.map(f => f.fecha), ['2026-09-24'])

  section('OTRO USUARIO · no ve ni toca nada')
  d = await intruso('/api/gym').then(json)
  eq('no ve feriados ajenos', d.feriados, [])
  await intruso('/api/gym/feriados?fecha=2026-09-24', { method: 'DELETE' })
  eq('no puede borrar un feriado ajeno', (await api('/api/gym').then(json)).feriados.length, 1)
  res = await intruso(`/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: JSON.stringify({ nota: 'Hackeado' }) })
  ok('no puede escribir la nota ajena', res.status === 404, `status ${res.status}`)
  eq('la nota sigue', await notaDe(), 'Queda para el intruso')
  eq('no ve ejercicios ajenos', d.ejercicios.length, 0)
  eq('no ve sesiones ajenas', d.sesiones.length, 0)
  res = await intruso('/api/gym/series', post({ sesionEjercicioId: itemSent.id, n: 9, reps: 1, peso: 1 }))
  ok('no puede colgar una serie del ejercicio ajeno', res.status >= 400, `status ${res.status}`)
  res = await intruso(`/api/gym/sesiones/${ses.id}/ejercicios`, post({ ejercicioId: sent.id, series: 3, repsMin: 10 }))
  ok('no puede agregar a la sesión ajena', res.status >= 400, `status ${res.status}`)
  res = await intruso('/api/gym/rutina/1', { method: 'PUT', body: JSON.stringify({ items: [{ ejercicioId: sent.id, series: 3, repsMin: 10 }] }) })
  ok('no puede usar un ejercicio ajeno en su rutina', res.status >= 400, `status ${res.status}`)
  res = await intruso(`/api/gym/sesiones/${ses.id}`, { method: 'DELETE' })
  ok('no puede borrar la sesión ajena', res.status === 404, `status ${res.status}`)
  res = await intruso(`/api/gym/series/${s1.id}`, { method: 'DELETE' })
  ok('no puede borrar una serie ajena', res.status === 404, `status ${res.status}`)
  res = await intruso(`/api/gym/ejercicios/${sent.id}`, { method: 'PATCH', body: JSON.stringify({ nombre: 'Hackeado' }) })
  ok('no puede renombrar un ejercicio ajeno', res.status === 404, `status ${res.status}`)
  d = await api('/api/gym').then(json)
  eq('los datos del primero siguen intactos', d.ejercicios.find(e => e.id === sent.id).nombre, 'Sentadilla')
  eq('su sesión también', d.sesiones.find(s => s.id === ses.id).items.find(i => i.id === itemSent.id).series_.length, 2)

  section('SIN SESIÓN · toda ruta responde 401')
  for (const [nombre, path, init] of [
    ['GET /api/gym', '/api/gym', {}],
    ['POST /api/gym/ejercicios', '/api/gym/ejercicios', post({})],
    ['PATCH /api/gym/ejercicios/:id', `/api/gym/ejercicios/${sent.id}`, { method: 'PATCH', body: '{}' }],
    ['PUT /api/gym/rutina/:dia', '/api/gym/rutina/1', { method: 'PUT', body: '{}' }],
    ['POST /api/gym/sesiones', '/api/gym/sesiones', post({})],
    ['DELETE /api/gym/sesiones/:id', `/api/gym/sesiones/${ses.id}`, { method: 'DELETE' }],
    ['POST /api/gym/sesiones/:id/ejercicios', `/api/gym/sesiones/${ses.id}/ejercicios`, post({})],
    ['PATCH /api/gym/sesion-ejercicios/:id', `/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'PATCH', body: '{}' }],
    ['DELETE /api/gym/sesion-ejercicios/:id', `/api/gym/sesion-ejercicios/${itemSent.id}`, { method: 'DELETE' }],
    ['POST /api/gym/series', '/api/gym/series', post({})],
    ['DELETE /api/gym/series/:id', `/api/gym/series/${s1.id}`, { method: 'DELETE' }],
    ['PUT /api/gym/feriados', '/api/gym/feriados', { method: 'PUT', body: '{}' }],
    ['DELETE /api/gym/feriados', '/api/gym/feriados?fecha=2026-01-01', { method: 'DELETE' }],
  ]) {
    const r = await fetch(`${BASE}${path}`, { ...init, headers: { 'Content-Type': 'application/json' } })
    ok(`${nombre} → 401`, r.status === 401, `status ${r.status}`)
  }
} finally {
  await limpiar()
}

process.exit(summary() === 0 ? 0 : 1)
