'use client'

import { useMemo, useState } from 'react'
import { DIAS, aFecha, corta, diaSemana, hoy } from '@/lib/gym/fechas'
import { feriadosNacionales } from '@/lib/gym/feriados'
import { useGym } from '../components/data'
import { IcoBasura, IcoMas } from '../components/iconos'
import { Aviso, Cuerpo, Flecha, Hero, Hoja, Pagina } from '../components/ui'
import { GymLink } from '../router'

interface Fila {
  fecha: string
  nombre: string
  /** Calculado (nacional) o agregado por el usuario. */
  propio: boolean
  activo: boolean
}

/**
 * Los feriados de Bolivia del año. Los que están activos cuentan como día de
 * descanso: no piden entreno y no cortan la racha (si se entrena igual, suma).
 *
 * Los nacionales se calculan solos. Como el gobierno a veces traslada alguno
 * por decreto, y los departamentales dependen de dónde vive cada uno, se puede
 * apagar cualquiera y agregar los propios.
 */
export function FeriadosScreen() {
  const { ajustesFeriados, guardarFeriado, borrarAjusteFeriado } = useGym()
  const hoyF = hoy()
  const [anio, setAnio] = useState(aFecha(hoyF).getFullYear())
  const [nuevo, setNuevo] = useState<{ fecha: string; nombre: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ocupada, setOcupada] = useState<string | null>(null)

  const filas = useMemo<Fila[]>(() => {
    const delAnio = ajustesFeriados.filter(a => a.fecha.startsWith(`${anio}-`))
    const nacionales = feriadosNacionales(anio)
    const fechasNac = new Set(nacionales.map(f => f.fecha))
    return [
      ...nacionales.map(f => ({
        fecha: f.fecha,
        nombre: f.nombre,
        propio: false,
        activo: delAnio.find(a => a.fecha === f.fecha)?.activo ?? true,
      })),
      ...delAnio.filter(a => a.activo && !fechasNac.has(a.fecha)).map(a => ({ fecha: a.fecha, nombre: a.nombre, propio: true, activo: true })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha))
  }, [anio, ajustesFeriados])

  const alternar = async (f: Fila) => {
    setOcupada(f.fecha)
    setError(null)
    // Apagar uno nacional guarda la excepción; volver a prenderlo la borra.
    const r = f.activo
      ? await guardarFeriado({ fecha: f.fecha, nombre: f.nombre, activo: false })
      : await borrarAjusteFeriado(f.fecha)
    setOcupada(null)
    if (!r.ok) setError(r.error)
  }

  const quitarPropio = async (f: Fila) => {
    setOcupada(f.fecha)
    const r = await borrarAjusteFeriado(f.fecha)
    setOcupada(null)
    if (!r.ok) setError(r.error)
  }

  const agregar = async () => {
    if (!nuevo) return
    if (!nuevo.fecha || !nuevo.nombre.trim()) { setError('Elige la fecha y ponle un nombre'); return }
    const r = await guardarFeriado({ fecha: nuevo.fecha, nombre: nuevo.nombre.trim(), activo: true })
    if (!r.ok) { setError(r.error); return }
    setError(null)
    setNuevo(null)
    setAnio(aFecha(nuevo.fecha).getFullYear())
  }

  return (
    <Pagina>
      <Hero>
        <GymLink href="/gym/ajustes" className="-ml-1 inline-flex items-center gap-1.5 py-1 text-[14px] font-medium text-white/80 active:text-white">
          <Flecha dir="izq" className="h-4 w-4" /> Ajustes
        </GymLink>
        <h1 className="gym-titulo mt-2 text-[40px]">Feriados</h1>
        <p className="mt-1.5 max-w-[310px] text-[14px] text-white/75">
          Los feriados de Bolivia cuentan como descanso: no piden entreno y no cortan tu racha. Si entrenas igual, suma.
        </p>
      </Hero>

      <Cuerpo>
        <section className="gym-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--gym-gris)] px-2 py-1.5">
            <button aria-label="Año anterior" className="grid h-10 w-10 place-items-center rounded-xl text-[var(--gym-tinta-2)] active:bg-[var(--gym-gris)]" onClick={() => setAnio(a => a - 1)}>
              <Flecha dir="izq" />
            </button>
            <span className="gym-titulo text-[18px]">{anio}</span>
            <button aria-label="Año siguiente" className="grid h-10 w-10 place-items-center rounded-xl text-[var(--gym-tinta-2)] active:bg-[var(--gym-gris)]" onClick={() => setAnio(a => a + 1)}>
              <Flecha />
            </button>
          </div>

          <ul>
            {filas.map(f => {
              const pasado = f.fecha < hoyF
              return (
                <li key={f.fecha} className={`flex items-center gap-3 border-b border-[var(--gym-gris)] px-4 py-3 last:border-b-0 ${pasado ? 'opacity-55' : ''}`}>
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-[12px] font-semibold uppercase text-[var(--gym-tinta-3)]">{DIAS[diaSemana(f.fecha)].corto}</span>
                    <span className="block text-[15px] font-bold">{corta(f.fecha)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[15px] font-semibold ${f.activo ? '' : 'text-[var(--gym-tinta-3)] line-through'}`}>{f.nombre}</span>
                    <span className="block text-[12px] text-[var(--gym-tinta-3)]">
                      {f.propio ? 'Agregado por ti' : f.activo ? 'Descanso' : 'Día normal de entreno'}
                    </span>
                  </span>
                  {f.propio ? (
                    <button
                      aria-label={`Quitar ${f.nombre}`}
                      disabled={ocupada === f.fecha}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--gym-rojo)] active:bg-[var(--gym-gris)]"
                      onClick={() => void quitarPropio(f)}
                    >
                      <IcoBasura size={18} />
                    </button>
                  ) : (
                    <button
                      role="switch"
                      aria-checked={f.activo}
                      aria-label={`${f.nombre}: ${f.activo ? 'cuenta como descanso' : 'no cuenta como descanso'}`}
                      disabled={ocupada === f.fecha}
                      className="gym-interruptor"
                      onClick={() => void alternar(f)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        <Aviso texto={error} />

        <button className="gym-btn gym-btn-suave w-full" onClick={() => { setError(null); setNuevo({ fecha: `${anio}-01-01` < hoyF && anio === aFecha(hoyF).getFullYear() ? hoyF : `${anio}-01-01`, nombre: '' }) }}>
          <IcoMas size={18} /> Agregar un feriado
        </button>
        <p className="px-1 pb-4 text-[13px] text-[var(--gym-tinta-3)]">
          Para feriados departamentales o los que el gobierno decreta cada año. Un feriado en domingo ya se pasa solo al lunes.
        </p>
      </Cuerpo>

      <Hoja abierta={nuevo !== null} onCerrar={() => setNuevo(null)} titulo="Agregar un feriado">
        <label className="block text-[13px] font-semibold text-[var(--gym-tinta-2)]" htmlFor="feriado-fecha">Fecha</label>
        <input
          id="feriado-fecha"
          type="date"
          className="gym-campo gym-campo-texto mt-1.5"
          value={nuevo?.fecha ?? ''}
          onChange={e => setNuevo(n => (n ? { ...n, fecha: e.target.value } : n))}
        />
        <label className="mt-4 block text-[13px] font-semibold text-[var(--gym-tinta-2)]" htmlFor="feriado-nombre">Nombre</label>
        <input
          id="feriado-nombre"
          className="gym-campo gym-campo-texto mt-1.5"
          maxLength={60}
          placeholder="Ej.: Aniversario de Santa Cruz"
          value={nuevo?.nombre ?? ''}
          onChange={e => setNuevo(n => (n ? { ...n, nombre: e.target.value } : n))}
        />
        <Aviso texto={error} />
        <button className="gym-btn gym-btn-azul mt-5 w-full" onClick={() => void agregar()}>Agregar</button>
      </Hoja>
    </Pagina>
  )
}
