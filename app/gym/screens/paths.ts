/**
 * Las URLs que atiende la mini-app.
 *
 * Módulo plano —sin `'use client'`— porque lo consume `generateStaticParams`,
 * que corre en el build del servidor.
 */
export const SCREEN_PATHS = [
  '/gym',            // Entrenar: lo primero que se abre
  '/gym/progreso',
  '/gym/ajustes',        // menú de ajustes
  '/gym/ajustes/rutina', // la rutina base de la semana
  '/gym/ajustes/feriados', // feriados de Bolivia: descanso que no corta la racha
] as const

export type ScreenPath = (typeof SCREEN_PATHS)[number]
