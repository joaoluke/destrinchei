import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from PyPDF2 import PdfReader

from .models import (
    Edital,
    DataImportante,
    Topico,
    CronogramaEstudo,
    SessaoEstudo,
    Questao,
    QuestaoExterna,
)
from .serializers import (
    EditalListSerializer,
    EditalDetailSerializer,
    TopicoSerializer,
    CronogramaEstudoSerializer,
    SessaoEstudoSerializer,
    QuestaoSerializer,
    QuestaoExternaSerializer,
    DataImportanteSerializer,
)
from .ai_service import processar_edital_com_ia, gerar_questoes_com_ia

logger = logging.getLogger(__name__)


class EditalViewSet(viewsets.ModelViewSet):
    """ViewSet para CRUD de editais."""

    queryset = Edital.objects.all()
    parser_classes = [MultiPartParser, FormParser, JSONParser]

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

        # Se não possui texto extraído, preenche com um texto padrão de demonstração
        if not edital.texto_extraido:
            edital.texto_extraido = f"Edital de Concurso Público para {edital.titulo} - Banca {edital.banca} - Órgão {edital.orgao}"
            edital.save()

        edital.status = Edital.Status.PROCESSANDO
        edital.save()

        # Extrair configurações personalizadas de IA vindas do frontend
        provider = request.data.get("ai_provider")
        api_key = request.data.get("ai_api_key")
        model = request.data.get("ai_model")

        try:
            resultado = processar_edital_com_ia(
                texto_edital=edital.texto_extraido,
                provider=provider,
                api_key=api_key,
                model=model
            )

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
            topicos_criados = []
            for topico_info in resultado.get("topicos", []):
                t = Topico.objects.create(
                    edital=edital,
                    disciplina=topico_info.get("disciplina", ""),
                    assunto=topico_info.get("assunto", ""),
                    detalhes=topico_info.get("detalhes", ""),
                    prioridade=topico_info.get("prioridade", "media"),
                    peso=topico_info.get("peso", 1.0),
                )
                topicos_criados.append(t)

            # Criar cronograma automático de estudos
            from datetime import date, timedelta
            import datetime

            # Definir data final padrão: 90 dias ou a data da prova
            data_inicio = date.today()
            data_fim = data_inicio + timedelta(days=90)

            for data_info in resultado.get("datas_importantes", []):
                desc_lower = data_info.get("descricao", "").lower()
                if any(k in desc_lower for k in ["prova", "exame", "aplicação", "aplicacao"]):
                    d_val = data_info.get("data")
                    if d_val:
                        try:
                            if isinstance(d_val, str):
                                d_val = datetime.datetime.strptime(d_val, "%Y-%m-%d").date()
                            if d_val > data_inicio:
                                data_fim = d_val
                                break
                        except Exception:
                            pass

            cronograma = CronogramaEstudo.objects.create(
                edital=edital,
                titulo=f"Cronograma Oficial - {edital.titulo}",
                data_inicio=data_inicio,
                data_fim=data_fim,
                horas_diarias=4.0
            )

            # Distribuir os tópicos no cronograma
            if topicos_criados:
                # Priorizar alta > media > baixa
                prioridade_map = {"alta": 0, "media": 1, "baixa": 2}
                topicos_criados.sort(key=lambda t: (prioridade_map.get(t.prioridade, 1), -t.peso))

                total_dias = (data_fim - data_inicio).days
                if total_dias <= 0:
                    total_dias = 60
                    data_fim = data_inicio + timedelta(days=60)
                    cronograma.data_fim = data_fim
                    cronograma.save()

                current_date = data_inicio
                topico_index = 0

                # Gerar sessões (por exemplo, 2 sessões de 120 minutos por dia)
                for _ in range(total_dias + 1):
                    for _ in range(2):
                        t_atual = topicos_criados[topico_index % len(topicos_criados)]
                        SessaoEstudo.objects.create(
                            cronograma=cronograma,
                            topico=t_atual,
                            data=current_date,
                            duracao_minutos=120,
                            concluida=False
                        )
                        topico_index += 1
                    current_date += timedelta(days=1)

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

        # Extrair configurações personalizadas de IA vindas do frontend
        provider = request.data.get("ai_provider")
        api_key = request.data.get("ai_api_key")
        model = request.data.get("ai_model")

        try:
            questoes_data = gerar_questoes_com_ia(
                topico=f"{topico.disciplina} - {topico.assunto}: {topico.detalhes}",
                banca=edital.banca,
                tipo=tipo,
                quantidade=quantidade,
                provider=provider,
                api_key=api_key,
                model=model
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
        queryset = Topico.objects.all()
        # Filtro de rota aninhada
        edital_id = self.kwargs.get("edital_pk")
        if edital_id:
            return queryset.filter(edital_id=edital_id)
        
        # Filtro por query parameter (ex: ?edital_pk=... ou ?edital=...)
        edital_query = self.request.query_params.get("edital_pk") or self.request.query_params.get("edital")
        if edital_query:
            queryset = queryset.filter(edital_id=edital_query)
            
        return queryset


class QuestaoViewSet(viewsets.ModelViewSet):
    """ViewSet para questões."""
    serializer_class = QuestaoSerializer

    def get_queryset(self):
        queryset = Questao.objects.all()
        topico_id = self.request.query_params.get("topico")
        if topico_id:
            queryset = queryset.filter(topico_id=topico_id)
        return queryset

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


def sincronizar_datas_cronograma(edital):
    from datetime import date, timedelta
    import datetime
    
    # 1. Buscar ou criar o cronograma
    cronograma = edital.cronogramas.first()
    if not cronograma:
        cronograma = CronogramaEstudo.objects.create(
            edital=edital,
            titulo=f"Cronograma Oficial - {edital.titulo}",
            data_inicio=date.today(),
            data_fim=date.today() + timedelta(days=90),
            horas_diarias=4.0
        )
    
    # 2. Buscar a data da prova
    data_inicio = cronograma.data_inicio
    data_fim = data_inicio + timedelta(days=90)
    
    for data_info in edital.datas_importantes.all():
        desc_lower = data_info.descricao.lower()
        if any(k in desc_lower for k in ["prova", "exame", "aplicação", "aplicacao"]):
            if data_info.data:
                data_fim = data_info.data
                break
                
    if data_fim <= data_inicio:
        data_fim = data_inicio + timedelta(days=60)
        
    cronograma.data_fim = data_fim
    cronograma.save()
    
    # 3. Redistribuir sessões futuras
    topicos = list(edital.topicos.all())
    if not topicos:
        return
        
    # Ordenar tópicos por prioridade (alta > media > baixa) e peso
    prioridade_map = {"alta": 0, "media": 1, "baixa": 2}
    topicos.sort(key=lambda t: (prioridade_map.get(t.prioridade, 1), -t.peso))
    
    hoje = date.today()
    
    # Deletar sessões futuras não concluídas
    SessaoEstudo.objects.filter(
        cronograma=cronograma,
        data__gte=hoje,
        concluida=False
    ).delete()
    
    # Determinar a partir de qual data gerar
    data_geracao = max(hoje, data_inicio)
    
    total_dias = (data_fim - data_geracao).days
    if total_dias >= 0:
        current_date = data_geracao
        topico_index = 0
        
        # Gerar sessões para os dias restantes
        for _ in range(total_dias + 1):
            sessoes_existentes = SessaoEstudo.objects.filter(cronograma=cronograma, data=current_date).count()
            if sessoes_existentes < 2:
                for _ in range(2 - sessoes_existentes):
                    t_atual = topicos[topico_index % len(topicos)]
                    SessaoEstudo.objects.create(
                        cronograma=cronograma,
                        topico=t_atual,
                        data=current_date,
                        duracao_minutos=120,
                        concluida=False
                    )
                    topico_index += 1
            current_date += timedelta(days=1)


class DataImportanteViewSet(viewsets.ModelViewSet):
    """ViewSet para datas importantes."""
    serializer_class = DataImportanteSerializer
    queryset = DataImportante.objects.all()

    def get_queryset(self):
        queryset = DataImportante.objects.all()
        edital_id = self.request.query_params.get("edital") or self.request.query_params.get("edital_pk")
        if edital_id:
            queryset = queryset.filter(edital_id=edital_id)
        return queryset

    def perform_create(self, serializer):
        instance = serializer.save()
        sincronizar_datas_cronograma(instance.edital)

    def perform_update(self, serializer):
        instance = serializer.save()
        sincronizar_datas_cronograma(instance.edital)

    def perform_destroy(self, instance):
        edital = instance.edital
        instance.delete()
        sincronizar_datas_cronograma(edital)


class QuestaoExternaViewSet(viewsets.ModelViewSet):
    """ViewSet para questões externas (raspadas do QConcursos)."""

    serializer_class = QuestaoExternaSerializer

    def get_queryset(self):
        qs = QuestaoExterna.objects.all()
        banca = self.request.query_params.get("banca")
        disciplina = self.request.query_params.get("disciplina")
        cargo = self.request.query_params.get("cargo")
        ano = self.request.query_params.get("ano")
        respondida = self.request.query_params.get("respondida")

        if banca:
            qs = qs.filter(banca__icontains=banca)
        if disciplina:
            qs = qs.filter(disciplina__icontains=disciplina)
        if cargo:
            qs = qs.filter(cargo__icontains=cargo)
        if ano:
            qs = qs.filter(ano=ano)
        if respondida is not None:
            qs = qs.filter(respondida=respondida.lower() == "true")
        return qs

    @action(detail=True, methods=["post"])
    def responder(self, request, pk=None):
        """Registra resposta do usuário para uma questão externa."""
        questao = self.get_object()
        resposta = request.data.get("resposta", "").strip().upper()

        questao.respondida = True
        questao.acertou = (
            resposta == questao.gabarito.strip().upper() if questao.gabarito else None
        )
        questao.save()

        return Response({
            "acertou": questao.acertou,
            "gabarito": questao.gabarito,
        })


@api_view(["POST"])
def disparar_scraping(request):
    """
    Dispara scraping de questões do QConcursos como tarefa Celery.

    Body:
        {
          "filtros": {
            "discipline_ids": [9],
            "examining_board_ids": [61, 73],
            "job_ids": [840, 8064, 9154]
          },
          "max_paginas": 5,
          "cargo": "Guarda Civil Municipal",
          "ano": null,
          "email": "...",    // opcional, usa QCONCURSOS_EMAIL do .env
          "senha": "..."     // opcional, usa QCONCURSOS_SENHA do .env
        }
    """
    from .tasks import tarefa_raspar_questoes

    filtros = request.data.get("filtros", {
        "discipline_ids": [9],
        "examining_board_ids": [61, 73],
        "job_ids": [840, 8064, 9154],
    })
    max_paginas = int(request.data.get("max_paginas", 5))
    cargo = request.data.get("cargo", "Guarda Civil Municipal")
    ano = request.data.get("ano")
    email = request.data.get("email")
    senha = request.data.get("senha")

    try:
        task = tarefa_raspar_questoes.delay(
            filtros=filtros,
            max_paginas=max_paginas,
            cargo=cargo,
            ano=ano,
            email=email,
            senha=senha,
        )
        return Response({
            "task_id": task.id,
            "status": "enfileirado",
            "message": f"Scraping iniciado. Acompanhe pelo task_id: {task.id}",
        }, status=status.HTTP_202_ACCEPTED)
    except Exception as e:
        logger.error(f"Erro ao disparar scraping: {e}")
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def status_scraping(request, task_id):
    """Retorna o status de uma tarefa de scraping pelo Celery task_id."""
    from celery.result import AsyncResult
    result = AsyncResult(task_id)

    data = {
        "task_id": task_id,
        "status": result.status,
    }
    if result.successful():
        data["resultado"] = result.result
    elif result.failed():
        data["erro"] = str(result.result)

    return Response(data)


@api_view(["GET"])
def stats_questoes_externas(request):
    """Estatísticas das questões externas por banca e disciplina."""
    from django.db.models import Count

    por_banca = (
        QuestaoExterna.objects
        .values("banca")
        .annotate(total=Count("id"))
        .order_by("-total")
    )
    por_disciplina = (
        QuestaoExterna.objects
        .values("disciplina")
        .annotate(total=Count("id"))
        .order_by("-total")
    )
    total = QuestaoExterna.objects.count()
    respondidas = QuestaoExterna.objects.filter(respondida=True).count()
    acertadas = QuestaoExterna.objects.filter(acertou=True).count()

    return Response({
        "total": total,
        "respondidas": respondidas,
        "acertadas": acertadas,
        "taxa_acerto": round(acertadas / respondidas * 100, 1) if respondidas else 0,
        "por_banca": list(por_banca),
        "por_disciplina": list(por_disciplina),
    })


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
