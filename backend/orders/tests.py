from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from catalog.models import Category, Product

from .models import Order

User = get_user_model()


class OrderApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer1",
            password="test-password-1",
        )
        self.other_user = User.objects.create_user(
            username="buyer2",
            password="test-password-2",
        )
        token = AccessToken.for_user(self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        self.category = Category.objects.create(name="Beverages")
        self.coffee = Product.objects.create(
            name="Coffee",
            price="12.50",
            stock=5,
            category=self.category,
        )
        self.last_unit = Product.objects.create(
            name="Last unit",
            price="3.00",
            stock=1,
            category=self.category,
        )

    def create_order(self, product, quantity):
        return self.client.post(
            reverse("orders:order-list"),
            {"items": [{"product": product.id, "quantity": quantity}]},
            format="json",
        )

    def test_list_requires_authentication(self):
        self.client.credentials()

        response = self.client.get(reverse("orders:order-list"))

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_order_computes_total_and_decrements_stock(self):
        response = self.client.post(
            reverse("orders:order-list"),
            {"items": [{"product": self.coffee.id, "quantity": 2}], "total": "0.01"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["total"], "25.00")
        self.assertNotEqual(response.data["total"], "0.01")
        self.assertEqual(response.data["status"], Order.Status.PENDING)
        self.assertEqual(response.data["items"][0]["unit_price"], "12.50")

        self.coffee.refresh_from_db()
        self.assertEqual(self.coffee.stock, 3)

        order = Order.objects.get(id=response.data["id"])
        self.assertEqual(order.user, self.user)
        self.assertEqual(order.items.count(), 1)
        self.assertEqual(order.items.first().unit_price, Decimal("12.50"))

    def test_quantity_above_stock_is_rejected_without_side_effects(self):
        response = self.create_order(self.coffee, 6)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Stock insuficiente", response.data["detail"])
        self.assertEqual(Order.objects.count(), 0)
        self.coffee.refresh_from_db()
        self.assertEqual(self.coffee.stock, 5)

    def test_second_order_for_the_last_unit_is_rejected(self):
        first = self.create_order(self.last_unit, 1)
        second = self.create_order(self.last_unit, 1)

        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Stock insuficiente", second.data["detail"])

        self.last_unit.refresh_from_db()
        self.assertEqual(self.last_unit.stock, 0)
        self.assertEqual(Order.objects.count(), 1)

    def test_orders_are_scoped_to_the_authenticated_user(self):
        other_order = Order.objects.create(user=self.other_user, total="1.00")

        listing = self.client.get(reverse("orders:order-list"))
        detail = self.client.get(
            reverse("orders:order-detail", args=[other_order.id])
        )

        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        self.assertEqual(listing.data, [])
        self.assertEqual(detail.status_code, status.HTTP_404_NOT_FOUND)
