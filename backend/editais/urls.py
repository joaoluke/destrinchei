from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r"editais", views.EditalViewSet, basename="edital")
router.register(r"questoes", views.QuestaoViewSet, basename="questao")
router.register(r"cronogramas", views.CronogramaViewSet, basename="cronograma")
router.register(r"sessoes", views.SessaoEstudoViewSet, basename="sessao")

urlpatterns = [
    path("", include(router.urls)),
    path("health/", views.health_check, name="health-check"),
    path("dashboard/stats/", views.dashboard_stats, name="dashboard-stats"),
]
