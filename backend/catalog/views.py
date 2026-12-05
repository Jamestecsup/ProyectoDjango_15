from rest_framework import viewsets
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer


class IsStaffOrReadOnly(BasePermission):
    """Allow public catalog reads and reserve all catalog writes for staff."""

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or bool(
            request.user and request.user.is_authenticated and request.user.is_staff
        )


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsStaffOrReadOnly]


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [IsStaffOrReadOnly]

    def get_queryset(self):
        queryset = Product.objects.select_related("category").all()
        category_id = self.request.query_params.get("category")
        if category_id and category_id.isdigit():
            queryset = queryset.filter(category_id=category_id)
        return queryset
