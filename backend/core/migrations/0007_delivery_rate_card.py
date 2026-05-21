from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0006_bike_fuel_kmpl"),
    ]

    operations = [
        migrations.AddField(
            model_name="bike",
            name="delivery_vehicle_type",
            field=models.CharField(
                choices=[("MOTORBIKE", "Motorbike"), ("CYCLIST", "Cyclist")],
                default="MOTORBIKE",
                help_text="Savitok rate card: motorbike vs cyclist pay bands.",
                max_length=16,
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="back_to_base",
            field=models.BooleanField(
                default=False,
                help_text="Return to restaurant/base — billing distance ×2 for pay.",
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="billing_distance_km",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Km used for Savitok rate (may be 2× trip km if back to base).",
                max_digits=10,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name="trip",
            name="delivery_category",
            field=models.CharField(
                blank=True,
                choices=[
                    ("STANDARD", "Standard (by distance)"),
                    ("OVERNIGHT", "Overnight"),
                    ("RECOVERY", "Recovery"),
                    ("ECONOMY", "Economy"),
                    ("SWYFT_7KM", "Swyft 7 km"),
                ],
                default="STANDARD",
                help_text="Savitok rate card category for business deliveries.",
                max_length=16,
            ),
        ),
    ]
