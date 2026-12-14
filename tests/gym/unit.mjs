import { agrupar, grupoSugerido, musculosDe, nivelRacha, notaAnterior, porGrupo, nombreGrupo, objetivoTexto, racha, semanaDeRacha, precarga, progreso, resumenSemana, ultimaVez, vistaDelDia } from './.gym/calc.mjs'
import { aniosEntre, feriadosEfectivos, feriadosNacionales, pascua } from './.gym/feriados.mjs'
import { diaSemana, hace, lunesDe, sumarDias } from './.gym/fechas.mjs'
import { kg, leerDecimal, limpiarDecimal, num, pesoACampo } from './.gym/numero.mjs'
import { objetivo, peso, fecha } from './.gym/validar.mjs'
import { eq, ok, section, summary } from '../finanzas/harness.mjs'

const serie = (n, reps, p) => ({ id: `s${n}-${reps}-${p}`, n, reps, peso: p })
const item = (id, ejercicioId, series_ = [], extra = {}) => ({
  id, ejercicioId, orden: 0, series: 3, repsMin: 8, repsMax: 12, rutinaItemId: null, series_, ...extra,
})
const sesion = (f, items) => ({ id: `ses-${f}`, fecha: f, nombre: '', nota: null, items })

section('SEPARADOR DECIMAL · la coma boliviana')
const tipear = texto => { let v = ''; for (const k of texto) v = limpiarDecimal(v + k); return v }
eq('82,5 tecla por tecla', tipear('82,5'), '82,5')
eq('82.5 con punto se ve con coma', tipear('82.5'), '82,5')
eq('un solo separador', tipear('8,2,5'), '8,25')
eq('máximo 2 decimales', tipear('2,125'), '2,12')
eq('descarta letras', tipear('8a0'), '80')
eq('lee 82,5', leerDecimal('82,5'), 82.5)
eq('vacío es peso corporal', leerDecimal(''), null)
eq('muestra 82.5 como 82,5', num(82.5), '82,5')
eq('miles con punto', num(12340), '12.340')
eq('peso corporal se muestra PC', kg(null), 'PC')
eq('precarga 1250 sin separador de miles', pesoACampo(1250), '1250')
eq('precarga 82.5', pesoACampo(82.5), '82,5')

section('FECHAS · lunes primero, huso local')
eq('12/12/2026 es sábado', diaSemana('2026-12-12'), 6)
eq('14/12/2026 es lunes', diaSemana('2026-12-14'), 1)
eq('13/12/2026 es domingo', diaSemana('2026-12-13'), 7)
eq('lunes de esa semana', lunesDe('2026-12-13'), '2026-12-07')
eq('cruza de mes', sumarDias('2026-11-30', 1), '2026-12-01')
eq('cruza de año', sumarDias('2026-12-31', 1), '2027-01-01')
eq('hace 7 días', hace('2026-12-05', '2026-12-12'), 'hace 7 días')
eq('ayer', hace('2026-12-11', '2026-12-12'), 'ayer')

section('VALIDACIÓN')
ok('fecha válida', fecha('2026-12-12') === '2026-12-12')
ok('rechaza 31 de febrero', fecha('2026-02-31') === null)
ok('rechaza texto', fecha('hoy') === null)
eq('rango al revés se da vuelta', objetivo({ series: 3, repsMin: 12, repsMax: 8 }), { series: 3, repsMin: 8, repsMax: 12 })
eq('rango 10–10 es fijo', objetivo({ series: 3, repsMin: 10, repsMax: 10 }), { series: 3, repsMin: 10, repsMax: null })
ok('rechaza 0 series', 'error' in objetivo({ series: 0, repsMin: 10 }))
ok('rechaza 21 series', 'error' in objetivo({ series: 21, repsMin: 10 }))
eq('peso vacío = corporal', peso(''), { ok: true, valor: null })
eq('redondea a 2 decimales', peso(82.555), { ok: true, valor: 82.56 })
ok('rechaza peso negativo', !peso(-1).ok)
eq('texto del objetivo', objetivoTexto({ series: 4, repsMin: 8, repsMax: 12 }), '4 × 8–12')
eq('texto con reps fijas', objetivoTexto({ series: 3, repsMin: 10, repsMax: null }), '3 × 10')

