/** Map Expo route path or segments to website path. */
export function webPathFromTabRoute(pathname: string): string {
  const p = pathname.toLowerCase()
  if (p.includes('log')) return '/log'
  if (p.includes('history')) return '/history'
  if (p.includes('bikes')) return '/bikes'
  if (p.includes('more')) return '/more'
  if (p.includes('settings')) return '/settings'
  if (p.includes('accounting')) return '/accounting'
  if (p.includes('support')) return '/support'
  if (p.includes('profile')) return '/profile'
  if (p.includes('admin')) return '/admin/'
  return '/'
}

export const TAB_WEB_PATHS = {
  home: '/',
  log: '/log',
  history: '/history',
  bikes: '/bikes',
  more: '/more',
} as const
