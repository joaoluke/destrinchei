from django.contrib import admin
from .models import (
    Edital,
    DataImportante,
    Topico,
    CronogramaEstudo,
    SessaoEstudo,
    Questao,
)


class DataImportanteInline(admin.TabularInline):
    model = DataImportante
    extra = 0


class TopicoInline(admin.TabularInline):
    model = Topico
    extra = 0
    fields = ["disciplina", "assunto", "prioridade", "peso", "estudado", "porcentagem_concluida"]


@admin.register(Edital)
class EditalAdmin(admin.ModelAdmin):
    list_display = ["titulo", "orgao", "banca", "status", "criado_em"]
    list_filter = ["status", "banca"]
    search_fields = ["titulo", "orgao"]
    inlines = [DataImportanteInline, TopicoInline]


@admin.register(Topico)
class TopicoAdmin(admin.ModelAdmin):
    list_display = ["disciplina", "assunto", "prioridade", "estudado", "porcentagem_concluida"]
    list_filter = ["prioridade", "estudado", "edital"]


@admin.register(Questao)
class QuestaoAdmin(admin.ModelAdmin):
    list_display = ["enunciado_curto", "tipo", "dificuldade", "respondida", "acertou"]
    list_filter = ["tipo", "dificuldade", "respondida", "acertou"]

    def enunciado_curto(self, obj):
        return obj.enunciado[:80] + "..." if len(obj.enunciado) > 80 else obj.enunciado
    enunciado_curto.short_description = "Enunciado"


@admin.register(CronogramaEstudo)
class CronogramaAdmin(admin.ModelAdmin):
    list_display = ["titulo", "edital", "data_inicio", "data_fim", "horas_diarias"]
