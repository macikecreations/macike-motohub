from datetime import datetime
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone

from .bike_sync import deduct_fuel_from_trip, fuel_range_info, suggested_odometer_start
from .rate_card import (
    billing_distance_km,
    calculate_savitok_fare,
    fare_for_trip,
    is_overnight_window,
    savitok_category_for_trip,
)
from .models import (
    Bike,
    DailyDistance,
    DeliveryPlatform,
    DeliveryRateCategory,
    Expense,
    ExpenseCategory,
    Trip,
    UsageType,
)


class BikeSyncTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user("rider", password="testpass123")
        self.bike = Bike.objects.create(
            owner=self.user,
            name="Scooter",
            odometer_current=Decimal("1000.0"),
            service_interval_km=5000,
        )

    def test_trip_updates_odometer(self):
        now = timezone.now()
        trip = Trip.objects.create(
            bike=self.bike,
            started_at=now,
            ended_at=now,
            odo_start=Decimal("1000.0"),
            odo_end=Decimal("1250.5"),
            distance_km=Decimal("250.5"),
            usage_type=UsageType.PERSONAL,
        )
        from .serializers import TripSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = TripSerializer(
            data={
                "bike": self.bike.id,
                "started_at": now.isoformat(),
                "ended_at": now.isoformat(),
                "odo_start": "1250.5",
                "odo_end": "1300.0",
                "usage_type": "PERSONAL",
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        ser.save()
        self.bike.refresh_from_db()
        self.assertEqual(self.bike.odometer_current, Decimal("1300.0"))

    def test_servicing_expense_updates_service_fields(self):
        now = timezone.now()
        from .serializers import ExpenseSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = ExpenseSerializer(
            data={
                "bike": self.bike.id,
                "category": ExpenseCategory.SERVICING,
                "amount": "80.00",
                "spent_at": now.isoformat(),
                "usage_type": "PERSONAL",
                "odometer_at_expense": "1250.0",
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        ser.save()
        self.bike.refresh_from_db()
        self.assertEqual(self.bike.last_service_odometer, Decimal("1250.0"))

    def test_full_tank_sets_capacity_and_fuel_level(self):
        self.bike.fuel_tank_main_liters = Decimal("11")
        self.bike.fuel_tank_reserve_liters = Decimal("1.5")
        self.bike.fuel_level_liters = Decimal("2")
        self.bike.save()
        now = timezone.now()
        from .serializers import ExpenseSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = ExpenseSerializer(
            data={
                "bike": self.bike.id,
                "category": ExpenseCategory.FUEL,
                "amount": "1500.00",
                "currency": "KES",
                "spent_at": now.isoformat(),
                "usage_type": "PERSONAL",
                "is_full_tank": True,
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        ser.save()
        self.bike.refresh_from_db()
        self.assertEqual(ser.instance.fuel_liters, Decimal("10.50"))
        self.assertEqual(self.bike.fuel_level_liters, Decimal("12.5"))

    def test_suggested_odo_uses_last_daily_end_after_shift(self):
        """Morning trip start should follow end-of-day daily km, not an older trip."""
        from datetime import date, timedelta

        yesterday = date.today() - timedelta(days=1)
        now = timezone.now()
        Trip.objects.create(
            bike=self.bike,
            started_at=now,
            ended_at=now,
            odo_start=Decimal("1000.0"),
            odo_end=Decimal("1050.0"),
            distance_km=Decimal("50.0"),
            usage_type=UsageType.PERSONAL,
        )
        self.bike.odometer_current = Decimal("1050.0")
        self.bike.save(update_fields=["odometer_current", "updated_at"])

        DailyDistance.objects.create(
            bike=self.bike,
            log_date=yesterday,
            distance_km=Decimal("80.0"),
            usage_type=UsageType.PERSONAL,
            odometer_end=Decimal("1120.0"),
        )
        self.bike.odometer_current = Decimal("1120.0")
        self.bike.save(update_fields=["odometer_current", "updated_at"])

        self.assertEqual(suggested_odometer_start(self.bike), Decimal("1120.0"))

    def test_trip_deducts_fuel_from_tank(self):
        self.bike.fuel_level_liters = Decimal("10")
        self.bike.fuel_kmpl_normal = Decimal("40")
        self.bike.save()
        now = timezone.now()
        trip = Trip.objects.create(
            bike=self.bike,
            started_at=now,
            ended_at=now,
            odo_start=Decimal("1000"),
            odo_end=Decimal("1040"),
            distance_km=Decimal("40"),
            usage_type=UsageType.PERSONAL,
        )
        deduct_fuel_from_trip(trip)
        self.bike.refresh_from_db()
        self.assertEqual(self.bike.fuel_level_liters, Decimal("9.00"))

    def test_fuel_range_estimates_km_from_level_and_kmpl(self):
        self.bike.fuel_level_liters = Decimal("10")
        self.bike.fuel_tank_main_liters = Decimal("11")
        self.bike.fuel_kmpl_normal = Decimal("42")
        self.bike.fuel_kmpl_hard = Decimal("35")
        self.bike.fuel_kmpl_eco = Decimal("55")
        self.bike.save()

        info = fuel_range_info(self.bike)
        self.assertEqual(info["status"], "ok")
        self.assertEqual(info["estimated_km_normal"], "420")
        self.assertEqual(info["estimated_km_low"], "350")
        self.assertEqual(info["estimated_km_high"], "550")
        self.assertEqual(info["percent_full"], 91)

    def test_savitok_band_0_3_includes_3_99_km(self):
        r = calculate_savitok_fare(
            distance_km=Decimal("3.99"),
            category="STANDARD",
            high_volume=True,
        )
        self.assertEqual(r["fare_kes"], Decimal("110.00"))

    def test_savitok_band_4_6_includes_6_98_km(self):
        r = calculate_savitok_fare(
            distance_km=Decimal("6.98"),
            category="STANDARD",
            high_volume=True,
        )
        self.assertEqual(r["fare_kes"], Decimal("130.00"))

    def test_savitok_7plus_extra_km(self):
        r = calculate_savitok_fare(
            distance_km=Decimal("10"),
            category="STANDARD",
            high_volume=True,
        )
        self.assertEqual(r["fare_kes"], Decimal("190.00"))

    def test_overnight_auto_0000_to_0959(self):
        early = timezone.make_aware(datetime(2026, 5, 21, 2, 30, 0))
        self.assertTrue(is_overnight_window(early))
        cat = savitok_category_for_trip(early, DeliveryRateCategory.STANDARD)
        self.assertEqual(cat, DeliveryRateCategory.OVERNIGHT)
        nine_am = timezone.make_aware(datetime(2026, 5, 21, 9, 30, 0))
        self.assertTrue(is_overnight_window(nine_am))
        ten_am = timezone.make_aware(datetime(2026, 5, 21, 10, 0, 0))
        self.assertFalse(is_overnight_window(ten_am))
        self.assertEqual(
            savitok_category_for_trip(ten_am, DeliveryRateCategory.STANDARD),
            DeliveryRateCategory.STANDARD,
        )

    def test_return_leg_not_auto_rated(self):
        now = timezone.now()
        from .serializers import TripSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = TripSerializer(
            data={
                "bike": self.bike.id,
                "started_at": now.isoformat(),
                "ended_at": now.isoformat(),
                "odo_start": "1000.0",
                "odo_end": "1005.0",
                "usage_type": "BUSINESS",
                "delivery_platform": "SAVITOK",
                "back_to_base": True,
                "fare_amount": "0",
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        trip = ser.save()
        self.assertEqual(trip.fare_amount, Decimal("0"))
        self.assertEqual(trip.distance_km, Decimal("5.0"))

    def test_bolt_trip_uses_manual_fare(self):
        now = timezone.now()
        from .serializers import TripSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = TripSerializer(
            data={
                "bike": self.bike.id,
                "started_at": now.isoformat(),
                "ended_at": now.isoformat(),
                "odo_start": "1000.0",
                "odo_end": "1005.0",
                "usage_type": "BUSINESS",
                "delivery_platform": "BOLT",
                "fare_amount": "275.50",
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        trip = ser.save()
        self.assertEqual(trip.delivery_platform, DeliveryPlatform.BOLT)
        self.assertEqual(trip.fare_amount, Decimal("275.50"))

    def test_savitok_trip_auto_rates(self):
        now = timezone.now()
        from .serializers import TripSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = TripSerializer(
            data={
                "bike": self.bike.id,
                "started_at": now.isoformat(),
                "ended_at": now.isoformat(),
                "odo_start": "1000.0",
                "odo_end": "1003.0",
                "usage_type": "BUSINESS",
                "delivery_platform": "SAVITOK",
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        trip = ser.save()
        self.assertEqual(trip.fare_amount, Decimal("100.00"))
        self.assertEqual(trip.distance_km, Decimal("3.0"))

    def test_delivery_with_return_is_one_trip(self):
        """Paid delivery + unpaid return on one row; fare uses delivery_km only."""
        now = timezone.now()
        from .serializers import TripSerializer
        from rest_framework.test import APIRequestFactory

        factory = APIRequestFactory()
        request = factory.post("/")
        request.user = self.user
        ser = TripSerializer(
            data={
                "bike": self.bike.id,
                "started_at": now.isoformat(),
                "ended_at": now.isoformat(),
                "odo_start": "1000.0",
                "odo_end": "1010.0",
                "delivery_km": "5.0",
                "usage_type": "BUSINESS",
                "delivery_platform": "SAVITOK",
                "back_to_base": True,
            },
            context={"request": request},
        )
        self.assertTrue(ser.is_valid(), ser.errors)
        trip = ser.save()
        self.assertEqual(trip.distance_km, Decimal("10.0"))
        self.assertEqual(trip.billing_distance_km, Decimal("5.0"))
        self.assertEqual(trip.fare_amount, Decimal("120.00"))
        self.assertTrue(trip.back_to_base)

    def test_back_to_base_does_not_change_pay(self):
        self.assertEqual(billing_distance_km(Decimal("5"), True), Decimal("5"))
        plain = calculate_savitok_fare(
            distance_km=Decimal("5"),
            category="STANDARD",
            high_volume=False,
            back_to_base=False,
        )
        returned = calculate_savitok_fare(
            distance_km=Decimal("5"),
            category="STANDARD",
            high_volume=False,
            back_to_base=True,
        )
        self.assertEqual(plain["fare_kes"], returned["fare_kes"])
        self.assertEqual(plain["billing_distance_km"], Decimal("5"))
