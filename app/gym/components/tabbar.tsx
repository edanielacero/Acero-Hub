'use client'

import type { ReactNode } from 'react'
import { GymLink, useGymPath } from '../router'

const TABS: { href: string; nombre: string; icono: ReactNode }[] = [
  {
    href: '/gym',
    nombre: 'Entrenar',
    // Barra con discos.
    icono: <><path d="M3 12h18" /><rect x="5.5" y="7" width="3" height="10" rx="1" /><rect x="15.5" y="7" width="3" height="10" rx="1" /></>,
  },
  {
    href: '/gym/progreso',
    nombre: 'Progreso',
    // Tendencia que sube.
    icono: <path d="M4 17l5-5 4 3 7-8M15 7h5v5" />,
  },
  {
    href: '/gym/ajustes',
    nombre: 'Ajustes',
    // Dos controles deslizantes.
    icono: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></>,
  },
]

/** Barra de abajo: ícono y palabra. La activa va en azul. */
export function TabBar() {
  const path = useGymPath().replace(/\/$/, '') || '/gym'

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--gym-borde)] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      aria-label="Secciones"
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map(t => {
          // Ajustes sigue marcada dentro de sus pantallas (/gym/ajustes/rutina).
          const activa = path === t.href || (t.href !== '/gym' && path.startsWith(`${t.href}/`))
          return (
            <GymLink
              key={t.href}
              href={t.href}
              aria-current={activa ? 'page' : undefined}
              className={`flex h-[62px] flex-col items-center justify-center gap-1 ${activa ? 'text-[var(--gym-azul)]' : 'text-[var(--gym-tinta-3)]'}`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth={activa ? 2.3 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {t.icono}
              </svg>
              <span className={`text-[12px] ${activa ? 'font-bold' : 'font-medium'}`}>{t.nombre}</span>
            </GymLink>
          )
        })}
      </div>
    </nav>
  )
}