section('EL DÍA · rutina base vs sesión')
const rutina = [
  { id: 'r2', dia: 6, ejercicioId: 'remo', orden: 1, series: 3, repsMin: 10, repsMax: null },
  { id: 'r1', dia: 6, ejercicioId: 'sent', orden: 0, series: 4, repsMin: 8, repsMax: 10 },
  { id: 'r3', dia: 1, ejercicioId: 'banca', orden: 0, series: 4, repsMin: 8, repsMax: null },
]
const dias = [{ dia: 6, nombre: 'Pierna', descanso: false }, { dia: 7, nombre: '', descanso: true }]

let v = vistaDelDia('2026-12-12', [], rutina, dias)
eq('sin sesión muestra la rutina del sábado, en orden', v.items.map(i => i.ejercicioId), ['sent', 'remo'])
eq('toma el nombre del día', v.nombre, 'Pierna')
ok('sin sesión no hay id de sesión', v.items.every(i => i.sesionItemId === null))

// El sábado siguiente: otra fecha, sin sesión → la base otra vez.
const modificada = sesion('2026-12-12', [item('i1', 'sent', [], { rutinaItemId: 'r1' }), item('i9', 'curl')])
v = vistaDelDia('2026-12-12', [modificada], rutina, dias)
eq('con sesión manda la sesión', v.items.map(i => i.ejercicioId), ['sent', 'curl'])
eq('la key se conserva al pasar de base a sesión', v.items[0].key, 'r1')
v = vistaDelDia('2026-12-19', [modificada], rutina, dias)
eq('la semana siguiente vuelve la base', v.items.map(i => i.ejercicioId), ['sent', 'remo'])

v = vistaDelDia('2026-12-13', [], rutina, dias)
ok('domingo es descanso', v.descanso)
v = vistaDelDia('2026-12-13', [sesion('2026-12-13', [item('x', 'curl')])], rutina, dias)
ok('un domingo con ejercicios agregados ya no es descanso', !v.descanso)

section('LA ÚLTIMA VEZ · lo que se precarga')
const historial = [
  sesion('2026-11-28', [item('a', 'sent', [serie(1, 8, 70), serie(2, 8, 70)])]),
  sesion('2026-12-05', [item('b', 'sent', [serie(1, 8, 80), serie(2, 7, 80), serie(3, 6, 77.5)])]),
  sesion('2026-12-08', [item('c', 'banca', [serie(1, 10, 60)])]),
  // Un ejercicio que se hizo otro día de la semana también cuenta.
  sesion('2026-12-10', [item('d', 'remo', [serie(1, 12, 40)])]),
]
let u = ultimaVez('sent', '2026-12-12', historial)
eq('trae la sesión más reciente del ejercicio', u?.fecha, '2026-12-05')
eq('con sus series en orden', u?.series_.map(s => s.peso), [80, 80, 77.5])
eq('no mira la misma fecha ni el futuro', ultimaVez('sent', '2026-12-05', historial)?.fecha, '2026-11-28')
eq('sin historial → null', ultimaVez('curl', '2026-12-12', historial), null)
eq('remo aparece aunque fue un jueves', ultimaVez('remo', '2026-12-12', historial)?.fecha, '2026-12-10')

const obj = { series: 4, repsMin: 8, repsMax: 10 }
eq('serie 1 precarga la serie 1', precarga(1, u, obj), { peso: '80', reps: '8' })
eq('serie 3 precarga 77,5', precarga(3, u, obj), { peso: '77,5', reps: '6' })
eq('una serie de más repite la última', precarga(4, u, obj), { peso: '77,5', reps: '6' })
eq('primera vez: sin peso, reps del objetivo', precarga(1, null, obj), { peso: '', reps: '8' })

