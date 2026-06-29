import json
import logging
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Raspa questões do QConcursos e salva no banco de dados."

    def add_arguments(self, parser):
        parser.add_argument(
            "--discipline-ids",
            nargs="+",
            type=int,
            default=[9],
            metavar="ID",
            help="IDs das disciplinas (ex: 9 para Direito Penal)",
        )
        parser.add_argument(
            "--board-ids",
            nargs="+",
            type=int,
            default=[61, 73],
            metavar="ID",
            help="IDs das bancas (ex: 61=FEPESE, 73=FUNDATEC)",
        )
        parser.add_argument(
            "--job-ids",
            nargs="+",
            type=int,
            default=[840, 8064, 9154],
            metavar="ID",
            help="IDs dos cargos",
        )
        parser.add_argument(
            "--cargo",
            type=str,
            default="Guarda Civil Municipal",
            help="Nome legível do cargo",
        )
        parser.add_argument(
            "--max-paginas",
            type=int,
            default=5,
            help="Número máximo de páginas a raspar",
        )
        parser.add_argument(
            "--email",
            type=str,
            default=None,
            help="E-mail para login no QConcursos (ou use QCONCURSOS_EMAIL no .env)",
        )
        parser.add_argument(
            "--senha",
            type=str,
            default=None,
            help="Senha para login no QConcursos (ou use QCONCURSOS_SENHA no .env)",
        )
        parser.add_argument(
            "--ano",
            type=int,
            default=None,
            help="Ano do concurso (opcional, para enriquecer os dados)",
        )
        parser.add_argument(
            "--async-task",
            action="store_true",
            help="Enfileirar como tarefa Celery em vez de executar de forma síncrona",
        )

    def handle(self, *args, **options):
        filtros = {
            "discipline_ids": options["discipline_ids"],
            "examining_board_ids": options["board_ids"],
            "job_ids": options["job_ids"],
        }

        email = options["email"] or getattr(settings, "QCONCURSOS_EMAIL", None)
        senha = options["senha"] or getattr(settings, "QCONCURSOS_SENHA", None)

        self.stdout.write(f"Filtros: {json.dumps(filtros, indent=2)}")
        self.stdout.write(f"Max páginas: {options['max_paginas']}")
        self.stdout.write(f"Login: {'sim (' + email + ')' if email else 'não'}")

        if options["async_task"]:
            from editais.tasks import tarefa_raspar_questoes
            task = tarefa_raspar_questoes.delay(
                filtros=filtros,
                max_paginas=options["max_paginas"],
                cargo=options["cargo"],
                ano=options["ano"],
                email=email,
                senha=senha,
            )
            self.stdout.write(
                self.style.SUCCESS(f"Tarefa enfileirada: {task.id}")
            )
            return

        # Execução síncrona
        from editais.scraper_service import raspar_questoes_sync
        from editais.models import QuestaoExterna

        self.stdout.write("Iniciando scraping síncrono...")

        try:
            questoes_raw = raspar_questoes_sync(
                filtros=filtros,
                max_paginas=options["max_paginas"],
                email=email,
                senha=senha,
                cargo=options["cargo"],
                ano=options["ano"],
            )
        except Exception as e:
            raise CommandError(f"Erro no scraping: {e}")

        salvas = 0
        duplicadas = 0

        for q in questoes_raw:
            questao_id = q.get("questao_id_externo", "")
            fonte = q.get("fonte", "qconcursos")

            if questao_id:
                _, criado = QuestaoExterna.objects.get_or_create(
                    fonte=fonte,
                    questao_id_externo=questao_id,
                    defaults={
                        "url_fonte": q.get("url_fonte", ""),
                        "banca": q.get("banca", ""),
                        "disciplina": q.get("disciplina", ""),
                        "cargo": q.get("cargo", options["cargo"]),
                        "concurso": q.get("concurso", ""),
                        "ano": q.get("ano", options["ano"]),
                        "tipo": q.get("tipo", "multipla_escolha"),
                        "enunciado": q.get("enunciado", ""),
                        "alternativas": q.get("alternativas", []),
                        "gabarito": q.get("gabarito", ""),
                    },
                )
                if criado:
                    salvas += 1
                else:
                    duplicadas += 1
            else:
                enunciado = q.get("enunciado", "")
                if not QuestaoExterna.objects.filter(enunciado=enunciado).exists():
                    QuestaoExterna.objects.create(
                        fonte=fonte,
                        url_fonte=q.get("url_fonte", ""),
                        banca=q.get("banca", ""),
                        disciplina=q.get("disciplina", ""),
                        cargo=q.get("cargo", options["cargo"]),
                        concurso=q.get("concurso", ""),
                        ano=q.get("ano", options["ano"]),
                        tipo=q.get("tipo", "multipla_escolha"),
                        enunciado=enunciado,
                        alternativas=q.get("alternativas", []),
                        gabarito=q.get("gabarito", ""),
                    )
                    salvas += 1
                else:
                    duplicadas += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"\nConcluído! Total raspado: {len(questoes_raw)} | "
                f"Salvas: {salvas} | Duplicadas: {duplicadas}"
            )
        )
