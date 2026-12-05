from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework.test import APITestCase

User = get_user_model()


class LoginApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer1",
            email="buyer1@example.com",
            password="test-password-1",
        )

    def test_login_returns_token_and_identity(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"username": "buyer1", "password": "test-password-1"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["user"]["username"], "buyer1")
        self.assertEqual(response.data["user"]["email"], "buyer1@example.com")
        self.assertTrue(response.data["access"])
        self.assertTrue(response.data["refresh"])
        self.assertTrue(AccessToken(response.data["access"]))

    def test_login_with_wrong_password_returns_error_without_token(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"username": "buyer1", "password": "wrong-password"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

    def test_me_requires_authentication(self):
        response = self.client.get(reverse("accounts:me"))

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_returns_identity_with_token(self):
        token = AccessToken.for_user(self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        response = self.client.get(reverse("accounts:me"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["username"], "buyer1")

    def test_access_token_can_be_refreshed(self):
        response = self.client.post(
            reverse("accounts:token_obtain_pair"),
            {"username": "buyer1", "password": "test-password-1"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        refreshed = self.client.post(
            reverse("accounts:token_refresh"),
            {"refresh": response.data["refresh"]},
            format="json",
        )
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        self.assertTrue(refreshed.data["access"])
        self.assertTrue(refreshed.data["refresh"])

        replay = self.client.post(
            reverse("accounts:token_refresh"),
            {"refresh": response.data["refresh"]},
            format="json",
        )
        self.assertEqual(replay.status_code, status.HTTP_401_UNAUTHORIZED)
