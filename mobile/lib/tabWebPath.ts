/** Map Expo route segment to website path. */
export function webPathFromTabRoute(pathname: string): string {
  if (pathname.includes('/log')) return '/log'
  if (pathname.includes('/history')) return '/history'
  if (pathname.includes('/bikes')) return '/bikes'
  if (pathname.includes('/more')) return '/more'
  if (pathname.includes('/admin')) return '/admin/'
  return '/'
}

export const TAB_WEB_PATHS = {
  home: '/',
  log: '/log',
  history: '/history',
  bikes: '/bikes',
  more: '/more',
} as const
