"""Keep bike odometer, fuel, and service fields in sync."""

from decimal import Decimal

from django.utils import timezone

from .models import Bike, DailyDistance, Expense, ExpenseCategory, Trip


def suggested_odometer_start(bike: Bike) -> Decimal:
    """
    Odometer reading for the start of the next trip.

    End-of-shift daily km (odometer_end) is the usual source after you log at night;
    same-day trips can advance it until the next daily log.
    """
    candidates = [bike.odometer_current]

    last_trip = (
        bike.trips.filter(odo_end__isnull=False).order_by("-ended_at", "-id").first()
    )
    if last_trip is not None:
        candidates.append(last_trip.odo_end)

    last_daily = (
        bike.daily_distances.filter(odometer_end__isnull=False)
        .order_by("-log_date", "-id")
        .first()
    )
    if last_daily is not None:
        candidates.append(last_daily.odometer_end)

    return max(candidates)


def sync_odometer_from_trip(trip: Trip) -> None:
    bike = trip.bike
    if trip.odo_end > bike.odometer_current:
        bike.odometer_current = trip.odo_end
        bike.save(update_fields=["odometer_current", "updated_at"])


def deduct_fuel_from_trip(trip: Trip) -> None:
    """Reduce estimated tank level by distance ÷ normal km/L (paid + unpaid km)."""
    bike = trip.bike
    if not bike.fuel_kmpl_normal or bike.fuel_level_liters is None:
        return
    if trip.distance_km <= 0:
        return
    liters_used = (trip.distance_km / Decimal(bike.fuel_kmpl_normal)).quantize(
        Decimal("0.01")
    )
    bike.fuel_level_liters = max(Decimal("0"), bike.fuel_level_liters - liters_used)
    bike.save(update_fields=["fuel_level_liters", "updated_at"])


def sync_odometer_from_daily(daily: DailyDistance) -> None:
    if daily.odometer_end is None:
        return
    bike = daily.bike
    if daily.odometer_end > bike.odometer_current:
        bike.odometer_current = daily.odometer_end
        bike.save(update_fields=["odometer_current", "updated_at"])


def top_up_liters_for_full_tank(bike: Bike) -> Decimal | None:
    """Liters needed to fill the tank from the current estimated level."""
    cap = bike.fuel_tank_capacity_liters()
    if cap is None:
        return None
    current = bike.fuel_level_liters or Decimal("0")
    return max(Decimal("0"), cap - current).quantize(Decimal("0.01"))


def sync_fuel_from_expense(expense: Expense) -> None:
    if expense.category != ExpenseCategory.FUEL or not expense.fuel_liters:
        return
    bike = expense.bike
    cap = bike.fuel_tank_capacity_liters()
    if expense.is_full_tank and cap is not None:
        bike.fuel_level_liters = cap
    elif cap is not None:
        current = bike.fuel_level_liters or Decimal("0")
        bike.fuel_level_liters = min(current + expense.fuel_liters, cap)
    else:
        current = bike.fuel_level_liters or Decimal("0")
        bike.fuel_level_liters = current + expense.fuel_liters
    bike.save(update_fields=["fuel_level_liters", "updated_at"])


def sync_service_from_expense(expense: Expense) -> None:
    if expense.category != ExpenseCategory.SERVICING:
        return
    bike = expense.bike
    update_fields = ["updated_at"]
    if expense.odometer_at_expense is not None:
        bike.last_service_odometer = expense.odometer_at_expense
        update_fields.append("last_service_odometer")
    spent_date = expense.spent_at.date()
    bike.last_service_date = spent_date
    update_fields.append("last_service_date")
    info = service_info(bike)
    remaining = info.get("km_until_service")
    alert = info.get("alert_before_km")
    if (
        bike.service_interval_km
        and bike.last_service_odometer is not None
        and remaining is not None
        and alert is not None
        and remaining <= Decimal(alert)
        and bike.next_service_due_date is None
    ):
        bike.next_service_due_date = spent_date
        update_fields.append("next_service_due_date")
    bike.save(update_fields=update_fields)


def _alert_threshold_km(bike: Bike, interval: Decimal) -> Decimal:
    if bike.service_alert_before_km:
        return Decimal(bike.service_alert_before_km)
    return max(Decimal("200"), (interval * Decimal("0.1")).quantize(Decimal("1")))


