/** Scripts injected into the Motohub website from the native shell. */
export function scriptSelectBike(bikeId: number) {
  return `(function(){
    try{
      localStorage.setItem('motohub_selected_bike',${JSON.stringify(String(bikeId))});
      window.dispatchEvent(new Event('motohub-bike-change'));
    }catch(e){}
  })();true;`
}

export function scriptNavigate(path: string, baseUrl: string) {
  const base = baseUrl.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  const url = `${base}${p}${p.includes('?') ? '&' : '?'}app=1`
  return `window.location.replace(${JSON.stringify(url)});true;`
}
