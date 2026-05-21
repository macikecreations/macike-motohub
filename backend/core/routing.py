"""Road route distance and geometry via OSRM (OpenStreetMap)."""

import json
import urllib.parse
import urllib.request
from decimal import Decimal


def _osrm_driving_route(
    from_lat: float, from_lng: float, to_lat: float, to_lng: float
) -> dict | None:
    coords = f"{from_lng},{from_lat};{to_lng},{to_lat}"
    url = (
        "https://router.project-osrm.org/route/v1/driving/"
        + urllib.parse.quote(coords, safe=";,")
        + "?overview=full&geometries=geojson"
    )
    req = urllib.request.Request(
        url, headers={"User-Agent": "MacikeMotohub/1.0 (motohub local app)"}
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode())
    if data.get("code") != "Ok" or not data.get("routes"):
        return None
    return data["routes"][0]


def route_distance_km(
    from_lat: float, from_lng: float, to_lat: float, to_lng: float
) -> Decimal | None:
    """
    Driving distance in km between two points (follows roads, not straight line).
    """
    route = _osrm_driving_route(from_lat, from_lng, to_lat, to_lng)
    if route is None:
        return None
    meters = route["distance"]
    km = Decimal(str(meters)) / Decimal("1000")
    return km.quantize(Decimal("0.01"))


def route_geometry_latlng(
    from_lat: float, from_lng: float, to_lat: float, to_lng: float
) -> list[list[float]]:
    """
    Driving path as [lat, lng] points for map display.
    GeoJSON from OSRM uses [lng, lat]; we flip for Leaflet.
    """
    route = _osrm_driving_route(from_lat, from_lng, to_lat, to_lng)
    if route is None:
        return []
    geom = route.get("geometry") or {}
    coords = geom.get("coordinates") or []
    return [[pt[1], pt[0]] for pt in coords]


def route_driving(
    from_lat: float, from_lng: float, to_lat: float, to_lng: float
) -> tuple[Decimal | None, list[list[float]]]:
    """Driving distance (km) and road-following geometry for the map."""
    route = _osrm_driving_route(from_lat, from_lng, to_lat, to_lng)
    if route is None:
        return None, []
    meters = route["distance"]
    km = (Decimal(str(meters)) / Decimal("1000")).quantize(Decimal("0.01"))
    geom = route.get("geometry") or {}
    coords = geom.get("coordinates") or []
    path = [[pt[1], pt[0]] for pt in coords]
    return km, path
