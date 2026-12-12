'use client'

import { createMiniAppRouter } from '@/components/mini-app-router'

/** El router interno de Gym. La mecánica es la misma de todas las mini-apps. */
const router = createMiniAppRouter('/gym')

export const GymRouterProvider = router.Provider
export const GymLink = router.Link
export const useGymPath = router.usePath
export const useGymRouter = router.useNav
