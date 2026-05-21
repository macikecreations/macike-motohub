# Generated manually for Macike Motohub

import django.core.validators
from decimal import Decimal
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0003_bike_fuel_tank_expense_full_tank_kes"),
    ]

    operations = [
        migrations.AddField(
            model_name="bike",
            name="service_alert_before_km",
            field=models.PositiveIntegerField(
                blank=True,
                help_text="Warn when this many km remain before next service (e.g. 300).",
                null=True,
            ),
        ),
        migrations.AlterField(
            model_name="bike",
            name="service_interval_km",
            field=models.PositiveIntegerField(
                blank=True,
                help_text="Km between services for this bike only (e.g. 2200, 3000).",
                null=True,
            ),
        ),
        migrations.CreateModel(
            name="DailyDistance",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("log_date", models.DateField()),
                (
                    "distance_km",
                    models.DecimalField(
                        decimal_places=2,
                        max_digits=10,
                        validators=[
                            django.core.validators.MinValueValidator(Decimal("0.01"))
                        ],
                    ),
                ),
                (
                    "usage_type",
                    models.CharField(
                        choices=[
                            ("PERSONAL", "Personal"),
                            ("BUSINESS", "Business"),
                            ("MIXED", "Mixed"),
                        ],
                        default="PERSONAL",
                        max_length=16,
                    ),
                ),
                (
                    "business_percent",
                    models.PositiveSmallIntegerField(
                        blank=True,
                        null=True,
                        validators=[
                            django.core.validators.MinValueValidator(0),
                            django.core.validators.MaxValueValidator(100),
                        ],
                    ),
                ),
                (
                    "odometer_end",
                    models.DecimalField(
                        blank=True,
                        decimal_places=1,
                        help_text="Optional end odometer for the day.",
                        max_digits=10,
                        null=True,
                    ),
                ),
                ("notes", models.CharField(blank=True, max_length=500)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "bike",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="daily_distances",
                        to="core.bike",
                    ),
                ),
            ],
            options={
                "ordering": ["-log_date"],
            },
        ),
        migrations.AddConstraint(
            model_name="dailydistance",
            constraint=models.UniqueConstraint(
                fields=("bike", "log_date"),
                name="unique_daily_distance_per_bike_date",
            ),
        ),
    ]
