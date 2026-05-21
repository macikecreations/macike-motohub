import json
import urllib.parse
import urllib.request
from datetime import datetime
from decimal import Decimal

from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Bike, DailyDistance, Expense, IncomeEntry, Trip, UsageType
from .serializers import (
    BikeSerializer,
    DailyDistanceSerializer,
    ExpenseSerializer,
    IncomeEntrySerializer,
    RegisterSerializer,
    TripSerializer,
    UserSerializer,
)
from .models import DeliveryRateCategory
from .rate_card import fare_for_trip, weekly_business_order_count
from .routing import route_driving
from .services import build_dashboard


class IsOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return getattr(obj, "owner_id", None) == request.user.id


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        return Response(UserSerializer(user).data, status=201)


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class BikeViewSet(viewsets.ModelViewSet):
    serializer_class = BikeSerializer

    def get_queryset(self):
        return Bike.objects.filter(owner=self.request.user)


class TripViewSet(viewsets.ModelViewSet):
    serializer_class = TripSerializer

    def get_queryset(self):
        qs = Trip.objects.filter(bike__owner=self.request.user).select_related("bike")
        bike_id = self.request.query_params.get("bike")
        if bike_id:
            qs = qs.filter(bike_id=bike_id)
        return qs


class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer

    def get_queryset(self):
        qs = Expense.objects.filter(bike__owner=self.request.user).select_related("bike")
        bike_id = self.request.query_params.get("bike")
        if bike_id:
            qs = qs.filter(bike_id=bike_id)
        return qs


class IncomeEntryViewSet(viewsets.ModelViewSet):
    serializer_class = IncomeEntrySerializer

    def get_queryset(self):
        qs = IncomeEntry.objects.filter(bike__owner=self.request.user).select_related(
            "bike"
        )
        bike_id = self.request.query_params.get("bike")
        if bike_id:
            qs = qs.filter(bike_id=bike_id)
        return qs


class DailyDistanceViewSet(viewsets.ModelViewSet):
    serializer_class = DailyDistanceSerializer

    def get_queryset(self):
        qs = DailyDistance.objects.filter(bike__owner=self.request.user).select_related(
            "bike"
        )
        bike_id = self.request.query_params.get("bike")
        if bike_id:
            qs = qs.filter(bike_id=bike_id)
        return qs


class DashboardView(APIView):
    def get(self, request):
        bike_id = request.query_params.get("bike")
        if not bike_id:
            return Response({"detail": "Query param 'bike' is required."}, status=400)
        try:
            bike = Bike.objects.get(pk=bike_id, owner=request.user)
        except Bike.DoesNotExist:
            return Response({"detail": "Bike not found."}, status=404)

        bike.refresh_from_db()

        now = datetime.now()
        year = int(request.query_params.get("year", now.year))
        month = int(request.query_params.get("month", now.month))
        if not (1 <= month <= 12):
            return Response({"detail": "Invalid month."}, status=400)

        data = build_dashboard(bike, year, month)
        return Response(data)


class ActivityView(APIView):
    """Recent trips, expenses, and income in one feed."""

    def get(self, request):
        bike_id = request.query_params.get("bike")
        if not bike_id:
            return Response({"detail": "Query param 'bike' is required."}, status=400)
        try:
            bike = Bike.objects.get(pk=bike_id, owner=request.user)
        except Bike.DoesNotExist:
            return Response({"detail": "Bike not found."}, status=404)

        limit = min(int(request.query_params.get("limit", 20)), 50)
        items = []

        for d in DailyDistance.objects.filter(bike=bike).order_by("-log_date")[:limit]:
            items.append(
                {
                    "type": "daily_km",
                    "id": d.id,
                    "at": timezone.make_aware(
                        datetime.combine(d.log_date, datetime.min.time())
                    ),
                    "summary": f"{d.distance_km} km (daily)",
                    "detail": d.notes or d.get_usage_type_display(),
                    "amount": None,
                }
            )
        for t in Trip.objects.filter(bike=bike).order_by("-started_at")[:limit]:
            route = ""
            if t.location_from and t.location_to:
                route = f"{t.location_from} → {t.location_to}"
            elif t.location_from:
                route = f"From {t.location_from}"
            elif t.location_to:
                route = f"To {t.location_to}"
            platform = ""
            if t.usage_type == UsageType.BUSINESS and t.delivery_platform:
                platform = f" · {t.get_delivery_platform_display()}"
            detail = (route or t.notes or t.get_usage_type_display()) + platform
            net = t.trip_income_net
            items.append(
                {
                    "type": "trip",
                    "id": t.id,
                    "at": t.started_at,
                    "summary": f"{t.distance_km} km",
                    "detail": detail,
                    "amount": str(net) if net is not None else None,
                    "currency": "KES" if net is not None else None,
                }
            )
        for e in Expense.objects.filter(bike=bike).order_by("-spent_at")[:limit]:
            items.append(
                {
                    "type": "expense",
                    "id": e.id,
                    "at": e.spent_at,
                    "summary": e.get_category_display(),
                    "detail": e.description,
                    "amount": str(e.amount),
                    "currency": e.currency,
                }
            )
        for i in IncomeEntry.objects.filter(bike=bike).order_by("-earned_at")[:limit]:
            items.append(
                {
                    "type": "income",
                    "id": i.id,
                    "at": i.earned_at,
                    "summary": "Income",
                    "detail": i.source_note,
                    "amount": str(i.net_income),
                    "currency": "KES",
                }
            )

        items.sort(key=lambda x: x["at"], reverse=True)
        return Response({"results": items[:limit]})


