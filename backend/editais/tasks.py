import logging
from celery import shared_task
from django.conf import settings

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=2, default_retry_delay=60)
def tarefa_raspar_questoes(
    self,
    filtros: dict,
    max_paginas: int = 5,
    cargo: str = "",
    ano: int | None = None,
    email: str | None = None,
    senha: str | None = None,
):
    """
    Celery task: raspa questões do QConcursos e salva no banco.

    filtros exemplo:
        {
          "discipline_ids": [9],
          "examining_board_ids": [61, 73],
          "job_ids": [840, 8064, 9154]
        }
    """
    from .scraper_service import raspar_questoes_sync
    from .models import QuestaoExterna

    _email = email or getattr(settings, "QCONCURSOS_EMAIL", None)
    _senha = senha or getattr(settings, "QCONCURSOS_SENHA", None)

    logger.info(f"Iniciando scraping QConcursos — filtros={filtros}, max_paginas={max_paginas}")

    try:
        questoes_raw = raspar_questoes_sync(
            filtros=filtros,
            max_paginas=max_paginas,
            email=_email,
            senha=_senha,
            cargo=cargo,
            ano=ano,
        )
    except Exception as exc:
        logger.error(f"Erro no scraping: {exc}")
        raise self.retry(exc=exc)

    salvas = 0
    duplicadas = 0

    for q in questoes_raw:
        questao_id = q.get("questao_id_externo", "")
        fonte = q.get("fonte", "qconcursos")

        # Evitar duplicatas: se tiver id externo usar unique_together
        if questao_id:
            obj, criado = QuestaoExterna.objects.get_or_create(
                fonte=fonte,
                questao_id_externo=questao_id,
                defaults={
                    "url_fonte": q.get("url_fonte", ""),
                    "banca": q.get("banca", ""),
                    "disciplina": q.get("disciplina", ""),
                    "cargo": q.get("cargo", cargo),
                    "concurso": q.get("concurso", ""),
                    "ano": q.get("ano", ano),
                    "tipo": q.get("tipo", "multipla_escolha"),
                    "enunciado": q.get("enunciado", ""),
                    "alternativas": q.get("alternativas", []),
                    "gabarito": q.get("gabarito", ""),
                    "status_scraping": QuestaoExterna.StatusScraping.CONCLUIDO,
                },
            )
            if criado:
                salvas += 1
            else:
                duplicadas += 1
        else:
            # Sem ID externo: evitar duplicata por enunciado
            enunciado = q.get("enunciado", "")
            if not QuestaoExterna.objects.filter(enunciado=enunciado).exists():
                QuestaoExterna.objects.create(
                    fonte=fonte,
                    url_fonte=q.get("url_fonte", ""),
                    banca=q.get("banca", ""),
                    disciplina=q.get("disciplina", ""),
                    cargo=q.get("cargo", cargo),
                    concurso=q.get("concurso", ""),
                    ano=q.get("ano", ano),
                    tipo=q.get("tipo", "multipla_escolha"),
                    enunciado=enunciado,
                    alternativas=q.get("alternativas", []),
                    gabarito=q.get("gabarito", ""),
                    status_scraping=QuestaoExterna.StatusScraping.CONCLUIDO,
                )
                salvas += 1
            else:
                duplicadas += 1

    resultado = {
        "total_raspado": len(questoes_raw),
        "salvas": salvas,
        "duplicadas": duplicadas,
    }
    logger.info(f"Scraping concluído: {resultado}")
    return resultado
