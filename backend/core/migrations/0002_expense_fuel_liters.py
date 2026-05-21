# Generated manually for Macike Motohub

import django.core.validators
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="expense",
            name="fuel_liters",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Liters filled; use for fuel expenses to track consumption.",
                max_digits=8,
                null=True,
                validators=[django.core.validators.MinValueValidator(Decimal("0.01"))],
            ),
        ),
    ]
