# Generated manually for Macike Motohub

import django.core.validators
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0004_service_per_bike_daily_distance"),
    ]

    operations = [
        migrations.AddField(
            model_name="trip",
            name="location_from",
            field=models.CharField(blank=True, max_length=500),
        ),
        migrations.AddField(
            model_name="trip",
            name="location_to",
            field=models.CharField(blank=True, max_length=500),
        ),
        migrations.AddField(
            model_name="trip",
            name="from_lat",
            field=models.DecimalField(
                blank=True, decimal_places=6, max_digits=9, null=True
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="from_lng",
            field=models.DecimalField(
                blank=True, decimal_places=6, max_digits=9, null=True
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="to_lat",
            field=models.DecimalField(
                blank=True, decimal_places=6, max_digits=9, null=True
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="to_lng",
            field=models.DecimalField(
                blank=True, decimal_places=6, max_digits=9, null=True
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="fare_amount",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Gross fare earned on this trip (KES).",
                max_digits=12,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0"))],
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="platform_fee",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                max_digits=12,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0"))],
            ),
        ),
    ]
