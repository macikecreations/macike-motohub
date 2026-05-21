import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { api } from '../api/client'
import type { MapPlace } from '../utils/maps'
import {
  mapsDirectionsUrl,
  normalizePlace,
  openStreetMapUrl,
} from '../utils/maps'

type PickTarget = 'from' | 'to'

function pinIcon(className: string, letter: string) {
  return L.divIcon({
    className,
    html: `<span>${letter}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  })
}

function placeHasCoords(p: MapPlace | null) {
  return p != null && (p.lat !== 0 || p.lng !== 0)
}

interface Props {
  from: MapPlace | null
  to: MapPlace | null
  onFromChange: (place: MapPlace | null) => void
  onToChange: (place: MapPlace | null) => void
  onRouteDistance?: (km: number | null, loading: boolean) => void
}

export function TripLocationPicker({
  from,
  to,
  onFromChange,
  onToChange,
  onRouteDistance,
}: Props) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<L.Map | null>(null)
  const fromMarker = useRef<L.Marker | null>(null)
  const toMarker = useRef<L.Marker | null>(null)
  const routeLine = useRef<L.Polyline | null>(null)

  const [pickTarget, setPickTarget] = useState<PickTarget>('from')
  const pickTargetRef = useRef<PickTarget>('from')
  pickTargetRef.current = pickTarget
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<MapPlace[]>([])
  const [searching, setSearching] = useState(false)
  const [geoError, setGeoError] = useState('')
  const [routeKm, setRouteKm] = useState<number | null>(null)
  const [routeGeometry, setRouteGeometry] = useState<L.LatLngTuple[]>([])
  const [routeLoading, setRouteLoading] = useState(false)

  const setPlace = useCallback(
    (target: PickTarget, place: MapPlace | null) => {
      if (target === 'from') onFromChange(place)
      else onToChange(place)
    },
    [onFromChange, onToChange],
  )

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return
    const map = L.map(mapRef.current, { zoomControl: true }).setView(
      [-1.286389, 36.817223],
      12,
    )
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    map.on('click', async (e: L.LeafletMouseEvent) => {
      const lat = e.latlng.lat
      const lng = e.latlng.lng
      try {
        const res = await api.geocodeReverse(lat, lng)
        const r = res.results[0]
        const place = r
          ? normalizePlace(r.label, r.lat, r.lng)
          : normalizePlace(`${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng)
        setPlace(pickTargetRef.current, place)
        if (pickTargetRef.current === 'from' && !to) setPickTarget('to')
      } catch {
        setPlace(
          pickTargetRef.current,
          normalizePlace(`${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng),
        )
      }
    })
    mapInstance.current = map
    return () => {
      map.remove()
      mapInstance.current = null
    }
  }, [setPlace, to])

  useEffect(() => {
    const map = mapInstance.current
    if (!map) return

    if (fromMarker.current) {
      map.removeLayer(fromMarker.current)
      fromMarker.current = null
    }
    if (toMarker.current) {
      map.removeLayer(toMarker.current)
      toMarker.current = null
    }
    if (routeLine.current) {
      map.removeLayer(routeLine.current)
      routeLine.current = null
    }

    const bounds: L.LatLngTuple[] = []
    if (from) {
      fromMarker.current = L.marker([from.lat, from.lng], {
        icon: pinIcon('map-pin map-pin-from', 'A'),
      }).addTo(map)
      fromMarker.current.bindPopup(from.label)
      bounds.push([from.lat, from.lng] as L.LatLngTuple)
    }
    if (to) {
      toMarker.current = L.marker([to.lat, to.lng], {
        icon: pinIcon('map-pin map-pin-to', 'B'),
      }).addTo(map)
      toMarker.current.bindPopup(to.label)
      bounds.push([to.lat, to.lng] as L.LatLngTuple)
    }
    if (from && to && routeGeometry.length >= 2) {
      routeLine.current = L.polyline(routeGeometry, {
        color: '#0e7490',
        weight: 5,
        opacity: 0.85,
      }).addTo(map)
      map.fitBounds(routeLine.current.getBounds(), { padding: [40, 40] })
    } else if (from && to) {
      routeLine.current = L.polyline(
        [
          [from.lat, from.lng] as L.LatLngTuple,
          [to.lat, to.lng] as L.LatLngTuple,
        ],
        { color: '#94a3b8', weight: 2, opacity: 0.5, dashArray: '6 6' },
      ).addTo(map)
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40] })
    } else if (bounds.length === 1) map.setView(bounds[0], 14)
    else if (bounds.length >= 2)
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40] })
  }, [from, to, routeGeometry])

  useEffect(() => {
    if (!onRouteDistance) return
    if (!placeHasCoords(from) || !placeHasCoords(to)) {
      setRouteKm(null)
      setRouteGeometry([])
      onRouteDistance(null, false)
      return
    }
    let cancelled = false
    setRouteLoading(true)
    setRouteGeometry([])
    onRouteDistance(null, true)
    api
      .routeDistance(from!.lat, from!.lng, to!.lat, to!.lng)
      .then((res) => {
        if (cancelled) return
        const km = Number(res.distance_km)
        const path = (res.geometry ?? []).map(
          (pt) => [pt[0], pt[1]] as L.LatLngTuple,
        )
        setRouteKm(km)
        setRouteGeometry(path)
        onRouteDistance(km, false)
      })
      .catch(() => {
        if (cancelled) return
        setRouteKm(null)
        setRouteGeometry([])
        setGeoError('Could not calculate driving distance for this route.')
        onRouteDistance(null, false)
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [from, to, onRouteDistance])

  async function runSearch(e: React.FormEvent) {
    e.preventDefault()
    if (searchQ.trim().length < 3) return
    setSearching(true)
    setGeoError('')
    try {
      const res = await api.geocodeSearch(searchQ.trim())
      setSearchResults(
        res.results.map((r) => normalizePlace(r.label, r.lat, r.lng)),
      )
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Search failed')
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }

  function selectSearchResult(place: MapPlace) {
    setPlace(pickTarget, place)
    setSearchResults([])
    setSearchQ(place.label)
    if (pickTarget === 'from' && !to) setPickTarget('to')
  }

  const gmaps = mapsDirectionsUrl(from, to)
  const osm = openStreetMapUrl(from, to)

  return (
    <fieldset className="fieldset map-picker">
      <legend>Route (map)</legend>
      <p className="muted field-hint">
        Pick <strong>From</strong> and <strong>To</strong>. Distance follows real
        roads (not a straight line) and fills your odometer below. The blue line on
        the map shows the driving path.
      </p>
      {routeLoading && <p className="muted">Calculating driving route…</p>}
      {routeKm != null && !routeLoading && (
        <p className="route-distance-badge">
          Driving distance: <strong>{routeKm.toFixed(2)} km</strong> (via road network)
        </p>
      )}

      <div className="map-target-bar">
        <button
          type="button"
          className={pickTarget === 'from' ? 'tab active' : 'tab'}
          onClick={() => setPickTarget('from')}
        >
          Set From (A)
        </button>
        <button
          type="button"
          className={pickTarget === 'to' ? 'tab active' : 'tab'}
          onClick={() => setPickTarget('to')}
        >
          Set To (B)
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            if (!navigator.geolocation) {
              setGeoError('Geolocation not supported')
              return
            }
            navigator.geolocation.getCurrentPosition(
              async (pos) => {
                const { latitude: lat, longitude: lng } = pos.coords
                try {
                  const res = await api.geocodeReverse(lat, lng)
                  const r = res.results[0]
                  const place = r
                    ? normalizePlace(r.label, r.lat, r.lng)
                    : normalizePlace('My location', lat, lng)
                  setPlace(pickTarget, place)
                } catch {
                  setPlace(pickTarget, normalizePlace('My location', lat, lng))
                }
              },
              () => setGeoError('Could not get your location'),
            )
          }}
        >
          My location
        </button>
      </div>

      <form onSubmit={runSearch} className="map-search-row">
        <input
          type="search"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="Search place in Kenya…"
        />
        <button type="submit" className="btn-ghost" disabled={searching}>
          {searching ? '…' : 'Search'}
        </button>
      </form>
      {geoError && <p className="form-error">{geoError}</p>}
      {searchResults.length > 0 && (
        <ul className="geocode-results">
          {searchResults.map((r) => (
            <li key={`${r.lat}-${r.lng}`}>
              <button type="button" onClick={() => selectSearchResult(r)}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div ref={mapRef} className="trip-map" aria-label="Pick route on map" />

      <div className="map-place-labels">
        <label>
          From
          <input
            value={from?.label ?? ''}
            onChange={(e) =>
              onFromChange(
                from
                  ? { ...from, label: e.target.value }
                  : e.target.value
                    ? { label: e.target.value, lat: 0, lng: 0 }
                    : null,
              )
            }
            placeholder="Start location"
          />
        </label>
        <label>
          To
          <input
            value={to?.label ?? ''}
            onChange={(e) =>
              onToChange(
                to
                  ? { ...to, label: e.target.value }
                  : e.target.value
                    ? { label: e.target.value, lat: 0, lng: 0 }
                    : null,
              )
            }
            placeholder="End location"
          />
        </label>
      </div>

      {(gmaps || osm) && (
        <p className="map-links">
          {gmaps && (
            <a href={gmaps} target="_blank" rel="noreferrer">
              Open in Google Maps
            </a>
          )}
          {osm && (
            <>
              {' · '}
              <a href={osm} target="_blank" rel="noreferrer">
                Open in OpenStreetMap
              </a>
            </>
          )}
        </p>
      )}
    </fieldset>
  )
}
