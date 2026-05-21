from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0007_delivery_rate_card"),
    ]

    operations = [
        migrations.AddField(
            model_name="trip",
            name="delivery_platform",
            field=models.CharField(
                blank=True,
                choices=[
                    ("SAVITOK", "Savitok"),
                    ("BOLT", "Bolt Food"),
                ],
                default="SAVITOK",
                help_text="Business delivery employer; Bolt pay is entered manually.",
                max_length=16,
            ),
        ),
    ]
