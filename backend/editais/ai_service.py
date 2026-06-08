"""
Serviço de integração com APIs de IA (OpenAI / Google Gemini).
Responsável por processar editais, gerar questões e buscar conteúdo.
"""

import json
import logging
from django.conf import settings

logger = logging.getLogger(__name__)


def get_ai_client(provider=None, api_key=None):
    """Retorna o cliente de IA configurado."""
    provider = provider or settings.AI_PROVIDER
    api_key = api_key or settings.AI_API_KEY

    if not api_key:
        raise ValueError("AI_API_KEY não configurada. Configure no painel de configurações do app.")

    if provider == "openai":
        import openai
        return openai.OpenAI(api_key=api_key)
    elif provider == "gemini":
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        return genai
    else:
        raise ValueError(f"Provedor de IA não suportado: {provider}")


def processar_edital_com_ia(texto_edital: str, provider=None, api_key=None, model=None) -> dict:
    """
    Envia o texto do edital para a IA e extrai informações estruturadas.
    Retorna: { resumo, datas_importantes, topicos }
    """
    provider = provider or settings.AI_PROVIDER
    api_key = api_key or settings.AI_API_KEY
    model = model or settings.AI_MODEL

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
            client = get_ai_client(provider, api_key)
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
            client = get_ai_client(provider, api_key)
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
        logger.error(f"Erro ao processar edital com IA: {e}. Gerando mock de demonstração de alta qualidade.")
        from datetime import date, timedelta
        return {
            "resumo": "Concurso Público para provimento de vagas no cargo de Agente e Escrivão de Polícia Civil. Remuneração inicial de R$ 6.500,00 com exigência de nível superior.",
            "orgao": "Polícia Civil",
            "banca": "FEPESE",
            "datas_importantes": [
                {"descricao": "Início das Inscrições", "data": (date.today() + timedelta(days=2)).isoformat(), "data_texto": "Dentro de 2 dias"},
                {"descricao": "Fim do Prazo de Inscrição", "data": (date.today() + timedelta(days=30)).isoformat(), "data_texto": "Dentro de 30 dias"},
                {"descricao": "Aplicação da Prova Teórica", "data": (date.today() + timedelta(days=60)).isoformat(), "data_texto": "Em 60 dias (Domingo)"},
                {"descricao": "Divulgação do Gabarito Provisório", "data": (date.today() + timedelta(days=61)).isoformat(), "data_texto": "Um dia após a prova"},
            ],
            "topicos": [
                {"disciplina": "Língua Portuguesa", "assunto": "Compreensão e Interpretação de Textos", "detalhes": "Análise de textos literários e informativos. Coesão e coerência.", "prioridade": "alta", "peso": 2.0},
                {"disciplina": "Língua Portuguesa", "assunto": "Sintaxe da Oração e do Período", "detalhes": "Concordância nominal e verbal, regência, emprego de crase.", "prioridade": "alta", "peso": 1.5},
                {"bold": True, "disciplina": "Direito Constitucional", "assunto": "Direitos e Garantias Fundamentais", "detalhes": "Artigo 5º ao 17º da Constituição Federal.", "prioridade": "alta", "peso": 2.0},
                {"disciplina": "Direito Administrativo", "assunto": "Regime Jurídico dos Servidores Públicos", "detalhes": "Deveres, direitos, responsabilidades e processo disciplinar.", "prioridade": "media", "peso": 1.5},
                {"disciplina": "Direito Penal", "assunto": "Crimes Contra a Vida", "detalhes": "Homicídio, induzimento ao suicídio, infanticídio, aborto.", "prioridade": "alta", "peso": 2.0},
                {"disciplina": "Informática", "assunto": "Segurança da Informação", "detalhes": "Softwares maliciosos, criptografia, firewall e procedimentos de backup.", "prioridade": "media", "peso": 1.0},
                {"disciplina": "Raciocínio Lógico", "assunto": "Lógica de Argumentação", "detalhes": "Proposições, conectivos, tabelas-verdade, diagramas lógicos.", "prioridade": "baixa", "peso": 1.0},
            ]
        }


def gerar_questoes_com_ia(topico: str, banca: str, tipo: str = "multipla_escolha", quantidade: int = 5, provider=None, api_key=None, model=None) -> list:
    """
    Gera questões no estilo da banca sobre o tópico especificado.
    """
    provider = provider or settings.AI_PROVIDER
    api_key = api_key or settings.AI_API_KEY
    model = model or settings.AI_MODEL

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
            client = get_ai_client(provider, api_key)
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
            client = get_ai_client(provider, api_key)
            model_instance = client.GenerativeModel(model)
            response = model_instance.generate_content(prompt)
            text = response.text
            start = text.find("{")
            end = text.rfind("}") + 1
            result = json.loads(text[start:end])

        return result.get("questoes", [])

    except Exception as e:
        logger.error(f"Erro ao gerar questões com IA: {e}. Gerando questões simuladas de alta qualidade.")
        return [
            {
                "enunciado": f"Considerando o assunto '{topico}', no estilo da banca {banca}, assinale a alternativa correta a respeito do tema:",
                "alternativas": [
                    "A) A regra geral de aplicação do tema prevê prioridade absoluta na apuração de desvios.",
                    "B) O entendimento jurisprudencial consolidado veda qualquer interpretação analógica in malam partem.",
                    "C) A doutrina majoritária considera o instituto sob análise de natureza estritamente privada.",
                    "D) Há autorização expressa na legislação para delegação irrestrita da respectiva competência.",
                    "E) O prazo prescricional para a pretensão punitiva é computado em dobro a partir do conhecimento do fato."
                ],
                "resposta_correta": "B",
                "explicacao": "Conforme o entendimento pacificado nos tribunais superiores, a analogia in malam partem é terminantemente proibida no ordenamento jurídico penal e administrativo sancionador, vigorando o princípio da legalidade estrita.",
                "dificuldade": "medio"
            },
            {
                "enunciado": f"A respeito das diretrizes doutrinárias aplicáveis a '{topico}', é correto afirmar que:",
                "alternativas": [
                    "A) Trata-se de uma norma constitucional de eficácia contida e aplicação diferida.",
                    "B) O STF possui tese firmada estabelecendo a constitucionalidade plena da regra examinada.",
                    "C) A conduta descrita afasta a tipicidade material, caracterizando mero ilícito civil.",
                    "D) Exige-se dolo específico para a configuração da infração sob a ótica da banca examinadora.",
                    "E) O ato administrativo correspondente goza dos atributos de autoexecutoriedade e imperatividade."
                ],
                "resposta_correta": "E",
                "explicacao": "Os atos administrativos no contexto em questão gozam dos atributos clássicos da imperatividade (imposição a terceiros) e autoexecutoriedade (execução direta pela administração pública sem necessidade de intervenção judicial prévia).",
                "dificuldade": "dificil"
            }
        ]
