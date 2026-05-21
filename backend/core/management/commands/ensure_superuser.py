"""Create or promote a Django superuser (non-interactive)."""

import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = (
        "Ensure a superuser exists. Password from --password or MOTOHUB_ADMIN_PASSWORD."
    )

    def add_arguments(self, parser):
        parser.add_argument("--username", default="macike")
        parser.add_argument("--email", default="")
        parser.add_argument("--password", default="")

    def handle(self, *args, **options):
        password = options["password"] or os.environ.get("MOTOHUB_ADMIN_PASSWORD", "")
        if not password:
            raise CommandError(
                "Set MOTOHUB_ADMIN_PASSWORD or pass --password (min 8 characters)."
            )
        if len(password) < 8:
            raise CommandError("Password must be at least 8 characters.")

        User = get_user_model()
        username = options["username"]
        email = options["email"] or ""

        user, created = User.objects.get_or_create(
            username=username,
            defaults={"email": email, "is_staff": True, "is_superuser": True},
        )
        user.email = email or user.email
        user.is_staff = True
        user.is_superuser = True
        user.set_password(password)
        user.save()

        verb = "Created" if created else "Updated"
        self.stdout.write(
            self.style.SUCCESS(f"{verb} superuser {username!r} (Django admin access).")
        )