section('PROGRESO')
const p = progreso('sent', [...historial, sesion('2026-12-12', [item('e', 'sent', [serie(1, 8, 80), serie(2, 9, 80)])])])
eq('un punto por sesión, del más viejo al más nuevo', p.map(x => x.fecha), ['2026-11-28', '2026-12-05', '2026-12-12'])
eq('peso = la serie más pesada', p.map(x => x.peso), [70, 80, 80])
eq('reps totales', p.map(x => x.reps), [16, 21, 17])
eq('series', p.map(x => x.series), [2, 3, 2])
eq('volumen', p[1].volumen, 80 * 8 + 80 * 7 + 77.5 * 6)
eq('el primer registro no es récord', p[0].record, false)
eq('subir de 70 a 80 es récord', p[1].record, true)
eq('mismo peso con más reps también', p[2].record, true)
eq('la mejor serie a igual peso es la de más reps', p[2].mejor.reps, 9)

const pc = progreso('dom', [
  sesion('2026-12-01', [item('f', 'dom', [serie(1, 6, null)])]),
  sesion('2026-12-08', [item('g', 'dom', [serie(1, 8, null)])]),
])
eq('peso corporal cuenta como 0 kg', pc.map(x => x.peso), [0, 0])
eq('y el récord sale por reps', pc[1].record, true)

section('BISERIES · bloques contiguos')
const en = (id, conAnterior) => ({ id, conAnterior })
eq('sin enlaces, uno por bloque', agrupar([en('a', false), en('b', false)]).map(b => b.map(i => i.id)), [['a'], ['b']])
eq('biserie en medio', agrupar([en('a', false), en('b', false), en('c', true), en('d', false)]).map(b => b.map(i => i.id)), [['a'], ['b', 'c'], ['d']])
eq('triserie', agrupar([en('a', false), en('b', true), en('c', true)]).map(b => b.length), [3])
eq('el primero nunca se engancha a nada', agrupar([en('a', true), en('b', false)]).map(b => b.map(i => i.id)), [['a'], ['b']])
eq('dos biseries seguidas', agrupar([en('a', false), en('b', true), en('c', false), en('d', true)]).map(b => b.length), [2, 2])
eq('lista vacía', agrupar([]), [])
eq('nombres', [2, 3, 4].map(nombreGrupo), ['Biserie', 'Triserie', 'Circuito'])
v = vistaDelDia('2026-12-14', [], [
  { id: 'x1', dia: 1, ejercicioId: 'banca', orden: 0, series: 4, repsMin: 8, repsMax: null, conAnterior: false },
  { id: 'x2', dia: 1, ejercicioId: 'apert', orden: 1, series: 4, repsMin: 12, repsMax: null, conAnterior: true },
], [])
eq('la vista del día conserva el enlace de la rutina', v.items.map(i => i.conAnterior), [false, true])

