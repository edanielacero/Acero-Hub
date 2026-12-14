'use client'

import { corta, hoy } from '@/lib/gym/fechas'
import { useGym } from '../components/data'
import { IcoBandera, IcoCalendario, IcoChevron } from '../components/iconos'
import { Cuerpo, Hero, Pagina } from '../components/ui'
import { GymLink } from '../router'

/**
 * Ajustes: un menú de entrada, para no caer de golpe en el editor de la
 * rutina: la semana base y los feriados.
 */
export function AjustesScreen() {
  const { rutina, dias, feriados } = useGym()
  const hoyF = hoy()
  const proximo = [...feriados.entries()].filter(([f]) => f >= hoyF).sort(([a], [b]) => a.localeCompare(b))[0]
  const entrena = new Set(rutina.map(r => r.dia)).size
  const descansa = dias.filter(d => d.descanso).length

  const resumen = rutina.length === 0
    ? 'Todavía no armaste tu semana.'
    : `${entrena} ${entrena === 1 ? 'día' : 'días'} de entreno${descansa ? ` · ${descansa} de descanso` : ''}`

  return (
    <Pagina>
      <Hero>
        <h1 className="gym-titulo text-[40px]">Ajustes</h1>
      </Hero>

      <Cuerpo>
        <nav className="gym-card overflow-hidden" aria-label="Ajustes">
          <GymLink href="/gym/ajustes/rutina" className="flex items-center gap-3.5 px-4 py-4 active:bg-[var(--gym-gris)]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--gym-azul-tinte)] text-[var(--gym-azul)]">
              <IcoCalendario size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold">Configurar rutina base</span>
              <span className="mt-0.5 block text-[13px] text-[var(--gym-tinta-3)]">{resumen}</span>
            </span>
            <IcoChevron size={18} className="-rotate-90 text-[var(--gym-tinta-3)]" />
          </GymLink>
          <GymLink href="/gym/ajustes/feriados" className="flex items-center gap-3.5 border-t border-[var(--gym-gris)] px-4 py-4 active:bg-[var(--gym-gris)]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--gym-azul-tinte)] text-[var(--gym-azul)]">
              <IcoBandera size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold">Feriados de Bolivia</span>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--gym-tinta-3)]">
                {proximo ? `Próximo: ${proximo[1]} · ${corta(proximo[0])}` : 'Cuentan como descanso y no cortan la racha.'}
              </span>
            </span>
            <IcoChevron size={18} className="-rotate-90 text-[var(--gym-tinta-3)]" />
          </GymLink>
        </nav>
      </Cuerpo>
    </Pagina>
  )
}
