'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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

/**
 * Barra de abajo flotante, de vidrio, con una pastilla que se desliza a la
 * pestaña activa. Mismo diseño que la de Finanzas (documentos/design/
 * liquid-glass-menu.md), con los colores de Gym.
 */
export function TabBar() {
  const path = useGymPath().replace(/\/$/, '') || '/gym'
  // Ajustes sigue marcada dentro de sus pantallas (/gym/ajustes/rutina).
  const activa = TABS.find(t => path === t.href || (t.href !== '/gym' && path.startsWith(`${t.href}/`)))?.href ?? null

  const navRef = useRef<HTMLElement | null>(null)
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pill, setPill] = useState({ x: 0, w: 0, visible: false })

  // Se mide antes del pintado (si no, la pastilla salta desde x=0 al cargar).
  // getBoundingClientRect + clientLeft: no depende de bordes ni paddings fijos.
  useLayoutEffect(() => {
    const medir = () => {
      const nav = navRef.current
      const el = activa ? tabRefs.current[activa] : null
      if (!nav || !el) { setPill(p => (p.visible ? { ...p, visible: false } : p)); return }
      const n = nav.getBoundingClientRect(), t = el.getBoundingClientRect()
      setPill({ x: t.left - n.left - nav.clientLeft, w: t.width, visible: true })
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [activa])

  return (
    <nav ref={navRef} className="gym-tabbar" aria-label="Secciones">
      <span
        className="gym-tab-pill"
        aria-hidden
        style={{ transform: `translateX(${pill.x}px)`, width: pill.w, opacity: pill.visible ? 1 : 0 }}
      />
      {TABS.map(t => {
        const esta = t.href === activa
        return (
          <GymLink
            key={t.href}
            href={t.href}
            ref={el => { tabRefs.current[t.href] = el }}
            aria-current={esta ? 'page' : undefined}
            className={`gym-tabbar-tab ${esta ? 'gym-tabbar-tab-activa' : ''}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth={esta ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {t.icono}
            </svg>
            <span className="gym-tabbar-label">{t.nombre}</span>
          </GymLink>
        )
      })}
    </nav>
  )
}
