from rest_framework import serializers
from .models import (
    Edital,
    DataImportante,
    Topico,
    CronogramaEstudo,
    SessaoEstudo,
    Questao,
    QuestaoExterna,
)


class DataImportanteSerializer(serializers.ModelSerializer):
    class Meta:
        model = DataImportante
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]


class TopicoSerializer(serializers.ModelSerializer):
    total_questoes = serializers.SerializerMethodField()

    class Meta:
        model = Topico
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]

    def get_total_questoes(self, obj):
        return obj.questoes.count()


class SessaoEstudoSerializer(serializers.ModelSerializer):
    topico_nome = serializers.CharField(source="topico.assunto", read_only=True)
    topico_disciplina = serializers.CharField(source="topico.disciplina", read_only=True)

    class Meta:
        model = SessaoEstudo
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]


class CronogramaEstudoSerializer(serializers.ModelSerializer):
    sessoes = SessaoEstudoSerializer(many=True, read_only=True)
    progresso = serializers.SerializerMethodField()

    class Meta:
        model = CronogramaEstudo
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]

    def get_progresso(self, obj):
        total = obj.sessoes.count()
        if total == 0:
            return 0
        concluidas = obj.sessoes.filter(concluida=True).count()
        return round((concluidas / total) * 100, 1)


class QuestaoSerializer(serializers.ModelSerializer):
    topico_nome = serializers.CharField(source="topico.assunto", read_only=True)

    class Meta:
        model = Questao
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]


class QuestaoExternaSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestaoExterna
        fields = "__all__"
        read_only_fields = ["id", "criado_em"]


class EditalListSerializer(serializers.ModelSerializer):
    total_topicos = serializers.SerializerMethodField()
    total_datas = serializers.SerializerMethodField()
    progresso = serializers.SerializerMethodField()

    class Meta:
        model = Edital
        fields = [
            "id", "titulo", "orgao", "banca", "status",
            "total_topicos", "total_datas", "progresso",
            "criado_em", "atualizado_em",
        ]
        read_only_fields = ["id", "criado_em", "atualizado_em"]

    def get_total_topicos(self, obj):
        return obj.topicos.count()

    def get_total_datas(self, obj):
        return obj.datas_importantes.count()

    def get_progresso(self, obj):
        topicos = obj.topicos.all()
        if not topicos.exists():
            return 0
        total = sum(t.porcentagem_concluida for t in topicos)
        return round(total / topicos.count(), 1)


class EditalDetailSerializer(serializers.ModelSerializer):
    datas_importantes = DataImportanteSerializer(many=True, read_only=True)
    topicos = TopicoSerializer(many=True, read_only=True)
    cronogramas = CronogramaEstudoSerializer(many=True, read_only=True)

    class Meta:
        model = Edital
        fields = "__all__"
        read_only_fields = ["id", "criado_em", "atualizado_em", "texto_extraido", "resumo_ia", "status"]
