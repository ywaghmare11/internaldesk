from django.urls import path
from . import views

urlpatterns = [
    path('tickets/', views.TicketReportListView.as_view(), name='report-tickets'),
    path('tickets/export/', views.TicketCSVExportView.as_view(), name='report-export'),
    path('dashboard/', views.DashboardStatsView.as_view(), name='dashboard-stats'),
]