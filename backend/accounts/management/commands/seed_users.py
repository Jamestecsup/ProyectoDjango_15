"""Create the two demo users without keeping passwords in the repository.

Passwords come from environment variables so the source code never contains
credentials. If a password is missing, a random one is generated and printed
once; copy it before closing the terminal.
"""

import os
import secrets

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

User = get_user_model()

USER_SLOTS = (1, 2)


class Command(BaseCommand):
    help = "Creates the two lab test users from LAB_USER<n>_* environment variables."

    def handle(self, *args, **options):
        generated = []
        created = 0

        for slot in USER_SLOTS:
            username = os.environ.get(f"LAB_USER{slot}_USERNAME", "").strip()
            email = os.environ.get(f"LAB_USER{slot}_EMAIL", "").strip()
            password = os.environ.get(f"LAB_USER{slot}_PASSWORD", "")

            if not username:
                raise CommandError(
                    f"LAB_USER{slot}_USERNAME is required. "
                    "Set the environment variables before running this command."
                )

            if not password:
                password = secrets.token_urlsafe(12)
                generated.append((username, password))

            user, was_created = User.objects.get_or_create(
                username=username,
                defaults={"email": email},
            )
            user.email = email or user.email
            user.set_password(password)
            user.save()
            created += int(was_created)

        self.stdout.write(
            self.style.SUCCESS(
                f"Users ready: {created} created, "
                f"{len(USER_SLOTS)} available for the lab."
            )
        )
        for username, password in generated:
            self.stdout.write(
                self.style.WARNING(
                    f"Generated password for {username}: {password} "
                    "(store it outside the repository)"
                )
            )
