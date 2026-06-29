import uuid
from django.db import models


class Edital(models.Model):
    """Representa um edital de concurso público."""

    class Status(models.TextChoices):
        PENDENTE = "pendente", "Pendente"
        PROCESSANDO = "processando", "Processando"
        CONCLUIDO = "concluido", "Concluído"
        ERRO = "erro", "Erro"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    titulo = models.CharField(max_length=500)
    orgao = models.CharField(max_length=300, blank=True)
    banca = models.CharField(max_length=200, blank=True)
    arquivo_pdf = models.FileField(upload_to="editais/pdfs/", blank=True, null=True)
    texto_extraido = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDENTE
    )
    resumo_ia = models.TextField(blank=True, help_text="Resumo gerado pela IA")
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "Edital"
        verbose_name_plural = "Editais"

    def __str__(self):
        return self.titulo


class DataImportante(models.Model):
    """Datas importantes extraídas do edital."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    edital = models.ForeignKey(
        Edital, on_delete=models.CASCADE, related_name="datas_importantes"
    )
    descricao = models.CharField(max_length=500)
    data = models.DateField(null=True, blank=True)
    data_texto = models.CharField(max_length=200, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["data"]
        verbose_name = "Data Importante"
        verbose_name_plural = "Datas Importantes"

    def __str__(self):
        return f"{self.descricao} - {self.data or self.data_texto}"


class Topico(models.Model):
    """Tópicos/disciplinas extraídos do conteúdo programático."""

    class Prioridade(models.TextChoices):
        ALTA = "alta", "Alta"
        MEDIA = "media", "Média"
        BAIXA = "baixa", "Baixa"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    edital = models.ForeignKey(
        Edital, on_delete=models.CASCADE, related_name="topicos"
    )
    disciplina = models.CharField(max_length=300)
    assunto = models.CharField(max_length=500)
    detalhes = models.TextField(blank=True)
    prioridade = models.CharField(
        max_length=10, choices=Prioridade.choices, default=Prioridade.MEDIA
    )
    peso = models.FloatField(default=1.0, help_text="Peso da disciplina na prova")
    estudado = models.BooleanField(default=False)
    porcentagem_concluida = models.FloatField(default=0.0)
    detalhes_concluidos = models.JSONField(default=list, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["disciplina", "assunto"]
        verbose_name = "Tópico"
        verbose_name_plural = "Tópicos"

    def __str__(self):
        return f"{self.disciplina} - {self.assunto}"


class CronogramaEstudo(models.Model):
    """Cronograma de estudo gerado para o edital."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    edital = models.ForeignKey(
        Edital, on_delete=models.CASCADE, related_name="cronogramas"
    )
    titulo = models.CharField(max_length=300)
    data_inicio = models.DateField()
    data_fim = models.DateField()
    horas_diarias = models.FloatField(default=4.0)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "Cronograma de Estudo"
        verbose_name_plural = "Cronogramas de Estudo"

    def __str__(self):
        return self.titulo


class SessaoEstudo(models.Model):
    """Sessão individual dentro do cronograma."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    cronograma = models.ForeignKey(
        CronogramaEstudo, on_delete=models.CASCADE, related_name="sessoes"
    )
    topico = models.ForeignKey(
        Topico, on_delete=models.CASCADE, related_name="sessoes"
    )
    data = models.DateField()
    duracao_minutos = models.IntegerField(default=60)
    concluida = models.BooleanField(default=False)
    anotacoes = models.TextField(blank=True)
    resumo = models.TextField(blank=True)
    questoes_resolvidas = models.IntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["data", "criado_em"]
        verbose_name = "Sessão de Estudo"
        verbose_name_plural = "Sessões de Estudo"

    def __str__(self):
        return f"{self.topico.assunto} - {self.data}"


class QuestaoExterna(models.Model):
    """Questões raspadas de sites externos (ex: QConcursos)."""

    class Tipo(models.TextChoices):
        MULTIPLA_ESCOLHA = "multipla_escolha", "Múltipla Escolha"
        CERTO_ERRADO = "certo_errado", "Certo/Errado"

    class StatusScraping(models.TextChoices):
        PENDENTE = "pendente", "Pendente"
        CONCLUIDO = "concluido", "Concluído"
        ERRO = "erro", "Erro"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    fonte = models.CharField(max_length=100, default="qconcursos")
    url_fonte = models.URLField(max_length=1000, blank=True)
    questao_id_externo = models.CharField(max_length=100, blank=True, help_text="ID da questão no site externo")

    banca = models.CharField(max_length=200, blank=True)
    disciplina = models.CharField(max_length=300, blank=True)
    cargo = models.CharField(max_length=300, blank=True)
    concurso = models.CharField(max_length=500, blank=True)
    ano = models.IntegerField(null=True, blank=True)

    tipo = models.CharField(max_length=20, choices=Tipo.choices, default=Tipo.MULTIPLA_ESCOLHA)
    enunciado = models.TextField()
    alternativas = models.JSONField(default=list, blank=True)
    gabarito = models.CharField(max_length=10, blank=True)
    explicacao = models.TextField(blank=True)

    respondida = models.BooleanField(default=False)
    acertou = models.BooleanField(null=True, blank=True)

    status_scraping = models.CharField(
        max_length=20, choices=StatusScraping.choices, default=StatusScraping.CONCLUIDO
    )
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "Questão Externa"
        verbose_name_plural = "Questões Externas"
        unique_together = [("fonte", "questao_id_externo")]

    def __str__(self):
        return f"[{self.banca}] {self.enunciado[:80]}..."


class Questao(models.Model):
    """Questões geradas pela IA baseadas no estilo da banca."""

    class Tipo(models.TextChoices):
        MULTIPLA_ESCOLHA = "multipla_escolha", "Múltipla Escolha"
        CERTO_ERRADO = "certo_errado", "Certo/Errado"
        DISCURSIVA = "discursiva", "Discursiva"

    class Dificuldade(models.TextChoices):
        FACIL = "facil", "Fácil"
        MEDIO = "medio", "Médio"
        DIFICIL = "dificil", "Difícil"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    topico = models.ForeignKey(
        Topico, on_delete=models.CASCADE, related_name="questoes"
    )
    tipo = models.CharField(
        max_length=20, choices=Tipo.choices, default=Tipo.MULTIPLA_ESCOLHA
    )
    dificuldade = models.CharField(
        max_length=10, choices=Dificuldade.choices, default=Dificuldade.MEDIO
    )
    enunciado = models.TextField()
    alternativas = models.JSONField(default=list, blank=True)
    resposta_correta = models.CharField(max_length=500)
    explicacao = models.TextField(blank=True)
    respondida = models.BooleanField(default=False)
    acertou = models.BooleanField(null=True, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "Questão"
        verbose_name_plural = "Questões"

    def __str__(self):
        return f"Questão: {self.enunciado[:80]}..."
