/** Map Expo tab route to website path (React Router). */
export function webPathFromTabRoute(pathname: string): string {
  if (pathname.endsWith('/log')) return '/log'
  if (pathname.endsWith('/history')) return '/history'
  if (pathname.endsWith('/bikes')) return '/bikes'
  if (pathname.endsWith('/admin')) return '/admin/'
  return '/'
}
