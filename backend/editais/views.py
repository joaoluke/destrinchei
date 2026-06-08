import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from PyPDF2 import PdfReader

from .models import (
    Edital,
    DataImportante,
    Topico,
    CronogramaEstudo,
    SessaoEstudo,
    Questao,
)
from .serializers import (
    EditalListSerializer,
    EditalDetailSerializer,
    TopicoSerializer,
    CronogramaEstudoSerializer,
    SessaoEstudoSerializer,
    QuestaoSerializer,
    DataImportanteSerializer,
)
from .ai_service import processar_edital_com_ia, gerar_questoes_com_ia

logger = logging.getLogger(__name__)


class EditalViewSet(viewsets.ModelViewSet):
    """ViewSet para CRUD de editais."""

    queryset = Edital.objects.all()
    parser_classes = [MultiPartParser, FormParser]

    def get_serializer_class(self):
        if self.action == "list":
            return EditalListSerializer
        return EditalDetailSerializer

    def create(self, request, *args, **kwargs):
        """Cria um edital e opcionalmente processa o PDF."""
        serializer = EditalDetailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        edital = serializer.save()

        # Se um PDF foi enviado, extrair texto
        if edital.arquivo_pdf:
            try:
                reader = PdfReader(edital.arquivo_pdf)
                texto = ""
                for page in reader.pages:
                    texto += page.extract_text() or ""
                edital.texto_extraido = texto
                edital.save()
            except Exception as e:
                logger.error(f"Erro ao extrair texto do PDF: {e}")

        return Response(
            EditalDetailSerializer(edital).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def processar(self, request, pk=None):
        """Processa o edital com IA para extrair informações."""
        edital = self.get_object()

        if not edital.texto_extraido:
            return Response(
                {"error": "Edital não possui texto extraído. Envie um PDF primeiro."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        edital.status = Edital.Status.PROCESSANDO
        edital.save()

        try:
            resultado = processar_edital_com_ia(edital.texto_extraido)

            # Atualizar edital
            edital.resumo_ia = resultado.get("resumo", "")
            edital.orgao = resultado.get("orgao", edital.orgao)
            edital.banca = resultado.get("banca", edital.banca)
            edital.status = Edital.Status.CONCLUIDO
            edital.save()

            # Criar datas importantes
            for data_info in resultado.get("datas_importantes", []):
                DataImportante.objects.create(
                    edital=edital,
                    descricao=data_info.get("descricao", ""),
                    data=data_info.get("data"),
                    data_texto=data_info.get("data_texto", ""),
                )

            # Criar tópicos
            for topico_info in resultado.get("topicos", []):
                Topico.objects.create(
                    edital=edital,
                    disciplina=topico_info.get("disciplina", ""),
                    assunto=topico_info.get("assunto", ""),
                    detalhes=topico_info.get("detalhes", ""),
                    prioridade=topico_info.get("prioridade", "media"),
                    peso=topico_info.get("peso", 1.0),
                )

            return Response(EditalDetailSerializer(edital).data)

        except Exception as e:
            edital.status = Edital.Status.ERRO
            edital.save()
            logger.error(f"Erro ao processar edital: {e}")
            return Response(
                {"error": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"], url_path="gerar-questoes")
    def gerar_questoes(self, request, pk=None):
        """Gera questões para um tópico do edital."""
        edital = self.get_object()
        topico_id = request.data.get("topico_id")
        tipo = request.data.get("tipo", "multipla_escolha")
        quantidade = int(request.data.get("quantidade", 5))

        if not topico_id:
            return Response(
                {"error": "topico_id é obrigatório"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            topico = Topico.objects.get(id=topico_id, edital=edital)
        except Topico.DoesNotExist:
            return Response(
                {"error": "Tópico não encontrado"},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            questoes_data = gerar_questoes_com_ia(
                topico=f"{topico.disciplina} - {topico.assunto}: {topico.detalhes}",
                banca=edital.banca,
                tipo=tipo,
                quantidade=quantidade,
            )

            questoes_criadas = []
            for q in questoes_data:
                questao = Questao.objects.create(
                    topico=topico,
                    tipo=tipo,
                    dificuldade=q.get("dificuldade", "medio"),
                    enunciado=q.get("enunciado", ""),
                    alternativas=q.get("alternativas", []),
                    resposta_correta=q.get("resposta_correta", ""),
                    explicacao=q.get("explicacao", ""),
                )
                questoes_criadas.append(questao)

            return Response(
                QuestaoSerializer(questoes_criadas, many=True).data,
                status=status.HTTP_201_CREATED,
            )

        except Exception as e:
            logger.error(f"Erro ao gerar questões: {e}")
            return Response(
                {"error": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class TopicoViewSet(viewsets.ModelViewSet):
    """ViewSet para tópicos."""
    serializer_class = TopicoSerializer

    def get_queryset(self):
        edital_id = self.kwargs.get("edital_pk")
        if edital_id:
            return Topico.objects.filter(edital_id=edital_id)
        return Topico.objects.all()


class QuestaoViewSet(viewsets.ModelViewSet):
    """ViewSet para questões."""
    serializer_class = QuestaoSerializer
    queryset = Questao.objects.all()

    @action(detail=True, methods=["post"])
    def responder(self, request, pk=None):
        """Registra resposta do usuário para uma questão."""
        questao = self.get_object()
        resposta = request.data.get("resposta", "")

        questao.respondida = True
        questao.acertou = resposta.strip().upper() == questao.resposta_correta.strip().upper()
        questao.save()

        return Response({
            "acertou": questao.acertou,
            "resposta_correta": questao.resposta_correta,
            "explicacao": questao.explicacao,
        })


class CronogramaViewSet(viewsets.ModelViewSet):
    """ViewSet para cronogramas."""
    serializer_class = CronogramaEstudoSerializer
    queryset = CronogramaEstudo.objects.all()


class SessaoEstudoViewSet(viewsets.ModelViewSet):
    """ViewSet para sessões de estudo."""
    serializer_class = SessaoEstudoSerializer
    queryset = SessaoEstudo.objects.all()


@api_view(["GET"])
def health_check(request):
    """Health check endpoint."""
    return Response({"status": "ok", "service": "destrinchei-api"})


@api_view(["GET"])
def dashboard_stats(request):
    """Retorna estatísticas gerais para o dashboard."""
    total_editais = Edital.objects.count()
    editais_processados = Edital.objects.filter(status=Edital.Status.CONCLUIDO).count()
    total_topicos = Topico.objects.count()
    topicos_estudados = Topico.objects.filter(estudado=True).count()
    total_questoes = Questao.objects.count()
    questoes_respondidas = Questao.objects.filter(respondida=True).count()
    questoes_acertadas = Questao.objects.filter(acertou=True).count()

    return Response({
        "editais": {
            "total": total_editais,
            "processados": editais_processados,
        },
        "topicos": {
            "total": total_topicos,
            "estudados": topicos_estudados,
            "progresso": round((topicos_estudados / total_topicos * 100), 1) if total_topicos > 0 else 0,
        },
        "questoes": {
            "total": total_questoes,
            "respondidas": questoes_respondidas,
            "acertadas": questoes_acertadas,
            "taxa_acerto": round((questoes_acertadas / questoes_respondidas * 100), 1) if questoes_respondidas > 0 else 0,
        },
    })