section('LA RACHA · los descansos no la cortan')
// Rutina de lunes a viernes; sábado y domingo libres.
const rutinaLV = [1, 2, 3, 4, 5].map(d => ({ id: `l${d}`, dia: d, ejercicioId: 'x', orden: 0, series: 3, repsMin: 8, repsMax: null, conAnterior: false }))
const diasLV = [{ dia: 6, nombre: '', descanso: true }, { dia: 7, nombre: '', descanso: true }]
const hizo = f => sesion(f, [item(`i-${f}`, 'x', [serie(1, 8, 50)])])
const abierta = f => sesion(f, [item(`a-${f}`, 'x', [])])
// Lun 30/11 a vie 4/12 entrenó todo; fin de semana libre; lun 7 a jue 10 también.
const semanaLlena = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map(hizo)
let r = racha('2026-12-10', semanaLlena, rutinaLV, diasLV)
eq('9 días seguidos, el fin de semana no la corta', r.dias, 9)
eq('hoy ya está hecho', r.hoy, 'hecho')
r = racha('2026-12-11', semanaLlena, rutinaLV, diasLV)
eq('hoy toca y no entrenó todavía: la racha sigue', [r.dias, r.hoy], [9, 'pendiente'])
r = racha('2026-12-12', semanaLlena, rutinaLV, diasLV)
eq('pasó el viernes sin entrenar: se apagó', r.dias, 0)
eq('pero queda la mejor', r.mejor, 9)
r = racha('2026-12-10', [...semanaLlena.filter(s => s.fecha !== '2026-12-03'), abierta('2026-12-03')], rutinaLV, diasLV)
eq('abrir el día sin registrar series no cuenta', [r.dias, r.mejor], [5, 5])
r = racha('2026-12-07', [...semanaLlena.slice(0, 5), hizo('2026-12-05'), hizo('2026-12-07')], rutinaLV, diasLV)
eq('entrenar un sábado de descanso suma', r.dias, 7)
{
  const v = racha('2026-12-12', [], rutinaLV, diasLV)
  eq('sin nada registrado', [v.dias, v.mejor, v.hoy, v.vidas, v.corte], [0, 0, 'descanso', 0, null])
}
eq('niveles de la mascota', [0, 1, 2, 3, 6, 7, 13, 14, 20, 21, 29, 30, 59, 60, 99, 100, 364, 365, 1000].map(nivelRacha), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9])
const sem = semanaDeRacha('2026-12-09', [hizo('2026-12-07'), hizo('2026-12-09')], rutinaLV, diasLV)
eq('la semana día por día', sem.map(d => d.estado), ['hecho', 'perdido', 'hecho', 'futuro', 'futuro', 'descanso', 'descanso'])
eq('la llama crece con cada día hecho', sem.map(d => d.orden), [1, 0, 2, 0, 0, 0, 0])
eq('lo de antes del primer entreno no cuenta como fallado', semanaDeRacha('2026-12-09', [], rutinaLV, diasLV).map(d => d.estado).slice(0, 4), ['previo', 'previo', 'pendiente', 'futuro'])
eq('la semana de otra fecha, para la tira de días', semanaDeRacha('2026-12-16', [hizo('2026-12-01'), hizo('2026-12-07')], rutinaLV, diasLV, undefined, '2026-12-03').map(d => d.estado), ['previo', 'hecho', 'perdido', 'perdido', 'perdido', 'descanso', 'descanso'])

section('VIDAS DE LA RACHA')
{
  const marcas = (vidas = [], reinicios = []) => ({ vidas: new Set(vidas), reinicios: new Set(reinicios) })
  // Diez días hábiles entrenados (30 nov al 11 dic) y el lunes 14 sin entrenar.
  const diez = [...semanaLlena, hizo('2026-12-11')]
  let v = racha('2026-12-11', diez.slice(0, 6), rutinaLV, diasLV)
  eq('seis días entrenados: todavía sin vidas', [v.vidas, v.faltanParaVida], [0, 1])
  v = racha('2026-12-11', diez, rutinaLV, diasLV)
  eq('al séptimo se gana una vida', [v.vidas, v.faltanParaVida], [1, 4])

  v = racha('2026-12-15', diez, rutinaLV, diasLV)
  eq('faltó el lunes: la racha se corta y queda el corte', [v.dias, v.corte], [0, { racha: 10, dias: ['2026-12-14'], puede: true }])
  v = racha('2026-12-15', diez, rutinaLV, diasLV, undefined, marcas(['2026-12-14']))
  eq('con la vida usada, la racha sigue y la vida se gasta', [v.dias, v.vidas, v.corte], [10, 0, null])
  eq('el día salvado se ve como salvado', semanaDeRacha('2026-12-15', diez, rutinaLV, diasLV, undefined, '2026-12-15', marcas(['2026-12-14']))[0].estado, 'salvado')
  v = racha('2026-12-15', diez, rutinaLV, diasLV, undefined, marcas([], ['2026-12-14']))
  eq('si empezó de cero, ya no se ofrece', [v.dias, v.corte], [0, null])

  v = racha('2026-12-16', diez, rutinaLV, diasLV)
  eq('dos días fallados cuestan dos vidas: con una no alcanza', v.corte, { racha: 10, dias: ['2026-12-14', '2026-12-15'], puede: false })

  // Tres días, un fallo sin vidas, y después siete días más: la vida ganada después une la racha.
  const antes = ['2026-11-30', '2026-12-01', '2026-12-02'].map(hizo)
  const despues = ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'].map(hizo)
  v = racha('2026-12-14', [...antes, ...despues], rutinaLV, diasLV)
  eq('con la vida ganada después, el corte se puede revivir', [v.dias, v.vidas, v.corte], [7, 1, { racha: 3, dias: ['2026-12-03'], puede: true }])
  v = racha('2026-12-14', [...antes, ...despues], rutinaLV, diasLV, undefined, marcas(['2026-12-03']))
  eq('y al usarla se suman las dos rachas', [v.dias, v.vidas], [10, 0])

  const muchos = Array.from({ length: 40 }, (_, i) => sumarDias('2026-10-01', i)).map(hizo)
  eq('como mucho tres vidas', racha('2026-11-09', muchos, rutinaLV, diasLV).vidas, 3)
}

