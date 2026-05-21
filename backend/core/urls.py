from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    ActivityView,
    BikeViewSet,
    DailyDistanceViewSet,
    DashboardView,
    DeliveryRateView,
    ExpenseViewSet,
    GeocodeView,
    RouteDistanceView,
    IncomeEntryViewSet,
    MeView,
    RegisterView,
    TripViewSet,
)

router = DefaultRouter()
router.register("bikes", BikeViewSet, basename="bike")
router.register("trips", TripViewSet, basename="trip")
router.register("expenses", ExpenseViewSet, basename="expense")
router.register("income", IncomeEntryViewSet, basename="income")
router.register("daily-km", DailyDistanceViewSet, basename="daily-km")

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/token/", TokenObtainPairView.as_view(), name="token_obtain"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path("activity/", ActivityView.as_view(), name="activity"),
    path("geocode/", GeocodeView.as_view(), name="geocode"),
    path("route-distance/", RouteDistanceView.as_view(), name="route-distance"),
    path("delivery-rate/", DeliveryRateView.as_view(), name="delivery-rate"),
    path("", include(router.urls)),
]
