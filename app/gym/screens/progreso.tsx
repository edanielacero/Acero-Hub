'use client'

import { useMemo, useState, type ReactNode } from 'react'
import {
  METRICAS, SIN_GRUPO, metricaNatural, nivelRacha, normalizar, porGrupo, progreso, racha, semanaDeRacha,
  type DiaDeLaSemana, type Metrica, type Punto, VIDAS_MAX,
} from '@/lib/gym/calc'
import { DIAS, aFecha, corta, hoy } from '@/lib/gym/fechas'
import { num } from '@/lib/gym/numero'
import type { Ejercicio } from '@/lib/gym/types'
import { useGym } from '../components/data'
import { Chispa, Grafico } from '../components/grafico'
import { Llama, Mascota, Vidas } from '../components/racha'
import { Cuerpo, Flecha, Hero, Hoja, Pagina, SeparadorGrupo, Tarjeta, TituloTarjeta } from '../components/ui'
import { GymLink } from '../router'

/**
 * Arriba, la racha y Chispa en el azul. Después la semana día por día, con
 * una llama por cada día que tocaba entrenar. Y el progreso de un ejercicio a
 * la vez, elegido con un buscador separado por grupo muscular. Entrenar en sí
 * vive en la primera pestaña.
 */
export function ProgresoScreen() {
  const { sesiones, rutina, dias, feriados, marcas } = useGym()
  const hoyF = hoy()
  const sinRutina = rutina.length === 0

  const fuego = useMemo(() => racha(hoyF, sesiones, rutina, dias, feriados, marcas), [hoyF, sesiones, rutina, dias, feriados, marcas])
  const semanaDias = useMemo(() => semanaDeRacha(hoyF, sesiones, rutina, dias, feriados, hoyF, marcas), [hoyF, sesiones, rutina, dias, feriados, marcas])
  const tocan = semanaDias.filter(d => d.estado !== 'descanso').length
  const hechos = semanaDias.filter(d => d.estado === 'hecho').length

  const mensaje = sinRutina
    ? 'Arma tu semana base y el primer entreno la enciende.'
    : fuego.corte?.puede
      ? `Se apagó tu racha de ${plural(fuego.corte.racha, 'día', 'días')}. Usa una vida en Entrenar para recuperarla.`
      : fuego.hoy === 'hecho'
      ? 'Hoy ya sumaste.'
      : fuego.hoy === 'pendiente'
        ? fuego.dias > 0 ? 'Hoy toca: entrena para que no se apague.' : 'Hoy toca: tu próximo entreno la enciende.'
        : fuego.dias > 0 ? 'Hoy es descanso: la racha se mantiene.'
          : fuego.mejor > 0 ? 'Se apagó. El próximo entreno la vuelve a encender.' : 'Tu primer entreno enciende tu racha.'

  return (
    <Pagina>
      <Hero>
        <p className="text-[14px] font-medium text-white/70">Tu racha</p>
        <div className="mt-1 flex items-end gap-4">
          <Mascota nivel={nivelRacha(fuego.dias)} className="-mb-1 -ml-2 h-[128px] w-[110px] shrink-0" />
          <div className="pb-2">
            <p className="gym-num text-[72px]">{fuego.dias}</p>
            <p className="mt-1 text-[16px] font-semibold">{fuego.dias === 1 ? 'día seguido' : 'días seguidos'}</p>
            {fuego.mejor > fuego.dias && (
              <p className="mt-0.5 text-[13px] text-white/70">Tu mejor: {fuego.mejor}</p>
            )}
          </div>
        </div>
        {!sinRutina && (
          // Las vidas: 1 cada DIAS_POR_VIDA días entrenados, hasta VIDAS_MAX.
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5">
            <Vidas n={fuego.vidas} max={VIDAS_MAX} vacio="text-white/40" />
            <span className="text-[14px] leading-tight text-white/85">
              {fuego.vidas === VIDAS_MAX
                ? 'Tienes todas tus vidas. ¡Tu racha está protegida!'
                : fuego.faltanParaVida === 1
                  ? 'Entrena 1 día más y gana una vida para tu racha'
                  : `Entrena ${fuego.faltanParaVida} días más y gana una vida para tu racha`}
            </span>
          </div>
        )}
        <p className="mt-3 text-[15px] text-white/85">{mensaje}</p>

        {sinRutina ? (
          <GymLink href="/gym/ajustes/rutina" className="gym-btn gym-btn-rojo mt-5">Armar mi rutina <Flecha /></GymLink>
        ) : fuego.hoy === 'pendiente' ? (
          <GymLink href="/gym" className="gym-btn gym-btn-rojo mt-5">Entrenar ahora <Flecha /></GymLink>
        ) : null}
      </Hero>

      <Cuerpo>
        {/* ── La semana, en llamas ── */}
        <Tarjeta>
          <TituloTarjeta derecha={
            <span className="text-[14px] text-[var(--gym-tinta-2)]">
              <b className="text-[var(--gym-tinta)]">{hechos}</b>{tocan ? ` de ${tocan}` : ''} días
            </span>
          }>Esta semana</TituloTarjeta>

          <div className="mt-4 grid grid-cols-7 gap-1">
            {semanaDias.map(d => <DiaLlama key={d.fecha} d={d} hoyF={hoyF} nivel={nivelRacha(fuego.dias)} />)}
          </div>

        </Tarjeta>

        {/* ── Progreso ── */}
        <ProgresoEjercicio />
      </Cuerpo>
    </Pagina>
  )
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/**
 * Un solo gráfico: el del ejercicio elegido. Se cambia desde un botón con su
 * nombre, que abre una hoja con buscador y los ejercicios por grupo muscular.
 */
function ProgresoEjercicio() {
  const { sesiones, ejercicios } = useGym()
  const [elegido, setElegido] = useState<string | null>(null)
  const [elegida, setElegida] = useState<Metrica | null>(null)
  const [hoja, setHoja] = useState(false)

  // Los que tienen series, del último entrenado al más viejo.
  const conDatos = useMemo(() => {
    return ejercicios
      .map(e => ({ ...e, puntos: progreso(e.id, sesiones) }))
      .filter(x => x.puntos.length > 0)
      .sort((a, b) => b.puntos[b.puntos.length - 1].fecha.localeCompare(a.puntos[a.puntos.length - 1].fecha))
  }, [ejercicios, sesiones])

  if (!conDatos.length) {
    return (
      <Tarjeta>
        <TituloTarjeta>Progreso</TituloTarjeta>
        <p className="mt-2 text-[15px] text-[var(--gym-tinta-2)]">
          Registra tu primera serie y aquí vas a ver cómo sube cada ejercicio.
        </p>
      </Tarjeta>
    )
  }

  const actual = conDatos.find(x => x.id === elegido) ?? conDatos[0]
  const metrica = elegida ?? metricaNatural(actual.puntos)
  const meta = METRICAS.find(m => m.id === metrica)!

  const elegir = (id: string) => {
    setElegido(id)
    setElegida(null)
    setHoja(false)
  }

  return (
    <Tarjeta className="!px-0 pb-4">
      <div className="px-5"><TituloTarjeta>Progreso</TituloTarjeta></div>

      <button
        onClick={() => setHoja(true)}
        aria-haspopup="dialog"
        className="mx-5 mt-3 flex w-[calc(100%-40px)] items-center gap-3 rounded-xl bg-[var(--gym-gris)] px-4 py-3 text-left active:opacity-70"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--gym-tinta-3)]">{actual.grupo ?? SIN_GRUPO}</span>
          <span className="block truncate text-[17px] font-bold text-[var(--gym-tinta)]">{actual.nombre}</span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-[var(--gym-azul)]">Cambiar</span>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0 text-[var(--gym-azul)]">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <Titular puntos={actual.puntos} metrica={metrica} unidad={meta.unidad} />

      <div className="mt-5 px-5">
        <Grafico
          etiqueta={`${meta.nombre} de ${actual.nombre}`}
          unidad={meta.unidad}
          puntos={actual.puntos.map(p => ({
            fecha: p.fecha,
            valor: p[metrica],
            record: metrica === 'peso' && p.record,
            detalle: `${p.mejor.peso === null ? 'PC' : `${num(p.mejor.peso)} kg`} × ${p.mejor.reps} reps`,
          }))}
        />
      </div>

      <div className="mx-5 mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[var(--gym-gris)] p-1" role="tablist" aria-label="Métrica">
        {METRICAS.map(m => (
          <BotonMetrica key={m.id} activo={m.id === metrica} onClick={() => setElegida(m.id)}>{m.nombre}</BotonMetrica>
        ))}
      </div>

      <HojaEjercicios
        abierta={hoja}
        onCerrar={() => setHoja(false)}
        ejercicios={conDatos}
        actual={actual.id}
        onElegir={elegir}
      />
    </Tarjeta>
  )
}

