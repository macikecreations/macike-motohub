# Generated manually for Macike Motohub

import django.core.validators
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0002_expense_fuel_liters"),
    ]

    operations = [
        migrations.AddField(
            model_name="bike",
            name="fuel_tank_main_liters",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Main tank capacity in liters.",
                max_digits=6,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0.01"))],
            ),
        ),
        migrations.AddField(
            model_name="bike",
            name="fuel_tank_reserve_liters",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Reserve tank capacity in liters (e.g. 1.5).",
                max_digits=6,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0"))],
            ),
        ),
        migrations.AddField(
            model_name="bike",
            name="fuel_level_liters",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Estimated fuel currently in tank.",
                max_digits=6,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0"))],
            ),
        ),
        migrations.AddField(
            model_name="expense",
            name="is_full_tank",
            field=models.BooleanField(
                default=False,
                help_text="Full fill: liters set to bike tank capacity and fuel level reset.",
            ),
        ),
        migrations.AlterField(
            model_name="expense",
            name="currency",
            field=models.CharField(default="KES", max_length=3),
        ),
    ]
