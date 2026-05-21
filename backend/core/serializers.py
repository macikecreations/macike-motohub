from decimal import Decimal

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import serializers

from .rate_card import fare_for_trip
from .routing import route_distance_km
from .bike_sync import (
    fuel_range_info,
    service_info,
    service_status,
    suggested_odometer_start,
    sync_fuel_from_expense,
    top_up_liters_for_full_tank,
    sync_odometer_from_daily,
    deduct_fuel_from_trip,
    sync_odometer_from_trip,
    sync_service_from_expense,
)
from .models import (
    Bike,
    DailyDistance,
    DeliveryPlatform,
    DeliveryRateCategory,
    Expense,
    ExpenseCategory,
    IncomeEntry,
    Trip,
    UsageType,
)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_staff",
        )
        read_only_fields = fields


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email") or "",
            password=validated_data["password"],
        )


class BikeSerializer(serializers.ModelSerializer):
    service_status = serializers.SerializerMethodField()
    km_until_service = serializers.SerializerMethodField()
    km_since_service = serializers.SerializerMethodField()
    km_overdue = serializers.SerializerMethodField()
    next_service_odometer = serializers.SerializerMethodField()
    service_progress_percent = serializers.SerializerMethodField()
    service_alert_km = serializers.SerializerMethodField()
    fuel_tank_total_liters = serializers.SerializerMethodField()
    fuel_range = serializers.SerializerMethodField()
    last_trip_odo_end = serializers.SerializerMethodField()
    last_daily_odo_end = serializers.SerializerMethodField()
    suggested_odo_start = serializers.SerializerMethodField()

    class Meta:
        model = Bike
        fields = (
            "id",
            "name",
            "odometer_current",
            "service_interval_km",
            "service_alert_before_km",
            "last_service_odometer",
            "last_service_date",
            "next_service_due_date",
            "fuel_tank_main_liters",
            "fuel_tank_reserve_liters",
            "fuel_tank_total_liters",
            "fuel_level_liters",
            "fuel_kmpl_normal",
            "fuel_kmpl_hard",
            "fuel_kmpl_eco",
            "delivery_vehicle_type",
            "fuel_range",
            "service_status",
            "km_until_service",
            "km_since_service",
            "km_overdue",
            "next_service_odometer",
            "service_progress_percent",
            "last_trip_odo_end",
            "last_daily_odo_end",
            "suggested_odo_start",
            "service_alert_km",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "fuel_tank_total_liters",
            "fuel_range",
            "last_trip_odo_end",
            "last_daily_odo_end",
            "suggested_odo_start",
            "service_status",
            "km_until_service",
            "km_since_service",
            "km_overdue",
            "next_service_odometer",
            "service_progress_percent",
            "service_alert_km",
            "created_at",
            "updated_at",
        )

    def _info(self, obj):
        return service_info(obj)

    def get_service_status(self, obj):
        return service_status(obj)

    def _decimal_str(self, v):
        return str(v) if v is not None else None

    def get_km_until_service(self, obj):
        return self._decimal_str(self._info(obj).get("km_until_service"))

    def get_km_since_service(self, obj):
        return self._decimal_str(self._info(obj).get("km_since_service"))

    def get_km_overdue(self, obj):
        return self._decimal_str(self._info(obj).get("km_overdue"))

    def get_next_service_odometer(self, obj):
        return self._decimal_str(self._info(obj).get("next_service_odometer"))

    def get_service_progress_percent(self, obj):
        return self._info(obj).get("progress_percent")

    def get_service_alert_km(self, obj):
        return self._info(obj).get("alert_before_km")

    def get_fuel_tank_total_liters(self, obj):
        cap = obj.fuel_tank_capacity_liters()
        return cap if cap is not None else None

    def get_fuel_range(self, obj):
        return fuel_range_info(obj)

    def get_last_trip_odo_end(self, obj):
        last = obj.trips.order_by("-ended_at", "-id").first()
        return last.odo_end if last else None

    def get_last_daily_odo_end(self, obj):
        last = (
            obj.daily_distances.filter(odometer_end__isnull=False)
            .order_by("-log_date", "-id")
            .first()
        )
        return last.odometer_end if last else None

    def get_suggested_odo_start(self, obj):
        return suggested_odometer_start(obj)

    def create(self, validated_data):
        validated_data["owner"] = self.context["request"].user
        bike = super().create(validated_data)
        cap = bike.fuel_tank_capacity_liters()
        if cap is not None and bike.fuel_level_liters is None:
            bike.fuel_level_liters = cap
            bike.save(update_fields=["fuel_level_liters", "updated_at"])
        return bike

    def update(self, instance, validated_data):
        bike = super().update(instance, validated_data)
        cap = bike.fuel_tank_capacity_liters()
        if cap is not None and bike.fuel_level_liters is None:
            bike.fuel_level_liters = cap
            bike.save(update_fields=["fuel_level_liters", "updated_at"])
        return bike


