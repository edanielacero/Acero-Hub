import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { AccessGate } from '@/components/AccessGate'
import { GymRouterProvider } from './router'
import { GymProvider } from './components/data'
import { TabBar } from './components/tabbar'
import './theme.css'

/*
  Una sola familia, Archivo variable, con su eje de ancho: el texto va normal y
  las cifras grandes en itálica gruesa y ensanchada (`.gym-num` en theme.css).
  Sin peso fijo para que next/font baje la variable y el eje `wdth` funcione.
*/
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  style: ['normal', 'italic'],
  variable: '--font-gym',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Gym',
  description: 'Rutina semanal, registro de series y progreso',
  // Enlazado solo desde acá: `app/manifest.ts` lo inyectaría en todo el Hub.
  manifest: '/gym/manifest',
  appleWebApp: { capable: true, title: 'Gym', statusBarStyle: 'default' },
  icons: { apple: [{ url: '/gym/icon-180', sizes: '180x180', type: 'image/png' }] },
}

export const viewport: Viewport = {
  themeColor: '#1A3EC8',
  viewportFit: 'cover',
}

/*
  El gate vive en <AccessGate>. Este layout no toca la base a propósito: en
  cuanto lo hiciera, la ruta pasaría a dinámica y cada navegación costaría un
  viaje al servidor.
*/
export default function GymLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      id="gym-root"
      className={`${archivo.variable} min-h-[100dvh]`}
    >
      <AccessGate project="gym">
        <GymRouterProvider>
          <GymProvider>
            {/* Aire abajo para que la barra fija no tape lo último. */}
            <div className="pb-[calc(84px+env(safe-area-inset-bottom))]">{children}</div>
            <TabBar />
          </GymProvider>
        </GymRouterProvider>
      </AccessGate>
    </div>
  )
}