def service_info(bike: Bike) -> dict:
    """
    Per-bike service countdown (not a global default).
    Status: unknown | ok | near | due | past
    """
    if not bike.service_interval_km:
        return {
            "status": "unknown",
            "km_until_service": None,
            "km_since_service": None,
            "km_overdue": None,
            "next_service_odometer": None,
            "service_interval_km": None,
            "alert_before_km": None,
            "progress_percent": None,
            "message": "Set your service interval on this bike (e.g. 2200 km).",
        }
    if bike.last_service_odometer is None:
        return {
            "status": "unknown",
            "km_until_service": None,
            "km_since_service": None,
            "km_overdue": None,
            "next_service_odometer": None,
            "service_interval_km": bike.service_interval_km,
            "alert_before_km": bike.service_alert_before_km,
            "progress_percent": None,
            "message": "Log a servicing expense or set last service odometer.",
        }

    interval = Decimal(bike.service_interval_km)
    next_at = bike.last_service_odometer + interval
    remaining = next_at - bike.odometer_current
    since = bike.odometer_current - bike.last_service_odometer
    alert = _alert_threshold_km(bike, interval)
    progress = min(
        100,
        int((since / interval * 100).quantize(Decimal("1"))) if interval else 0,
    )

    if remaining < 0:
        status = "past"
        km_overdue = abs(remaining)
        km_until = Decimal("0")
    elif remaining <= Decimal("50"):
        status = "due"
        km_overdue = None
        km_until = remaining
    elif remaining <= alert:
        status = "near"
        km_overdue = None
        km_until = remaining
    else:
        status = "ok"
        km_overdue = None
        km_until = remaining

    return {
        "status": status,
        "km_until_service": km_until,
        "km_since_service": since,
        "km_overdue": km_overdue,
        "next_service_odometer": next_at,
        "service_interval_km": bike.service_interval_km,
        "alert_before_km": int(alert),
        "progress_percent": progress,
        "message": None,
    }


def service_status(bike: Bike) -> str:
    return service_info(bike)["status"]


def fuel_range_info(bike: Bike, logged_kmpl: Decimal | None = None) -> dict:
    """
    Estimate km until empty from fuel in tank and per-bike km/L profiles.
    Hard riding = lower km/L = shorter range; eco = higher km/L = longer range.
    """
    level = bike.fuel_level_liters
    cap = bike.fuel_tank_capacity_liters()
    normal = bike.fuel_kmpl_normal
    hard = bike.fuel_kmpl_hard or normal
    eco = bike.fuel_kmpl_eco or normal

    if level is None:
        return {
            "status": "unknown",
            "message": "Set how much fuel is in the tank now.",
            "fuel_level_liters": None,
            "tank_capacity_liters": _dec_str(cap),
            "percent_full": None,
            "kmpl_normal": _dec_str(normal),
            "kmpl_hard": _dec_str(hard),
            "kmpl_eco": _dec_str(eco),
            "estimated_km_normal": None,
            "estimated_km_low": None,
            "estimated_km_high": None,
            "logged_kmpl": _dec_str(logged_kmpl),
            "liters_to_full": None,
        }

    if normal is None:
        return {
            "status": "unknown",
            "message": (
                "Set fuel economy (km/L) for this bike — e.g. Honda Ace 110: "
                "35 hard, 42 normal, 55 eco."
            ),
            "fuel_level_liters": _dec_str(level),
            "tank_capacity_liters": _dec_str(cap),
            "percent_full": _percent_full(level, cap),
            "kmpl_normal": None,
            "kmpl_hard": _dec_str(hard),
            "kmpl_eco": _dec_str(eco),
            "estimated_km_normal": None,
            "estimated_km_low": None,
            "estimated_km_high": None,
            "logged_kmpl": _dec_str(logged_kmpl),
            "liters_to_full": _dec_str(cap - level) if cap else None,
        }

    def km_for(kmpl: Decimal | None) -> Decimal | None:
        if kmpl is None:
            return None
        return (level * kmpl).quantize(Decimal("1"))

    est_normal = km_for(normal)
    est_low = km_for(hard)
    est_high = km_for(eco)

    return {
        "status": "ok",
        "message": None,
        "fuel_level_liters": _dec_str(level),
        "tank_capacity_liters": _dec_str(cap),
        "percent_full": _percent_full(level, cap),
        "kmpl_normal": _dec_str(normal),
        "kmpl_hard": _dec_str(hard),
        "kmpl_eco": _dec_str(eco),
        "estimated_km_normal": _dec_str(est_normal),
        "estimated_km_low": _dec_str(est_low),
        "estimated_km_high": _dec_str(est_high),
        "logged_kmpl": _dec_str(logged_kmpl),
        "liters_to_full": _dec_str(cap - level) if cap and cap > level else None,
    }


def _dec_str(value) -> str | None:
    if value is None:
        return None
    return str(value)


def _percent_full(level: Decimal, cap: Decimal | None) -> int | None:
    if cap is None or cap <= 0:
        return None
    return min(100, int((level / cap * 100).quantize(Decimal("1"))))
