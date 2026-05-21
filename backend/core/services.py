"""
Dashboard and allocation helpers.
"""

from calendar import monthrange
from datetime import datetime, timedelta
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from .bike_sync import fuel_range_info, service_info
from .rate_card import high_volume_tier, weekly_business_order_count
from .models import (
    DailyDistance,
    DeliveryPlatform,
    Expense,
    ExpenseCategory,
    IncomeEntry,
    Trip,
    UsageType,
)


def business_fraction(usage_type: str, business_percent: int | None) -> Decimal:
    if usage_type == UsageType.BUSINESS:
        return Decimal("1")
    if usage_type == UsageType.PERSONAL:
        return Decimal("0")
    pct = business_percent or 0
    return Decimal(pct) / Decimal("100")


def _json_decimal(value) -> str | None:
    if value is None:
        return None
    return str(value)


def month_bounds(year: int, month: int):
    start = timezone.make_aware(datetime(year, month, 1, 0, 0, 0))
    _, last_day = monthrange(year, month)
    end = timezone.make_aware(datetime(year, month, last_day, 23, 59, 59))
    return start, end


def build_dashboard(bike, year: int, month: int) -> dict:
    start, end = month_bounds(year, month)

    trips = Trip.objects.filter(bike=bike, started_at__gte=start, started_at__lte=end)
    daily_logs = DailyDistance.objects.filter(
        bike=bike, log_date__gte=start.date(), log_date__lte=end.date()
    )
    expenses = Expense.objects.filter(bike=bike, spent_at__gte=start, spent_at__lte=end)
    income = IncomeEntry.objects.filter(bike=bike, earned_at__gte=start, earned_at__lte=end)

    km_from_trips = Decimal("0")
    km_business_alloc = Decimal("0")
    for t in trips:
        km_from_trips += t.distance_km
        frac = business_fraction(t.usage_type, t.business_percent)
        km_business_alloc += t.distance_km * frac

    km_from_daily = Decimal("0")
    km_daily_business_alloc = Decimal("0")
    for d in daily_logs:
        km_from_daily += d.distance_km
        frac = business_fraction(d.usage_type, d.business_percent)
        km_daily_business_alloc += d.distance_km * frac

    km_total = km_from_trips + km_from_daily
    km_business_alloc += km_daily_business_alloc
    km_personal_alloc = km_total - km_business_alloc

    expense_total = Decimal("0")
    expense_business_alloc = Decimal("0")
    fuel_spend = Decimal("0")
    fuel_liters_total = Decimal("0")
    for e in expenses:
        expense_total += e.amount
        frac = business_fraction(e.usage_type, e.business_percent)
        expense_business_alloc += e.amount * frac
        if e.category == ExpenseCategory.FUEL:
            fuel_spend += e.amount
            if e.fuel_liters:
                fuel_liters_total += e.fuel_liters

    expense_personal_alloc = expense_total - expense_business_alloc

    revenue_gross = income.aggregate(s=Sum("gross_fare"))["s"] or Decimal("0")
    revenue_net = income.aggregate(s=Sum("net_income"))["s"] or Decimal("0")
    platform_fees = income.aggregate(s=Sum("platform_fee"))["s"] or Decimal("0")
    delivery_trip_earnings = Decimal("0")
    delivery_trip_count = 0
    delivery_savitok_earnings = Decimal("0")
    delivery_bolt_earnings = Decimal("0")
    delivery_savitok_count = 0
    delivery_bolt_count = 0

    for t in trips:
        if t.fare_amount is not None and t.fare_amount > 0:
            revenue_gross += t.fare_amount
            fee = t.platform_fee or Decimal("0")
            platform_fees += fee
            revenue_net += t.fare_amount - fee
            if t.usage_type == UsageType.BUSINESS:
                net = t.fare_amount - fee
                delivery_trip_earnings += net
                delivery_trip_count += 1
                if t.delivery_platform == DeliveryPlatform.BOLT:
                    delivery_bolt_earnings += net
                    delivery_bolt_count += 1
                else:
                    delivery_savitok_earnings += net
                    delivery_savitok_count += 1

    business_profit = revenue_net - expense_business_alloc

    cost_per_km = (expense_total / km_total) if km_total > 0 else None
    cost_per_km_business = (
        (expense_business_alloc / km_business_alloc) if km_business_alloc > 0 else None
    )
    fuel_efficiency_kmpl = (
        (km_total / fuel_liters_total) if fuel_liters_total > 0 else None
    )
    fuel_cost_per_liter = (
        (fuel_spend / fuel_liters_total) if fuel_liters_total > 0 else None
    )

    svc = service_info(bike)
    fuel_range = fuel_range_info(bike, logged_kmpl=fuel_efficiency_kmpl)

    now = timezone.now()
    weekly_orders = weekly_business_order_count(bike.owner, now)
    delivery_pay_tier = (
        "50+ orders this week (higher rates)"
        if high_volume_tier(bike.owner, now)
        else f"{weekly_orders}/50 orders toward higher tier"
    )

    trip_days = trips.dates("started_at", "day").count()
    daily_days = daily_logs.count()
    days_in_month = monthrange(year, month)[1]
    utilization = trip_days / days_in_month if days_in_month else 0

    today = timezone.localdate()
    trips_today = Trip.objects.filter(bike=bike, started_at__date=today)
    trips_today_count = trips_today.count()
    business_trips_today = trips_today.filter(
        usage_type=UsageType.BUSINESS, fare_amount__gt=0
    ).count()
    km_today = Decimal("0")
    delivery_earnings_today = Decimal("0")
    for t in trips_today:
        km_today += t.distance_km
        if (
            t.usage_type == UsageType.BUSINESS
            and t.fare_amount is not None
            and t.fare_amount > 0
        ):
            fee = t.platform_fee or Decimal("0")
            delivery_earnings_today += t.fare_amount - fee

    chart_days = []
    for offset in range(13, -1, -1):
        day = today - timedelta(days=offset)
        day_trips = Trip.objects.filter(bike=bike, started_at__date=day)
        day_km = Decimal("0")
        day_earnings = Decimal("0")
        day_trip_count = 0
        day_business_count = 0
        for t in day_trips:
            day_trip_count += 1
            day_km += t.distance_km
            if (
                t.usage_type == UsageType.BUSINESS
                and t.fare_amount is not None
                and t.fare_amount > 0
            ):
                day_business_count += 1
                fee = t.platform_fee or Decimal("0")
                day_earnings += t.fare_amount - fee
        chart_days.append(
            {
                "date": day.isoformat(),
                "label": day.strftime("%d %b"),
                "trips": day_trip_count,
                "business_trips": day_business_count,
                "km": _json_decimal(day_km),
                "earnings": _json_decimal(day_earnings),
            }
        )

    return {
        "period": {"year": year, "month": month},
        "bike_id": bike.id,
        "distance_km_total": km_total,
        "distance_km_from_trips": km_from_trips,
        "distance_km_from_daily_logs": km_from_daily,
        "distance_km_business_allocated": km_business_alloc,
        "distance_km_personal_allocated": km_personal_alloc,
        "expense_total": expense_total,
        "expense_business_allocated": expense_business_alloc,
        "expense_personal_allocated": expense_personal_alloc,
        "fuel_spend_total": fuel_spend,
        "fuel_liters_total": fuel_liters_total,
        "fuel_efficiency_kmpl": fuel_efficiency_kmpl,
        "fuel_cost_per_liter": fuel_cost_per_liter,
        "fuel_range": fuel_range,
        "delivery_weekly_orders": weekly_orders,
        "delivery_pay_tier": delivery_pay_tier,
        "delivery_trip_earnings": delivery_trip_earnings,
        "delivery_trip_count": delivery_trip_count,
        "delivery_savitok_earnings": delivery_savitok_earnings,
        "delivery_bolt_earnings": delivery_bolt_earnings,
        "delivery_savitok_count": delivery_savitok_count,
        "delivery_bolt_count": delivery_bolt_count,
        "income_gross_total": revenue_gross,
        "income_net_total": revenue_net,
        "platform_fees_total": platform_fees,
        "business_profit": business_profit,
        "cost_per_km": cost_per_km,
        "cost_per_km_business_allocated": cost_per_km_business,
        "next_service": {
            "status": svc["status"],
            "km_until_due": _json_decimal(svc.get("km_until_service")),
            "km_overdue": _json_decimal(svc.get("km_overdue")),
            "km_since_service": _json_decimal(svc.get("km_since_service")),
            "next_odometer": _json_decimal(svc.get("next_service_odometer")),
            "interval_km": svc.get("service_interval_km"),
            "alert_before_km": svc.get("alert_before_km"),
            "progress_percent": svc.get("progress_percent"),
            "due_date": bike.next_service_due_date,
            "message": svc.get("message"),
        },
        "utilization_trip_days": trip_days,
        "utilization_daily_log_days": daily_days,
        "utilization_rate": round(utilization, 4),
        "trips_today_count": trips_today_count,
        "business_trips_today_count": business_trips_today,
        "km_today": _json_decimal(km_today),
        "delivery_earnings_today": _json_decimal(delivery_earnings_today),
        "chart_days": chart_days,
    }
