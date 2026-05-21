"""
Savitok International Ltd delivery rate card (KES) — motorbike only.

Distance bands (delivery leg only; return to base is not paid):
  0–3 km: pay up to 3.99 km (km < 4)
  4–6 km: pay up to 6.99 km (4 <= km < 7)
  7 km: exactly up to 7.00 km
  7+ km: base + KES 10 per km above 7

Weekly volume: 50+ business orders Mon–Sun → higher tier.
"""

from datetime import datetime, timedelta
from decimal import Decimal

from django.utils import timezone

from .models import Bike, DeliveryPlatform, DeliveryRateCategory, Trip, UsageType

OVERNIGHT_END_HOUR = 10  # 00:00–09:59 local → Overnight category

EXTRA_KM_ABOVE_7_RATE = Decimal("10")

# (high_volume_50plus, low_volume_under_50) — motorbike
RATES = {
    DeliveryRateCategory.OVERNIGHT: (Decimal("170"), Decimal("160")),
    DeliveryRateCategory.RECOVERY: (Decimal("150"), Decimal("140")),
    DeliveryRateCategory.ECONOMY: (Decimal("100"), Decimal("90")),
    DeliveryRateCategory.SWYFT_7KM: (Decimal("160"), Decimal("150")),
}

BAND_0_3 = (Decimal("110"), Decimal("100"))
BAND_4_6 = (Decimal("130"), Decimal("120"))
BAND_7 = (Decimal("150"), Decimal("145"))
BAND_7PLUS_BASE = (Decimal("160"), Decimal("150"))


def week_bounds_monday(d: datetime) -> tuple[datetime, datetime]:
    """Business week Mon 00:00:00 – Sun 23:59:59 (local timezone)."""
    aware = d if timezone.is_aware(d) else timezone.make_aware(d)
    local = timezone.localtime(aware)
    monday = local.date() - timedelta(days=local.weekday())
    start = timezone.make_aware(datetime.combine(monday, datetime.min.time()))
    sunday = monday + timedelta(days=6)
    end = timezone.make_aware(
        datetime.combine(sunday, datetime.max.time().replace(microsecond=0))
    )
    return start, end


def is_overnight_window(started_at: datetime) -> bool:
    local = timezone.localtime(
        started_at if timezone.is_aware(started_at) else timezone.make_aware(started_at)
    )
    return local.hour < OVERNIGHT_END_HOUR


def savitok_category_for_trip(
    started_at: datetime, requested: str | None
) -> str:
    """Overnight applies automatically 00:00–09:59 unless a special category is set."""
    if requested in (
        DeliveryRateCategory.RECOVERY,
        DeliveryRateCategory.ECONOMY,
        DeliveryRateCategory.SWYFT_7KM,
    ):
        return requested
    if is_overnight_window(started_at):
        return DeliveryRateCategory.OVERNIGHT
    return requested or DeliveryRateCategory.STANDARD


def weekly_business_order_count(
    owner, at: datetime, *, exclude_trip_id: int | None = None
) -> int:
    start, end = week_bounds_monday(at)
    qs = Trip.objects.filter(
        bike__owner=owner,
        usage_type=UsageType.BUSINESS,
        delivery_platform=DeliveryPlatform.SAVITOK,
        fare_amount__gt=0,
        started_at__gte=start,
        started_at__lte=min(at, end),
    )
    if exclude_trip_id:
        qs = qs.exclude(pk=exclude_trip_id)
    return qs.count()


def high_volume_tier(owner, at: datetime, *, exclude_trip_id: int | None = None) -> bool:
    count = weekly_business_order_count(owner, at, exclude_trip_id=exclude_trip_id)
    return (count + 1) >= 50


def billing_distance_km(trip_distance: Decimal, back_to_base: bool = False) -> Decimal:
    """Pay is on delivery distance only; return to base is not paid extra."""
    return trip_distance


def _pick_rate(pair: tuple[Decimal, Decimal], high_volume: bool) -> Decimal:
    return pair[0] if high_volume else pair[1]


def standard_distance_fare(km: Decimal, high_volume: bool) -> tuple[Decimal, str]:
    if km < Decimal("4"):
        return _pick_rate(BAND_0_3, high_volume), "0–3 km"
    if km < Decimal("7"):
        return _pick_rate(BAND_4_6, high_volume), "4–6 km"
    if km <= Decimal("7"):
        return _pick_rate(BAND_7, high_volume), "7 km"
    base = _pick_rate(BAND_7PLUS_BASE, high_volume)
    extra_km = km - Decimal("7")
    extra = (extra_km * EXTRA_KM_ABOVE_7_RATE).quantize(Decimal("1"))
    detail = f"7+ km + {extra_km.quantize(Decimal('0.01'))} km × KES 10"
    return base + extra, detail


def calculate_savitok_fare(
    *,
    distance_km: Decimal,
    category: str,
    high_volume: bool,
    back_to_base: bool = False,
) -> dict:
    bill_km = billing_distance_km(distance_km, back_to_base)
    tier = "50+ orders/week" if high_volume else "under 50 orders/week"

    if category == DeliveryRateCategory.STANDARD:
        amount, band_detail = standard_distance_fare(bill_km, high_volume)
        breakdown = f"Standard {band_detail} ({tier}, {bill_km} km delivery)"
        if back_to_base:
            breakdown += " · returned to base (not paid)"
    else:
        rates = RATES.get(category)
        if not rates:
            category = DeliveryRateCategory.STANDARD
            return calculate_savitok_fare(
                distance_km=distance_km,
                category=category,
                high_volume=high_volume,
                back_to_base=back_to_base,
            )
        amount = _pick_rate(rates, high_volume)
        cat_label = DeliveryRateCategory(category).label
        breakdown = f"{cat_label} flat ({tier})"
        if back_to_base:
            breakdown += " · returned to base (not paid)"

    return {
        "fare_kes": amount.quantize(Decimal("0.01")),
        "billing_distance_km": bill_km,
        "trip_distance_km": distance_km,
        "back_to_base": back_to_base,
        "category": category,
        "high_volume": high_volume,
        "tier_label": tier,
        "breakdown": breakdown,
    }


def fare_for_trip(
    *,
    owner,
    bike: Bike,
    distance_km: Decimal,
    usage_type: str,
    started_at: datetime,
    delivery_category: str | None,
    back_to_base: bool,
    delivery_platform: str = DeliveryPlatform.SAVITOK,
    exclude_trip_id: int | None = None,
) -> dict | None:
    if usage_type != UsageType.BUSINESS:
        return None
    if delivery_platform == DeliveryPlatform.BOLT:
        return None
    category = savitok_category_for_trip(started_at, delivery_category)
    hv = high_volume_tier(owner, started_at, exclude_trip_id=exclude_trip_id)
    result = calculate_savitok_fare(
        distance_km=distance_km,
        category=category,
        high_volume=hv,
        back_to_base=back_to_base,
    )
    result["weekly_orders_before"] = weekly_business_order_count(
        owner, started_at, exclude_trip_id=exclude_trip_id
    )
    result["weekly_orders_including_this"] = result["weekly_orders_before"] + 1
    return result
