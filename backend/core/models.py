from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class UsageType(models.TextChoices):
    PERSONAL = "PERSONAL", "Personal"
    BUSINESS = "BUSINESS", "Business"
    MIXED = "MIXED", "Mixed"


class DeliveryVehicleType(models.TextChoices):
    MOTORBIKE = "MOTORBIKE", "Motorbike"
    CYCLIST = "CYCLIST", "Cyclist"


class DeliveryPlatform(models.TextChoices):
    SAVITOK = "SAVITOK", "Savitok"
    BOLT = "BOLT", "Bolt Food"


class DeliveryRateCategory(models.TextChoices):
    STANDARD = "STANDARD", "Standard (by distance)"
    OVERNIGHT = "OVERNIGHT", "Overnight (00:00–09:59)"
    RECOVERY = "RECOVERY", "Recovery"
    ECONOMY = "ECONOMY", "Economy"
    SWYFT_7KM = "SWYFT_7KM", "Swyft 7 km"


class ExpenseCategory(models.TextChoices):
    FUEL = "FUEL", "Fuel"
    REPAIR = "REPAIR", "Repair"
    SERVICING = "SERVICING", "Servicing"
    INSURANCE = "INSURANCE", "Insurance"
    PARKING = "PARKING", "Parking"
    FINE = "FINE", "Fine"
    OTHER = "OTHER", "Other"


class Bike(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="bikes",
    )
    name = models.CharField(max_length=120)
    odometer_current = models.DecimalField(
        max_digits=10,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("0"))],
    )
    service_interval_km = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Km between services for this bike only (e.g. 2200, 3000).",
    )
    service_alert_before_km = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Warn when this many km remain before next service (e.g. 300).",
    )
    last_service_odometer = models.DecimalField(
        max_digits=10,
        decimal_places=1,
        null=True,
        blank=True,
    )
    last_service_date = models.DateField(null=True, blank=True)
    next_service_due_date = models.DateField(null=True, blank=True)
    fuel_tank_main_liters = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Main tank capacity in liters.",
    )
    fuel_tank_reserve_liters = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Reserve tank capacity in liters (e.g. 1.5).",
    )
    fuel_level_liters = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Estimated fuel currently in tank.",
    )
    fuel_kmpl_normal = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Typical fuel economy km/L (e.g. 42 normal riding).",
    )
    fuel_kmpl_hard = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Hard riding / worst case km/L (e.g. 35).",
    )
    fuel_kmpl_eco = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Conservative / best case km/L (e.g. 55).",
    )
    delivery_vehicle_type = models.CharField(
        max_length=16,
        choices=DeliveryVehicleType.choices,
        default=DeliveryVehicleType.MOTORBIKE,
        help_text="Savitok rate card: motorbike vs cyclist pay bands.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    def fuel_tank_capacity_liters(self) -> Decimal | None:
        if self.fuel_tank_main_liters is None and self.fuel_tank_reserve_liters is None:
            return None
        main = self.fuel_tank_main_liters or Decimal("0")
        reserve = self.fuel_tank_reserve_liters or Decimal("0")
        total = main + reserve
        return total if total > 0 else None


class DailyDistance(models.Model):
    """Total km for a day (e.g. personal use not logged as business trips)."""

    bike = models.ForeignKey(
        Bike, on_delete=models.CASCADE, related_name="daily_distances"
    )
    log_date = models.DateField()
    distance_km = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    usage_type = models.CharField(
        max_length=16,
        choices=UsageType.choices,
        default=UsageType.PERSONAL,
    )
    business_percent = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    odometer_end = models.DecimalField(
        max_digits=10,
        decimal_places=1,
        null=True,
        blank=True,
        help_text="Optional end odometer for the day.",
    )
    notes = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-log_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["bike", "log_date"],
                name="unique_daily_distance_per_bike_date",
            )
        ]

    def clean(self):
        if self.usage_type == UsageType.MIXED:
            if self.business_percent is None:
                raise ValidationError(
                    {"business_percent": "Required when usage is mixed."}
                )
        elif self.business_percent is not None:
            raise ValidationError(
                {"business_percent": "Must be empty unless usage is mixed."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)


class Trip(models.Model):
    bike = models.ForeignKey(Bike, on_delete=models.CASCADE, related_name="trips")
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField()
    odo_start = models.DecimalField(max_digits=10, decimal_places=1)
    odo_end = models.DecimalField(max_digits=10, decimal_places=1)
    distance_km = models.DecimalField(max_digits=10, decimal_places=2)
    usage_type = models.CharField(
        max_length=16,
        choices=UsageType.choices,
        default=UsageType.PERSONAL,
    )
    business_percent = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    notes = models.TextField(blank=True)
    location_from = models.CharField(max_length=500, blank=True)
    location_to = models.CharField(max_length=500, blank=True)
    from_lat = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    from_lng = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    to_lat = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    to_lng = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    fare_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Gross fare earned on this trip (KES).",
    )
    platform_fee = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
    )
    delivery_platform = models.CharField(
        max_length=16,
        choices=DeliveryPlatform.choices,
        default=DeliveryPlatform.SAVITOK,
        blank=True,
        help_text="Business employer; Bolt earnings are pasted manually.",
    )
    delivery_category = models.CharField(
        max_length=16,
        choices=DeliveryRateCategory.choices,
        default=DeliveryRateCategory.STANDARD,
        blank=True,
        help_text="Savitok rate card category for business deliveries.",
    )
    back_to_base = models.BooleanField(
        default=False,
        help_text="Trip includes return to base; pay uses billing_distance_km only.",
    )
    billing_distance_km = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Km used for Savitok rate (paid delivery leg only).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-started_at"]

    @property
    def trip_income_net(self) -> Decimal | None:
        if self.fare_amount is None:
            return None
        fee = self.platform_fee or Decimal("0")
        return self.fare_amount - fee

    def clean(self):
        if self.usage_type == UsageType.MIXED:
            if self.business_percent is None:
                raise ValidationError(
                    {"business_percent": "Required when usage is mixed."}
                )
        elif self.business_percent is not None:
            raise ValidationError(
                {"business_percent": "Must be empty unless usage is mixed."}
            )
        if self.odo_end < self.odo_start:
            raise ValidationError({"odo_end": "Must be >= start odometer."})
        if self.fare_amount is not None:
            fee = self.platform_fee or Decimal("0")
            if self.fare_amount < fee:
                raise ValidationError(
                    {"platform_fee": "Cannot exceed fare amount."}
                )
        else:
            if self.platform_fee:
                raise ValidationError(
                    {"fare_amount": "Required when platform fee is set."}
                )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)


