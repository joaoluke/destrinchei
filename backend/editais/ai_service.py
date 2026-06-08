"""
Serviço de integração com APIs de IA (OpenAI / Google Gemini).
Responsável por processar editais, gerar questões e buscar conteúdo.
"""

import json
import logging
from django.conf import settings

logger = logging.getLogger(__name__)


def get_ai_client():
    """Retorna o cliente de IA configurado."""
    provider = settings.AI_PROVIDER
    api_key = settings.AI_API_KEY

    if not api_key:
        raise ValueError("AI_API_KEY não configurada. Defina no arquivo .env")

    if provider == "openai":
        import openai
        return openai.OpenAI(api_key=api_key)
    elif provider == "gemini":
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        return genai
    else:
        raise ValueError(f"Provedor de IA não suportado: {provider}")


def processar_edital_com_ia(texto_edital: str) -> dict:
    """
    Envia o texto do edital para a IA e extrai informações estruturadas.
    Retorna: { resumo, datas_importantes, topicos }
    """
    provider = settings.AI_PROVIDER
    model = settings.AI_MODEL

    prompt = f"""Você é um especialista em concursos públicos brasileiros.
Analise o seguinte texto de edital e extraia as informações de forma estruturada.

Retorne um JSON com a seguinte estrutura:
{{
    "resumo": "Resumo geral do concurso (órgão, cargo, vagas, remuneração)",
    "orgao": "Nome do órgão",
    "banca": "Nome da banca examinadora",
    "datas_importantes": [
        {{"descricao": "Descrição da data", "data": "YYYY-MM-DD ou null", "data_texto": "texto original da data"}}
    ],
    "topicos": [
        {{
            "disciplina": "Nome da disciplina",
            "assunto": "Assunto específico",
            "detalhes": "Detalhes do conteúdo programático",
            "prioridade": "alta|media|baixa",
            "peso": 1.0
        }}
    ]
}}

TEXTO DO EDITAL:
{texto_edital[:15000]}
"""

    try:
        if provider == "openai":
            client = get_ai_client()
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": "Você é um assistente especializado em concursos públicos. Sempre responda em JSON válido."},
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.3,
            )
            result = json.loads(response.choices[0].message.content)

        elif provider == "gemini":
            client = get_ai_client()
            model_instance = client.GenerativeModel(model)
            response = model_instance.generate_content(prompt)
            # Extrair JSON da resposta
            text = response.text
            start = text.find("{")
            end = text.rfind("}") + 1
            result = json.loads(text[start:end])

        else:
            raise ValueError(f"Provedor não suportado: {provider}")

        return result

    except Exception as e:
        logger.error(f"Erro ao processar edital com IA: {e}")
        raise


def gerar_questoes_com_ia(topico: str, banca: str, tipo: str = "multipla_escolha", quantidade: int = 5) -> list:
    """
    Gera questões no estilo da banca sobre o tópico especificado.
    """
    provider = settings.AI_PROVIDER
    model = settings.AI_MODEL

    tipo_map = {
        "multipla_escolha": "múltipla escolha com 5 alternativas (A-E)",
        "certo_errado": "certo ou errado (C/E)",
        "discursiva": "discursiva",
    }

    prompt = f"""Você é um especialista em elaboração de questões de concursos públicos.
Gere {quantidade} questões no estilo da banca {banca} sobre o seguinte tópico: {topico}.

Tipo de questão: {tipo_map.get(tipo, tipo)}

Retorne um JSON com a seguinte estrutura:
{{
    "questoes": [
        {{
            "enunciado": "Texto da questão",
            "alternativas": ["A) ...", "B) ...", "C) ...", "D) ...", "E) ..."],
            "resposta_correta": "Letra ou Certo/Errado",
            "explicacao": "Explicação detalhada da resposta",
            "dificuldade": "facil|medio|dificil"
        }}
    ]
}}
"""

    try:
        if provider == "openai":
            client = get_ai_client()
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": "Você é um elaborador de questões de concursos. Sempre responda em JSON válido."},
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.7,
            )
            result = json.loads(response.choices[0].message.content)

        elif provider == "gemini":
            client = get_ai_client()
            model_instance = client.GenerativeModel(model)
            response = model_instance.generate_content(prompt)
            text = response.text
            start = text.find("{")
            end = text.rfind("}") + 1
            result = json.loads(text[start:end])

        return result.get("questoes", [])

    except Exception as e:
        logger.error(f"Erro ao gerar questões com IA: {e}")
        raise
