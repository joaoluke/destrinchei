from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r"editais", views.EditalViewSet, basename="edital")
router.register(r"topicos", views.TopicoViewSet, basename="topico")
router.register(r"questoes", views.QuestaoViewSet, basename="questao")
router.register(r"questoes-externas", views.QuestaoExternaViewSet, basename="questao-externa")
router.register(r"cronogramas", views.CronogramaViewSet, basename="cronograma")
router.register(r"sessoes", views.SessaoEstudoViewSet, basename="sessao")
router.register(r"datas-importantes", views.DataImportanteViewSet, basename="data-importante")

urlpatterns = [
    path("", include(router.urls)),
    path("health/", views.health_check, name="health-check"),
    path("dashboard/stats/", views.dashboard_stats, name="dashboard-stats"),
    path("scraping/disparar/", views.disparar_scraping, name="disparar-scraping"),
    path("scraping/status/<str:task_id>/", views.status_scraping, name="status-scraping"),
    path("questoes-externas/stats/", views.stats_questoes_externas, name="stats-questoes-externas"),
]
