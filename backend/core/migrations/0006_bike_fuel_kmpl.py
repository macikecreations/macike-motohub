from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0005_trip_locations_income"),
    ]

    operations = [
        migrations.AddField(
            model_name="bike",
            name="fuel_kmpl_normal",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Typical fuel economy in km/L (e.g. 42 for normal riding).",
                max_digits=6,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name="bike",
            name="fuel_kmpl_hard",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Hard riding / worst case km/L (e.g. 35).",
                max_digits=6,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name="bike",
            name="fuel_kmpl_eco",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Conservative / best case km/L (e.g. 55).",
                max_digits=6,
                null=True,
            ),
        ),
    ]
