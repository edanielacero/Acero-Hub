'use client'

import { useGymPath } from '../router'
import { SCREEN_PATHS, type ScreenPath } from './paths'
import { EntrenarScreen } from './entrenar'
import { ProgresoScreen } from './progreso'
import { RutinaScreen } from './rutina'
import { Estado } from '../components/ui'

/** El `Record` mantiene esto sincronizado con paths.ts: una URL sin pantalla no compila. */
const SCREENS: Record<ScreenPath, () => React.ReactNode> = {
  '/gym': EntrenarScreen,
  '/gym/progreso': ProgresoScreen,
  // Por ahora Ajustes es la rutina base; es el lugar para lo que venga después.
  '/gym/ajustes': RutinaScreen,
}

const esScreen = (p: string): p is ScreenPath => (SCREEN_PATHS as readonly string[]).includes(p)

export function Screens() {
  const path = useGymPath()
  const clean = path.replace(/\/$/, '') || '/gym'
  const Screen = esScreen(clean) ? SCREENS[clean] : EntrenarScreen
  return (
    <Estado>
      <Screen />
    </Estado>
  )
}