section('LA SEMANA')
const s = resumenSemana('2026-12-12', [
  ...historial,
  sesion('2026-12-11', [item('h', 'curl', [])]), // sesión abierta sin series: no cuenta
])
eq('entrenadas de la semana', [...s.entrenadas].sort(), ['2026-12-08', '2026-12-10'])
eq('series de la semana', s.series, 2)
eq('volumen de la semana', s.volumen, 600 + 480)

section('GRUPOS MUSCULARES · separadores en las listas')
eq('curl femoral es pierna, no brazo', grupoSugerido('Curl femoral en máquina'), 'Piernas')
eq('peso muerto rumano es pierna', grupoSugerido('Peso muerto rumano'), 'Piernas')
eq('peso muerto libre es espalda', grupoSugerido('Peso muerto libre'), 'Espalda')
eq('curl en banco inclinado es brazo', grupoSugerido('Curl alterno en banco inclinado'), 'Brazos')
eq('press inclinado es pecho', grupoSugerido('Press inclinado con mancuernas'), 'Pecho')
eq('face pull es hombro', grupoSugerido('Pájaros / face pull en polea'), 'Hombros')
eq('extensión de cuádriceps sin tilde', grupoSugerido('extension de cuadriceps'), 'Piernas')
eq('nombre raro queda sin grupo', grupoSugerido('Burpees'), null)
const pg = porGrupo([{ n: 'a', g: 'Piernas' }, { n: 'b', g: null }, { n: 'c', g: 'Pecho' }, { n: 'd', g: 'Piernas' }, { n: 'e', g: 'Cardio' }], x => x.g)
eq('orden fijo, desconocidos después y Otros al final', pg.map(x => x.grupo), ['Pecho', 'Piernas', 'Cardio', 'Otros'])
eq('dentro del grupo respeta el orden', pg[1].items.map(x => x.n), ['a', 'd'])

section('MÚSCULOS · el dibujo de cada ejercicio')
const m = n => { const r = musculosDe(n, grupoSugerido(n)); return `${r.vista}:${r.musculos.join('+')}` }
eq('curl femoral pinta isquios, no bíceps', m('Curl femoral en máquina'), 'espalda:isquios+gluteo')
eq('tríceps de espaldas', m('Extensión trasnuca de tríceps en polea'), 'espalda:triceps')
eq('curl de bíceps de frente', m('Curl con barra Z / inclinado con mancuernas'), 'frente:biceps')
eq('martillo suma antebrazo', m('Curl martillo'), 'frente:biceps+antebrazo')
eq('face pull es deltoide posterior', m('Face pull / cruces posteriores en polea'), 'espalda:deltoide')
eq('pájaros es deltoide posterior', m('Pájaros con mancuerna en banco inclinado'), 'espalda:deltoide')
eq('elevación lateral de frente', m('Elevaciones laterales en polea'), 'frente:deltoide')
eq('jalón unilateral no es elevación lateral', m('Jalón unilateral en polea'), 'espalda:dorsal')
eq('remo: dorsal y trapecio', m('Remo horizontal con barra'), 'espalda:dorsal+trapecio')
eq('rack pulls: trapecio y lumbar', m('Rack pulls (peso muerto parcial)'), 'espalda:trapecio+lumbar')
eq('abducción es glúteo', m('Abducción de cadera en máquina'), 'espalda:gluteo')
eq('talones es gemelo', m('Elevación de talones'), 'espalda:gemelo')
eq('prensa no es press de pecho', m('Sentadilla búlgara / prensa'), 'frente:cuadriceps')
eq('cruces posteriores no son pecho', m('Cruces en polea de abajo hacia arriba'), 'frente:pecho')
eq('crunch es abdomen', m('Crunch en polea'), 'frente:abdomen')
eq('sin pista usa el grupo', m('Burpees'), 'frente:')
eq('sin pista con grupo cargado', `${musculosDe('Máquina rara', 'Espalda').musculos}`, 'dorsal,trapecio,lumbar')

