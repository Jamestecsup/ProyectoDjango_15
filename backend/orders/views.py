from collections import defaultdict
from decimal import Decimal

from django.db import transaction
from rest_framework import mixins, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from catalog.models import Product

from .models import Order, OrderItem
from .serializers import OrderCreateSerializer, OrderSerializer


class OrderViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Orders are private: every query is scoped to the authenticated user."""

    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .select_related("user")
            .prefetch_related("items__product")
        )

    def create(self, request, *args, **kwargs):
        payload = OrderCreateSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        lines = payload.validated_data["items"]

        requested_quantities = defaultdict(int)
        for line in lines:
            requested_quantities[line["product"]] += line["quantity"]

        with transaction.atomic():
            products = {
                product.id: product
                for product in Product.objects.select_for_update().filter(
                    id__in=requested_quantities
                )
            }
            missing = sorted(set(requested_quantities) - set(products))
            if missing:
                return Response(
                    {"detail": f"Producto no encontrado: {missing}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            for product_id, quantity in requested_quantities.items():
                product = products[product_id]
                if quantity > product.stock:
                    return Response(
                        {
                            "detail": (
                                f"Stock insuficiente para {product.name}. "
                                f"Disponible: {product.stock}, solicitado: {quantity}."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            order = Order.objects.create(user=request.user, total=Decimal("0"))
            total = Decimal("0")
            for line in lines:
                product = products[line["product"]]
                unit_price = product.price
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    quantity=line["quantity"],
                    unit_price=unit_price,
                )
                total += unit_price * line["quantity"]

            for product_id, quantity in requested_quantities.items():
                product = products[product_id]
                product.stock -= quantity
                product.save(update_fields=["stock"])

            order.total = total
            order.save(update_fields=["total"])

        order = self.get_queryset().get(pk=order.pk)
        serializer = self.get_serializer(order)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
