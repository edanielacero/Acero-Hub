'use client'

import { useGymPath } from '../router'
import { SCREEN_PATHS, type ScreenPath } from './paths'
import { EntrenarScreen } from './entrenar'
import { ProgresoScreen } from './progreso'
import { AjustesScreen } from './ajustes'
import { RutinaScreen } from './rutina'
import { FeriadosScreen } from './feriados'
import { Estado } from '../components/ui'

/** El `Record` mantiene esto sincronizado con paths.ts: una URL sin pantalla no compila. */
const SCREENS: Record<ScreenPath, () => React.ReactNode> = {
  '/gym': EntrenarScreen,
  '/gym/progreso': ProgresoScreen,
  '/gym/ajustes': AjustesScreen,
  '/gym/ajustes/rutina': RutinaScreen,
  '/gym/ajustes/feriados': FeriadosScreen,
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