class Expense(models.Model):
    bike = models.ForeignKey(Bike, on_delete=models.CASCADE, related_name="expenses")
    category = models.CharField(max_length=32, choices=ExpenseCategory.choices)
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    currency = models.CharField(max_length=3, default="KES")
    spent_at = models.DateTimeField()
    usage_type = models.CharField(
        max_length=16,
        choices=UsageType.choices,
        default=UsageType.PERSONAL,
    )
    business_percent = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    description = models.CharField(max_length=500, blank=True)
    odometer_at_expense = models.DecimalField(
        max_digits=10,
        decimal_places=1,
        null=True,
        blank=True,
    )
    fuel_liters = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Liters filled; use for fuel expenses to track consumption.",
    )
    is_full_tank = models.BooleanField(
        default=False,
        help_text="Top up to full: liters bought = tank capacity minus current level.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-spent_at"]

    def clean(self):
        if self.usage_type == UsageType.MIXED:
            if self.business_percent is None:
                raise ValidationError(
                    {"business_percent": "Required when usage is mixed."}
                )
        elif self.business_percent is not None:
            raise ValidationError(
                {"business_percent": "Must be empty unless usage is mixed."}
            )
        if self.category == ExpenseCategory.FUEL:
            if self.is_full_tank:
                cap = self.bike.fuel_tank_capacity_liters()
                if cap is None:
                    raise ValidationError(
                        {
                            "is_full_tank": "Set main and/or reserve tank size on the bike first."
                        }
                    )
                from .bike_sync import top_up_liters_for_full_tank

                top_up = top_up_liters_for_full_tank(self.bike)
                if top_up is None or top_up <= 0:
                    raise ValidationError(
                        {
                            "is_full_tank": (
                                "Tank is already full or tank size is not set on the bike."
                            )
                        }
                    )
                self.fuel_liters = top_up
            elif self.fuel_liters is None:
                raise ValidationError(
                    {"fuel_liters": "Enter liters for fuel expenses."}
                )
        else:
            if self.fuel_liters is not None:
                raise ValidationError(
                    {"fuel_liters": "Only set for fuel expenses."}
                )
            if self.is_full_tank:
                raise ValidationError(
                    {"is_full_tank": "Only for fuel expenses."}
                )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)


class IncomeEntry(models.Model):
    bike = models.ForeignKey(Bike, on_delete=models.CASCADE, related_name="income_entries")
    earned_at = models.DateTimeField()
    gross_fare = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    platform_fee = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0"),
        validators=[MinValueValidator(Decimal("0"))],
    )
    net_income = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    source_note = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-earned_at"]
        verbose_name_plural = "income entries"

    def clean(self):
        self.net_income = self.gross_fare - self.platform_fee
        if self.net_income < 0:
            raise ValidationError({"platform_fee": "Cannot exceed gross fare."})

    def save(self, *args, **kwargs):
        self.net_income = self.gross_fare - self.platform_fee
        self.full_clean()
        super().save(*args, **kwargs)