class RouteDistanceView(APIView):
    """Driving distance (km) and road geometry between two map points."""

    def get(self, request):
        try:
            from_lat = float(request.query_params["from_lat"])
            from_lng = float(request.query_params["from_lng"])
            to_lat = float(request.query_params["to_lat"])
            to_lng = float(request.query_params["to_lng"])
        except (KeyError, TypeError, ValueError):
            return Response(
                {
                    "detail": "Required: from_lat, from_lng, to_lat, to_lng as numbers."
                },
                status=400,
            )
        try:
            km, geometry = route_driving(from_lat, from_lng, to_lat, to_lng)
        except Exception:
            return Response({"detail": "Route service unavailable."}, status=503)
        if km is None:
            return Response({"detail": "Could not calculate route."}, status=404)
        return Response({"distance_km": str(km), "geometry": geometry})


class DeliveryRateView(APIView):
    """Preview Savitok rate card pay for a business delivery."""

    def get(self, request):
        bike_id = request.query_params.get("bike")
        if not bike_id:
            return Response({"detail": "Query param 'bike' is required."}, status=400)
        try:
            bike = Bike.objects.get(pk=bike_id, owner=request.user)
        except Bike.DoesNotExist:
            return Response({"detail": "Bike not found."}, status=404)

        try:
            distance_km = Decimal(request.query_params["distance_km"])
        except (KeyError, TypeError):
            return Response({"detail": "distance_km is required."}, status=400)

        category = request.query_params.get(
            "category", DeliveryRateCategory.STANDARD
        )
        back_to_base = request.query_params.get("back_to_base", "").lower() in (
            "1",
            "true",
            "yes",
        )
        at_raw = request.query_params.get("at")
        if at_raw:
            started_at = datetime.fromisoformat(at_raw.replace("Z", "+00:00"))
            if timezone.is_naive(started_at):
                started_at = timezone.make_aware(started_at)
        else:
            started_at = timezone.now()

        info = fare_for_trip(
            owner=request.user,
            bike=bike,
            distance_km=distance_km,
            usage_type="BUSINESS",
            started_at=started_at,
            delivery_category=category,
            back_to_base=back_to_base,
        )
        if not info:
            return Response({"detail": "Not a business trip."}, status=400)

        return Response(
            {
                "fare_kes": str(info["fare_kes"]),
                "billing_distance_km": str(info["billing_distance_km"]),
                "trip_distance_km": str(info["trip_distance_km"]),
                "back_to_base": info["back_to_base"],
                "category": info["category"],
                "high_volume": info["high_volume"],
                "tier_label": info["tier_label"],
                "breakdown": info["breakdown"],
                "weekly_orders_before": info["weekly_orders_before"],
                "weekly_orders_including_this": info["weekly_orders_including_this"],
            }
        )


class GeocodeView(APIView):
    """Search or reverse-geocode places via OpenStreetMap Nominatim."""

    def get(self, request):
        lat = request.query_params.get("lat")
        lng = request.query_params.get("lng")
        headers = {"User-Agent": "MacikeMotohub/1.0 (motohub local app)"}

        if lat is not None and lng is not None:
            url = (
                "https://nominatim.openstreetmap.org/reverse?"
                + urllib.parse.urlencode(
                    {"format": "json", "lat": lat, "lon": lng, "zoom": 16}
                )
            )
            try:
                req = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(req, timeout=10) as resp:
                    data = json.loads(resp.read().decode())
                label = data.get("display_name", f"{lat}, {lng}")
                return Response(
                    {
                        "results": [
                            {
                                "label": label,
                                "lat": str(data.get("lat", lat)),
                                "lng": str(data.get("lon", lng)),
                            }
                        ]
                    }
                )
            except Exception:
                return Response(
                    {
                        "results": [
                            {"label": f"{lat}, {lng}", "lat": lat, "lng": lng}
                        ]
                    }
                )

        q = request.query_params.get("q", "").strip()
        if len(q) < 3:
            return Response({"results": []})
        url = (
            "https://nominatim.openstreetmap.org/search?"
            + urllib.parse.urlencode(
                {"format": "json", "limit": 6, "q": q, "countrycodes": "ke"}
            )
        )
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw = json.loads(resp.read().decode())
        except Exception:
            return Response({"detail": "Geocoding unavailable."}, status=503)

        results = [
            {
                "label": r.get("display_name", ""),
                "lat": r.get("lat"),
                "lng": r.get("lon"),
            }
            for r in raw
            if r.get("lat") and r.get("lon")
        ]
        return Response({"results": results})
