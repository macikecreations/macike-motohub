"""
Remove legacy extra "return to base" trips (fare 0) logged as separate rows.

Before the one-trip-per-delivery fix, return was saved as a second Trip row.
This command deletes those orphans so 3 deliveries show as 3 trips, not 6.

Usage:
  python manage.py cleanup_separate_return_trips --dry-run
  python manage.py cleanup_separate_return_trips
"""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from core.models import Bike, Trip, UsageType


class Command(BaseCommand):
    help = "Delete separate unpaid return-to-base trip rows (old logging format)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="List trips that would be deleted without deleting.",
        )
        parser.add_argument(
            "--bike-id",
            type=int,
            default=None,
            help="Limit to one bike ID.",
        )

    def handle(self, *args, **options):
        dry = options["dry_run"]
        qs = Trip.objects.filter(
            usage_type=UsageType.BUSINESS,
            back_to_base=True,
        ).filter(
            fare_amount__isnull=True,
        ) | Trip.objects.filter(
            usage_type=UsageType.BUSINESS,
            back_to_base=True,
            fare_amount=Decimal("0"),
        )
        qs = qs.distinct().order_by("bike_id", "started_at")
        if options["bike_id"]:
            qs = qs.filter(bike_id=options["bike_id"])

        # Only legacy separate returns (not merged trips with delivery pay on same row)
        orphans = []
        for t in qs:
            notes = (t.notes or "").lower()
            if "return to base" in notes or t.billing_distance_km is None:
                orphans.append(t)

        if not orphans:
            self.stdout.write(self.style.SUCCESS("No separate return trips to remove."))
            return

        self.stdout.write(f"Found {len(orphans)} separate return trip(s):")
        for t in orphans:
            self.stdout.write(
                f"  id={t.id} bike={t.bike_id} {t.started_at.date()} "
                f"odo {t.odo_start}→{t.odo_end} ({t.distance_km} km) notes={t.notes!r}"
            )

        if dry:
            self.stdout.write(self.style.WARNING("Dry run — nothing deleted."))
            return

        bike_ids = {t.bike_id for t in orphans}
        with transaction.atomic():
            for t in orphans:
                t.delete()
            for bike_id in bike_ids:
                bike = Bike.objects.get(pk=bike_id)
                last = (
                    bike.trips.filter(odo_end__isnull=False)
                    .order_by("-ended_at", "-id")
                    .first()
                )
                if last and last.odo_end < bike.odometer_current:
                    bike.odometer_current = last.odo_end
                    bike.save(update_fields=["odometer_current", "updated_at"])

        self.stdout.write(
            self.style.SUCCESS(f"Deleted {len(orphans)} trip(s). Odometer re-synced for bike(s).")
        )