class TripSerializer(serializers.ModelSerializer):
    trip_income_net = serializers.SerializerMethodField()
    rate_card_breakdown = serializers.SerializerMethodField()
    map_distance_km = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        write_only=True,
        required=False,
        allow_null=True,
    )
    delivery_km = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        write_only=True,
        required=False,
        allow_null=True,
        help_text="Paid delivery leg only; odometer may include unpaid return km.",
    )

    class Meta:
        model = Trip
        fields = (
            "id",
            "bike",
            "started_at",
            "ended_at",
            "odo_start",
            "odo_end",
            "distance_km",
            "usage_type",
            "business_percent",
            "notes",
            "location_from",
            "location_to",
            "from_lat",
            "from_lng",
            "to_lat",
            "to_lng",
            "fare_amount",
            "platform_fee",
            "delivery_platform",
            "delivery_category",
            "back_to_base",
            "billing_distance_km",
            "trip_income_net",
            "rate_card_breakdown",
            "map_distance_km",
            "delivery_km",
            "auto_rate_card",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "distance_km",
            "billing_distance_km",
            "trip_income_net",
            "rate_card_breakdown",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "odo_start": {"required": False, "allow_null": True},
            "odo_end": {"required": False, "allow_null": True},
            "delivery_category": {"required": False},
        }

    auto_rate_card = serializers.BooleanField(
        write_only=True, required=False, default=True
    )
    def get_trip_income_net(self, obj):
        net = obj.trip_income_net
        return net if net is not None else None

    def get_rate_card_breakdown(self, obj):
        if obj.usage_type != UsageType.BUSINESS or obj.fare_amount is None:
            return None
        parts = []
        if obj.delivery_platform:
            parts.append(DeliveryPlatform(obj.delivery_platform).label)
        if (
            obj.delivery_platform == DeliveryPlatform.SAVITOK
            and obj.delivery_category
        ):
            parts.append(DeliveryRateCategory(obj.delivery_category).label)
        if obj.back_to_base:
            parts.append("back to base")
        if obj.billing_distance_km is not None:
            parts.append(f"billing {obj.billing_distance_km} km")
        return " · ".join(parts) if parts else None

    def _round_coords(self, data, inst):
        for key in ("from_lat", "from_lng", "to_lat", "to_lng"):
            val = data.get(key, getattr(inst, key, None) if inst else None)
            if val is not None:
                data[key] = Decimal(str(val)).quantize(Decimal("0.000001"))

    def _suggested_odo_start(self, bike):
        return suggested_odometer_start(bike)

    def validate(self, data):
        inst = self.instance
        self._round_coords(data, inst)
        usage = data.get("usage_type", inst.usage_type if inst else UsageType.PERSONAL)
        if "business_percent" in data:
            pct = data["business_percent"]
        else:
            pct = inst.business_percent if inst else None
        if usage == UsageType.MIXED and pct is None:
            raise serializers.ValidationError(
                {"business_percent": "Required for mixed usage."}
            )
        if usage != UsageType.MIXED:
            data["business_percent"] = None
        else:
            data["business_percent"] = pct

        map_dist = data.pop("map_distance_km", None)
        delivery_km = data.pop("delivery_km", None)
        bike = data.get("bike") or (inst.bike if inst else None)

        o1 = data.get("odo_start", inst.odo_start if inst else None)
        o2 = data.get("odo_end", inst.odo_end if inst else None)

        if (o1 is None or o2 is None) and map_dist is not None and bike is not None:
            start = self._suggested_odo_start(bike)
            data["odo_start"] = start
            data["odo_end"] = start + Decimal(map_dist)
            data["distance_km"] = Decimal(map_dist)
            o1, o2 = data["odo_start"], data["odo_end"]
        elif (o1 is None or o2 is None) and bike is not None:
            flat = data.get("from_lat", inst.from_lat if inst else None)
            flng = data.get("from_lng", inst.from_lng if inst else None)
            tlat = data.get("to_lat", inst.to_lat if inst else None)
            tlng = data.get("to_lng", inst.to_lng if inst else None)
            if all(v is not None for v in (flat, flng, tlat, tlng)):
                try:
                    km = route_distance_km(
                        float(flat), float(flng), float(tlat), float(tlng)
                    )
                except Exception:
                    km = None
                if km is not None:
                    start = self._suggested_odo_start(bike)
                    data["odo_start"] = start
                    data["odo_end"] = start + km
                    data["distance_km"] = km
                    o1, o2 = data["odo_start"], data["odo_end"]

        if o1 is None or o2 is None:
            raise serializers.ValidationError(
                {
                    "non_field_errors": (
                        "Set start and end odometer, or use map route mode to "
                        "calculate distance automatically."
                    )
                }
            )
        if o2 < o1:
            raise serializers.ValidationError(
                {"odo_end": "Must be greater than or equal to start odometer."}
            )
        if "distance_km" not in data:
            data["distance_km"] = o2 - o1

        dist = data["distance_km"]
        if delivery_km is not None:
            if delivery_km <= 0:
                raise serializers.ValidationError(
                    {"delivery_km": "Must be greater than zero."}
                )
            if delivery_km > dist:
                raise serializers.ValidationError(
                    {
                        "delivery_km": (
                            "Cannot exceed total trip distance (delivery + return)."
                        )
                    }
                )

        fare = data.get("fare_amount", inst.fare_amount if inst else None)
        if "platform_fee" in data:
            fee = data["platform_fee"]
        else:
            fee = inst.platform_fee if inst else None
        if fare is not None and fee is not None and fare < fee:
            raise serializers.ValidationError(
                {"platform_fee": "Cannot exceed fare amount."}
            )
        if fare is None:
            data["platform_fee"] = None
        elif fee is None:
            data["platform_fee"] = Decimal("0")

        data.pop("auto_rate_card", None)
        platform = data.get(
            "delivery_platform",
            inst.delivery_platform if inst else DeliveryPlatform.SAVITOK,
        )
        if usage != UsageType.BUSINESS:
            data["delivery_platform"] = DeliveryPlatform.SAVITOK
        elif platform not in DeliveryPlatform.values:
            raise serializers.ValidationError(
                {"delivery_platform": "Must be SAVITOK or BOLT for business trips."}
            )

        if usage == UsageType.BUSINESS and bike is not None:
            started = data.get("started_at", inst.started_at if inst else None)
            if started is None:
                started = timezone.now()
            back = data.get("back_to_base", inst.back_to_base if inst else False)
            cat = data.get(
                "delivery_category",
                inst.delivery_category if inst else DeliveryRateCategory.STANDARD,
            )
            bill_km = delivery_km if delivery_km is not None else dist

            if platform == DeliveryPlatform.BOLT:
                fare = data.get("fare_amount", inst.fare_amount if inst else None)
                if fare is None:
                    raise serializers.ValidationError(
                        {
                            "fare_amount": (
                                "Required for Bolt — paste the KES shown in the Bolt app."
                            )
                        }
                    )
                if bill_km is not None:
                    data["billing_distance_km"] = bill_km
                data["platform_fee"] = data.get("platform_fee") or Decimal("0")
            elif dist is not None:
                manual_fare = data.get(
                    "fare_amount", inst.fare_amount if inst else None
                )
                if manual_fare is not None and manual_fare == Decimal("0"):
                    data["fare_amount"] = Decimal("0")
                    data["platform_fee"] = Decimal("0")
                    data["billing_distance_km"] = None
                else:
                    owner = self.context["request"].user
                    info = fare_for_trip(
                        owner=owner,
                        bike=bike,
                        distance_km=bill_km,
                        usage_type=usage,
                        started_at=started,
                        delivery_category=cat,
                        back_to_base=back,
                        delivery_platform=DeliveryPlatform.SAVITOK,
                        exclude_trip_id=inst.pk if inst else None,
                    )
                    if info:
                        data["delivery_category"] = info["category"]
                        data["billing_distance_km"] = info["billing_distance_km"]
                        data["fare_amount"] = info["fare_kes"]
                        data["platform_fee"] = Decimal("0")
                        note = f"Savitok: {info['breakdown']}"
                        existing = data.get("notes", inst.notes if inst else "") or ""
                        if "Savitok:" not in existing:
                            data["notes"] = f"{existing} | {note}".strip(" |")

        return data

    def validate_bike(self, bike):
        if bike.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid bike.")
        return bike

    def create(self, validated_data):
        trip = super().create(validated_data)
        sync_odometer_from_trip(trip)
        deduct_fuel_from_trip(trip)
        return trip

    def update(self, instance, validated_data):
        trip = super().update(instance, validated_data)
        sync_odometer_from_trip(trip)
        return trip


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Expense
        fields = (
            "id",
            "bike",
            "category",
            "amount",
            "currency",
            "spent_at",
            "usage_type",
            "business_percent",
            "description",
            "odometer_at_expense",
            "fuel_liters",
            "is_full_tank",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate(self, data):
        inst = self.instance
        category = data.get("category", inst.category if inst else None)
        is_full = data.get("is_full_tank", inst.is_full_tank if inst else False)
        bike = data.get("bike") or (inst.bike if inst else None)
        fuel_liters = data.get("fuel_liters", inst.fuel_liters if inst else None)

        if category == ExpenseCategory.FUEL and is_full:
            if not bike:
                raise serializers.ValidationError(
                    {"is_full_tank": "Bike is required."}
                )
            cap = bike.fuel_tank_capacity_liters()
            if cap is None:
                raise serializers.ValidationError(
                    {
                        "is_full_tank": "Set main + reserve tank liters on the bike first."
                    }
                )
            top_up = top_up_liters_for_full_tank(bike)
            if top_up is None or top_up <= 0:
                raise serializers.ValidationError(
                    {
                        "is_full_tank": (
                            "Tank is already full or tank size is not set on the bike."
                        )
                    }
                )
            data["fuel_liters"] = top_up
        elif category == ExpenseCategory.FUEL and fuel_liters is None:
            raise serializers.ValidationError(
                {"fuel_liters": "Required for fuel expenses (or use full tank)."}
            )
        if category and category != ExpenseCategory.FUEL:
            data["fuel_liters"] = None
            data["is_full_tank"] = False
        usage = data.get("usage_type", inst.usage_type if inst else UsageType.PERSONAL)
        if "business_percent" in data:
            pct = data["business_percent"]
        else:
            pct = inst.business_percent if inst else None
        if usage == UsageType.MIXED and pct is None:
            raise serializers.ValidationError(
                {"business_percent": "Required for mixed usage."}
            )
        if usage != UsageType.MIXED:
            data["business_percent"] = None
        else:
            data["business_percent"] = pct
        return data

    def validate_bike(self, bike):
        if bike.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid bike.")
        return bike

    def create(self, validated_data):
        if "currency" not in validated_data:
            validated_data["currency"] = "KES"
        expense = super().create(validated_data)
        sync_service_from_expense(expense)
        sync_fuel_from_expense(expense)
        return expense

    def update(self, instance, validated_data):
        expense = super().update(instance, validated_data)
        sync_service_from_expense(expense)
        sync_fuel_from_expense(expense)
        return expense


class IncomeEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = IncomeEntry
        fields = (
            "id",
            "bike",
            "earned_at",
            "gross_fare",
            "platform_fee",
            "net_income",
            "source_note",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "net_income", "created_at", "updated_at")

    def validate_bike(self, bike):
        if bike.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid bike.")
        return bike

    def validate(self, data):
        inst = self.instance
        gross = data.get("gross_fare", inst.gross_fare if inst else None)
        if "platform_fee" in data:
            fee = data["platform_fee"]
        else:
            fee = inst.platform_fee if inst else Decimal("0")
        if gross is not None and fee is not None and gross < fee:
            raise serializers.ValidationError(
                {"platform_fee": "Cannot exceed gross fare."}
            )
        return data


class DailyDistanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = DailyDistance
        fields = (
            "id",
            "bike",
            "log_date",
            "distance_km",
            "usage_type",
            "business_percent",
            "odometer_end",
            "notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")
        extra_kwargs = {
            "odometer_end": {"required": True},
        }

    def validate(self, data):
        inst = self.instance
        if data.get("odometer_end") is None and (inst is None or inst.odometer_end is None):
            raise serializers.ValidationError(
                {
                    "odometer_end": (
                        "Required — your odometer reading at end of shift. "
                        "Tomorrow's trips start from this value."
                    )
                }
            )
        usage = data.get("usage_type", inst.usage_type if inst else UsageType.PERSONAL)
        if "business_percent" in data:
            pct = data["business_percent"]
        else:
            pct = inst.business_percent if inst else None
        if usage == UsageType.MIXED and pct is None:
            raise serializers.ValidationError(
                {"business_percent": "Required for mixed usage."}
            )
        if usage != UsageType.MIXED:
            data["business_percent"] = None
        else:
            data["business_percent"] = pct
        return data

    def validate_bike(self, bike):
        if bike.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Invalid bike.")
        return bike

    def create(self, validated_data):
        daily = super().create(validated_data)
        sync_odometer_from_daily(daily)
        return daily

    def update(self, instance, validated_data):
        daily = super().update(instance, validated_data)
        sync_odometer_from_daily(daily)
        return daily