/** Elegir qué ejercicio ver: buscador y lista por grupo muscular. */
function HojaEjercicios({ abierta, onCerrar, ejercicios, actual, onElegir }: {
  abierta: boolean
  onCerrar: () => void
  ejercicios: (Ejercicio & { puntos: Punto[] })[]
  actual: string
  onElegir: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const nq = normalizar(q.trim())
  const grupos = useMemo(
    () => porGrupo(
      ejercicios
        .filter(x => !nq || normalizar(x.nombre).includes(nq) || normalizar(x.grupo ?? '').includes(nq))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      x => x.grupo,
    ),
    [ejercicios, nq],
  )
  const cerrar = () => { setQ(''); onCerrar() }

  return (
    <Hoja abierta={abierta} onCerrar={cerrar} titulo="Ver progreso de">
      <label className="relative block">
        <span className="sr-only">Buscar ejercicio</span>
        <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--gym-tinta-3)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Buscar ejercicio o grupo"
          className="gym-campo gym-campo-texto !pl-11"
          enterKeyHint="search"
        />
      </label>

      {grupos.length === 0 && (
        <p className="py-6 text-center text-[15px] text-[var(--gym-tinta-2)]">Ningún ejercicio coincide con «{q.trim()}».</p>
      )}

      {grupos.map(g => (
        <section key={g.grupo} aria-label={g.grupo}>
          <SeparadorGrupo grupo={g.grupo} cantidad={g.items.length} />
          <ul>
            {g.items.map(x => {
              const m = metricaNatural(x.puntos)
              const d = x.puntos[x.puntos.length - 1][m] - x.puntos[0][m]
              const es = x.id === actual
              return (
                <li key={x.id}>
                  <button
                    onClick={() => { setQ(''); onElegir(x.id) }}
                    aria-current={es}
                    className="grid w-full grid-cols-[1fr_auto_56px] items-center gap-3 border-b border-[var(--gym-gris)] py-3.5 text-left active:opacity-60"
                  >
                    <span className={`truncate text-[16px] font-semibold ${es ? 'text-[var(--gym-azul)]' : ''}`}>{x.nombre}</span>
                    <Delta valor={d} unidad={m === 'peso' ? 'kg' : 'reps'} />
                    <Chispa valores={x.puntos.slice(-10).map(p => p[m])} ancho={56} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Hoja>
  )
}

function BotonMetrica({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={activo}
      onClick={onClick}
      className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${activo ? 'bg-white text-[var(--gym-azul)] shadow-[0_1px_2px_rgba(11,20,48,0.1)]' : 'text-[var(--gym-tinta-2)]'}`}
    >{children}</button>
  )
}

/** Cambio desde el primer registro: sube en azul, baja en rojo, siempre con signo. */
function Delta({ valor, unidad, decimales = 1 }: { valor: number; unidad: string; decimales?: number }) {
  if (valor === 0) return <span className="text-[14px] font-medium text-[var(--gym-tinta-3)]">igual</span>
  return (
    <span className={`gym-cifra whitespace-nowrap text-[14px] font-bold ${valor > 0 ? 'text-[var(--gym-azul)]' : 'text-[var(--gym-rojo)]'}`}>
      {valor > 0 ? '+' : '−'}{num(Math.abs(valor), decimales)} {unidad}
    </span>
  )
}

/** El número grande: último valor y cuánto cambió desde el primero. */
function Titular({ puntos, metrica, unidad }: { puntos: Punto[]; metrica: Metrica; unidad: string }) {
  const ult = puntos[puntos.length - 1]
  const primero = puntos[0]
  const d = ult[metrica] - primero[metrica]

  return (
    <div className="mt-5 flex items-end justify-between gap-4 px-5">
      <p className="gym-num text-[60px] text-[var(--gym-tinta)]">
        {num(ult[metrica], 1)}
        <span className="ml-1.5 text-[18px] font-semibold not-italic text-[var(--gym-tinta-3)]">{unidad}</span>
      </p>
      <div className="pb-1.5 text-right">
        {puntos.length > 1 ? (
          <>
            <Delta valor={d} unidad={unidad} />
            <p className="text-[13px] text-[var(--gym-tinta-3)]">desde el {corta(primero.fecha)}</p>
          </>
        ) : (
          <p className="text-[13px] text-[var(--gym-tinta-3)]">primer registro</p>
        )}
      </div>
    </div>
  )
}

const NOMBRE_ESTADO = { hecho: 'entrenado', pendiente: 'toca hoy', perdido: 'no entrenado', futuro: 'toca', descanso: 'descanso', previo: 'antes de empezar', salvado: 'salvado con una vida' }

/** Un día de la semana: su letra, su llama (o un guion si es descanso) y su número. */
function DiaLlama({ d, hoyF, nivel }: { d: DiaDeLaSemana; hoyF: string; nivel: number }) {
  const esHoy = d.fecha === hoyF
  return (
    // Solo informa: no lleva a Entrenar.
    <div
      role="group"
      aria-label={`${DIAS[d.dia].largo} ${corta(d.fecha)}: ${NOMBRE_ESTADO[d.estado]}`}
      className="flex flex-col items-center gap-1"
    >
      <span className={`text-[12px] font-semibold ${esHoy ? 'text-[var(--gym-rojo)]' : 'text-[var(--gym-tinta-3)]'}`}>{DIAS[d.dia].letra}</span>
      <span className="flex h-[46px] w-full items-end justify-center">
        {d.estado === 'descanso'
          ? <span className="mb-3 h-[3px] w-3 rounded-full bg-[var(--gym-borde-fuerte)]" />
          : <Llama tipo={d.estado} orden={d.orden} nivel={nivel} className="h-[44px] w-[38px]" />}
      </span>
      <span className={`text-[12px] ${esHoy ? 'font-bold text-[var(--gym-tinta)]' : 'text-[var(--gym-tinta-3)]'}`}>{aFecha(d.fecha).getDate()}</span>
    </div>
  )
}