section('FERIADOS DE BOLIVIA')
eq('Pascua 2026', pascua(2026), '2026-04-05')
eq('Pascua 2027', pascua(2027), '2027-03-28')
eq('Pascua 2024', pascua(2024), '2024-03-31')
const f26 = new Map(feriadosNacionales(2026).map(f => [f.fecha, f.nombre]))
eq('Carnaval 2026 lunes y martes', [f26.has('2026-02-16'), f26.has('2026-02-17')], [true, true])
eq('Viernes Santo 2026', f26.has('2026-04-03'), true)
eq('Corpus Christi 2026', f26.has('2026-06-04'), true)
eq('21 de junio 2026 cae domingo: pasa al lunes', [f26.has('2026-06-21'), f26.has('2026-06-22')], [false, true])
eq('6 de agosto 2023 cae domingo: pasa al lunes 7', new Map(feriadosNacionales(2023).map(f => [f.fecha, f.nombre])).has('2023-08-07'), true)
eq('11 feriados al año', feriadosNacionales(2026).length, 11)
let fe = feriadosEfectivos([2026], [{ fecha: '2026-05-01', nombre: 'Día del Trabajo', activo: false }, { fecha: '2026-11-10', nombre: 'Santa Cruz', activo: true }])
eq('desactivar uno nacional lo saca', fe.has('2026-05-01'), false)
eq('agregar uno propio', fe.get('2026-11-10'), 'Santa Cruz')
eq('años desde el primer entreno hasta el próximo', aniosEntre('2025-03-01', '2026-12-14'), [2025, 2026, 2027])
eq('sin entrenos: este año y el próximo', aniosEntre(null, '2026-12-14'), [2026, 2027])

section('FERIADOS · no cortan la racha')
// Jueves 3/12 como feriado: no se entrenó y la racha sigue.
const fer = new Map([['2026-12-03', 'Feriado de prueba']])
const sinJueves = semanaLlena.filter(s => s.fecha !== '2026-12-03')
eq('sin feriado, faltar el jueves la corta', racha('2026-12-10', sinJueves, rutinaLV, diasLV).dias, 5)
eq('con feriado, el jueves es descanso', racha('2026-12-10', sinJueves, rutinaLV, diasLV, fer).dias, 8)
eq('la semana marca el feriado como descanso',
  semanaDeRacha('2026-12-04', sinJueves, rutinaLV, diasLV, fer).map(d => d.estado).slice(0, 5),
  ['hecho', 'hecho', 'hecho', 'descanso', 'hecho'])
eq('entrenar en feriado suma igual', racha('2026-12-10', semanaLlena, rutinaLV, diasLV, fer).dias, 9)
const vFer = vistaDelDia('2026-12-03', [], rutinaLV, diasLV, fer)
eq('la vista del feriado es descanso pero conserva la rutina', [vFer.descanso, vFer.feriado, vFer.items.length], [true, 'Feriado de prueba', 1])
eq('un día normal no tiene feriado', vistaDelDia('2026-12-02', [], rutinaLV, diasLV, fer).feriado, null)

section('NOTAS POR DÍA')
const conNota = (f, nota) => sesion(f, [item(`n-${f}`, 'x', [], { nota })])
const hist = [conNota('2026-12-01', 'Agarre cerrado'), conNota('2026-12-03', null), conNota('2026-12-05', 'Subir a 60'), conNota('2026-12-09', 'Hoy')]
eq('la nota más reciente antes del día', notaAnterior('x', '2026-12-09', hist), { fecha: '2026-12-05', nota: 'Subir a 60' })
eq('salta los días sin nota', notaAnterior('x', '2026-12-05', hist), { fecha: '2026-12-01', nota: 'Agarre cerrado' })
eq('nada antes', notaAnterior('x', '2026-12-01', hist), null)
eq('otro ejercicio no tiene', notaAnterior('y', '2026-12-31', hist), null)

process.exit(summary() === 0 ? 0 : 1)
