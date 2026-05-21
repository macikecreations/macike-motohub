from django.contrib import admin

from .models import Bike, Expense, IncomeEntry, Trip


@admin.register(Bike)
class BikeAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "odometer_current", "updated_at")
    list_filter = ("owner",)


@admin.register(Trip)
class TripAdmin(admin.ModelAdmin):
    list_display = ("bike", "started_at", "distance_km", "usage_type")
    list_filter = ("usage_type", "bike")


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ("bike", "category", "amount", "spent_at", "usage_type")
    list_filter = ("category", "usage_type")


@admin.register(IncomeEntry)
class IncomeEntryAdmin(admin.ModelAdmin):
    list_display = ("bike", "earned_at", "gross_fare", "net_income")
