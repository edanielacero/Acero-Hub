'use client'

import { useMemo, useRef, useState } from 'react'
import {
  METRICAS, metricaNatural, nivelRacha, progreso, racha, resumenSemana, semanaDeRacha,
  type DiaDeLaSemana, type Metrica, type Punto,
} from '@/lib/gym/calc'
import { DIAS, aFecha, corta, hoy } from '@/lib/gym/fechas'
import { num } from '@/lib/gym/numero'
import { useGym } from '../components/data'
import { Chispa, Grafico } from '../components/grafico'
import { Llama, Mascota } from '../components/racha'
import { Cuerpo, Flecha, Hero, Pagina, Tarjeta, TituloTarjeta } from '../components/ui'
import { GymLink } from '../router'

/**
 * Arriba, la racha y Chispa en el azul. Después la semana día por día, con
 * una llama por cada día que tocaba entrenar. Y el progreso de un ejercicio a
 * la vez. Entrenar en sí vive en la primera pestaña.
 */
export function ProgresoScreen() {
  const { sesiones, rutina, dias, ejercicios, nombreDe } = useGym()
  const hoyF = hoy()
  const sinRutina = rutina.length === 0

  const fuego = useMemo(() => racha(hoyF, sesiones, rutina, dias), [hoyF, sesiones, rutina, dias])
  const semanaDias = useMemo(() => semanaDeRacha(hoyF, sesiones, rutina, dias), [hoyF, sesiones, rutina, dias])
  const semana = useMemo(() => resumenSemana(hoyF, sesiones), [hoyF, sesiones])
  const tocan = semanaDias.filter(d => d.estado !== 'descanso').length
  const hechos = semanaDias.filter(d => d.estado === 'hecho').length

  const porEjercicio = useMemo(() => {
    return ejercicios
      .map(e => ({ id: e.id, puntos: progreso(e.id, sesiones) }))
      .filter(x => x.puntos.length > 0)
      .sort((a, b) => b.puntos[b.puntos.length - 1].fecha.localeCompare(a.puntos[a.puntos.length - 1].fecha))
  }, [ejercicios, sesiones])

  const [elegido, setElegido] = useState<string | null>(null)
  const [metricaElegida, setMetrica] = useState<Metrica | null>(null)
  const progresoRef = useRef<HTMLDivElement>(null)

  const actual = porEjercicio.find(x => x.id === elegido) ?? porEjercicio[0]
  const metrica = metricaElegida ?? (actual ? metricaNatural(actual.puntos) : 'peso')
  const meta = METRICAS.find(m => m.id === metrica)!

  const elegir = (id: string, desdeLista = false) => {
    setElegido(id)
    setMetrica(null)
    if (desdeLista) progresoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mensaje = sinRutina
    ? 'Arma tu semana base y el primer entreno la enciende.'
    : fuego.hoy === 'hecho'
      ? 'Hoy ya sumaste. Chispa está feliz.'
      : fuego.hoy === 'pendiente'
        ? fuego.dias > 0 ? 'Hoy toca: entrena para que no se apague.' : 'Hoy toca: tu próximo entreno la enciende.'
        : fuego.dias > 0 ? 'Hoy es descanso: la racha se mantiene.'
          : fuego.mejor > 0 ? 'Se apagó. El próximo entreno la vuelve a encender.' : 'Tu primer entreno enciende a Chispa.'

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
        <p className="mt-3 text-[15px] text-white/85">{mensaje}</p>

        {sinRutina ? (
          <GymLink href="/gym/ajustes" className="gym-btn gym-btn-rojo mt-5">Armar mi rutina <Flecha /></GymLink>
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
            {semanaDias.map(d => <DiaLlama key={d.fecha} d={d} hoyF={hoyF} />)}
          </div>

          {semana.series > 0 && (
            <p className="mt-4 text-[14px] text-[var(--gym-tinta-2)]">
              <b className="gym-cifra text-[var(--gym-tinta)]">{semana.series}</b> series ·{' '}
              <b className="gym-cifra text-[var(--gym-tinta)]">{num(semana.volumen, 0)}</b> kg levantados
            </p>
          )}
        </Tarjeta>

        {/* ── Progreso ── */}
        <div ref={progresoRef} className="scroll-mt-4">
          {!actual ? (
            <Tarjeta>
              <TituloTarjeta>Progreso</TituloTarjeta>
              <p className="mt-2 text-[15px] text-[var(--gym-tinta-2)]">
                Registra tu primera serie y aquí vas a ver cómo sube cada ejercicio.
              </p>
            </Tarjeta>
          ) : (
            <Tarjeta className="!px-0 pb-4">
              <div className="px-5"><TituloTarjeta>Progreso</TituloTarjeta></div>

              <div className="gym-sin-barra mt-1 flex gap-5 overflow-x-auto border-b border-[var(--gym-borde)] px-5" role="tablist" aria-label="Ejercicio">
                {porEjercicio.map(x => (
                  <button key={x.id} role="tab" aria-selected={x.id === actual.id} className="gym-tab" onClick={() => elegir(x.id)}>
                    {nombreDe(x.id)}
                  </button>
                ))}
              </div>

              <Titular puntos={actual.puntos} metrica={metrica} unidad={meta.unidad} />

              <div className="mt-5 px-5">
                <Grafico
                  etiqueta={`${meta.nombre} de ${nombreDe(actual.id)}`}
                  unidad={meta.unidad}
                  puntos={actual.puntos.map(p => ({
                    fecha: p.fecha,
                    valor: p[metrica],
                    record: metrica === 'peso' && p.record,
                    detalle: `${p.mejor.peso === null ? 'PC' : num(p.mejor.peso)} × ${p.mejor.reps} · ${p.series} series`,
                  }))}
                />
              </div>

              <div className="mx-5 mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[var(--gym-gris)] p-1" role="tablist" aria-label="Métrica">
                {METRICAS.map(m => (
                  <button
                    key={m.id}
                    role="tab"
                    aria-selected={m.id === metrica}
                    onClick={() => setMetrica(m.id)}
                    className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${m.id === metrica ? 'bg-white text-[var(--gym-azul)] shadow-[0_1px_2px_rgba(11,20,48,0.1)]' : 'text-[var(--gym-tinta-2)]'}`}
                  >{m.nombre}</button>
                ))}
              </div>
            </Tarjeta>
          )}
        </div>

        {/* ── Ejercicios ── */}
        {porEjercicio.length > 1 && (
          <Tarjeta className="!py-2">
            <ul>
              {porEjercicio.map(x => {
                const m = metricaNatural(x.puntos)
                const d = x.puntos[x.puntos.length - 1][m] - x.puntos[0][m]
                return (
                  <li key={x.id} className="border-b border-[var(--gym-gris)] last:border-b-0">
                    <button
                      onClick={() => elegir(x.id, true)}
                      className="grid w-full grid-cols-[1fr_auto_64px] items-center gap-4 py-3.5 text-left active:opacity-60"
                    >
                      <span className="truncate text-[15px] font-semibold">{nombreDe(x.id)}</span>
                      <Delta valor={d} unidad={m === 'peso' ? 'kg' : 'reps'} />
                      <Chispa valores={x.puntos.slice(-10).map(p => p[m])} ancho={64} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </Tarjeta>
        )}
      </Cuerpo>
    </Pagina>
  )
}

/** Cambio desde el primer registro: sube en azul, baja en rojo, siempre con signo. */
function Delta({ valor, unidad }: { valor: number; unidad: string }) {
  if (valor === 0) return <span className="text-[14px] font-medium text-[var(--gym-tinta-3)]">igual</span>
  return (
    <span className={`gym-cifra whitespace-nowrap text-[14px] font-bold ${valor > 0 ? 'text-[var(--gym-azul)]' : 'text-[var(--gym-rojo)]'}`}>
      {valor > 0 ? '+' : '−'}{num(Math.abs(valor), 1)} {unidad}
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

const NOMBRE_ESTADO = { hecho: 'entrenado', pendiente: 'toca hoy', perdido: 'no entrenado', futuro: 'toca', descanso: 'descanso', previo: 'antes de empezar' }

/** Un día de la semana: su letra, su llama (o un guion si es descanso) y su número. */
function DiaLlama({ d, hoyF }: { d: DiaDeLaSemana; hoyF: string }) {
  const esHoy = d.fecha === hoyF
  return (
    <GymLink
      href={esHoy ? '/gym' : `/gym?d=${d.fecha}`}
      aria-label={`${DIAS[d.dia].largo} ${corta(d.fecha)}: ${NOMBRE_ESTADO[d.estado]}`}
      className="flex flex-col items-center gap-1"
    >
      <span className={`text-[12px] font-semibold ${esHoy ? 'text-[var(--gym-rojo)]' : 'text-[var(--gym-tinta-3)]'}`}>{DIAS[d.dia].letra}</span>
      <span className="flex h-[46px] w-full items-end justify-center">
        {d.estado === 'descanso'
          ? <span className="mb-3 h-[3px] w-3 rounded-full bg-[var(--gym-borde-fuerte)]" />
          : <Llama tipo={d.estado} orden={d.orden} className="h-[44px] w-[38px]" />}
      </span>
      <span className={`text-[12px] ${esHoy ? 'font-bold text-[var(--gym-tinta)]' : 'text-[var(--gym-tinta-3)]'}`}>{aFecha(d.fecha).getDate()}</span>
    </GymLink>
  )
}
