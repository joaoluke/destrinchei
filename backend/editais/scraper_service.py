import asyncio
import logging
import random
import re
from urllib.parse import urlencode

from playwright.async_api import async_playwright, Page, TimeoutError as PWTimeout

logger = logging.getLogger(__name__)

QCONCURSOS_BASE = "https://www.qconcursos.com"
QUESTOES_PATH = "/questoes-de-concursos/questoes"

# Seletores confirmados via inspeção do HTML real do QConcursos
SEL_CARD = "div.q-question"
SEL_ENUNCIADO = "div.q-question-enunciation"
SEL_ALT_RADIO = "label.q-radio-button"
SEL_ALT_LETRA = "span.q-option-item"
SEL_ALT_TEXTO = "div.q-item-enum, div.js-alternative-content"
SEL_BANCA = "div.q-question-info a[href*='/bancas/']"
SEL_DISCIPLINA = "div.q-question-breadcrumb a:first-child"
SEL_CONCURSO = "span.q-exams a"
SEL_NEXT_PAGE = "a[rel='next'], a.next_page"

SEL_LOGIN_EMAIL = "input[type='email'], input[name='email']"
SEL_LOGIN_SENHA = "input[type='password']"
SEL_LOGIN_BTN = "button[type='submit']"


async def _delay(min_ms: int = 800, max_ms: int = 2500):
    await asyncio.sleep(random.uniform(min_ms / 1000, max_ms / 1000))


async def _login(page: Page, email: str, senha: str) -> bool:
    try:
        await page.goto(f"{QCONCURSOS_BASE}/conta/entrar", timeout=30_000)
        await _delay(1000, 2000)
        await page.fill(SEL_LOGIN_EMAIL, email)
        await _delay(300, 700)
        await page.fill(SEL_LOGIN_SENHA, senha)
        await _delay(300, 700)
        await page.click(SEL_LOGIN_BTN)
        await page.wait_for_load_state("networkidle", timeout=15_000)
        senha_ainda = await page.query_selector(SEL_LOGIN_SENHA)
        return senha_ainda is None
    except Exception as e:
        logger.warning(f"Erro no login: {e}")
        return False


async def _extrair_questao(card) -> dict | None:
    try:
        # ID externo — deve ser numérico para ser válido
        questao_id = await card.get_attribute("data-question-id") or ""
        if questao_id and not questao_id.isdigit():
            questao_id = ""

        # Enunciado — somente o elemento específico, sem fallback para texto do card
        el_enun = await card.query_selector(SEL_ENUNCIADO)
        if not el_enun:
            return None
        enunciado = (await el_enun.inner_text()).strip()
        # Rejeitar enunciados que claramente são lixo (texto de container inteiro)
        if not enunciado or len(enunciado) < 10 or len(enunciado) > 3000:
            return None
        if any(x in enunciado for x in ["Q3777137", "summary-suggestion", "Banca: FUNDATEC\nÓrgão"]):
            return None

        # Alternativas: cada label tem span.q-option-item (letra) + div.q-item-enum (texto)
        els_radio = await card.query_selector_all(SEL_ALT_RADIO)
        alternativas_raw = []
        textos_vistos = set()
        for el_radio in els_radio:
            el_letra = await el_radio.query_selector(SEL_ALT_LETRA)
            el_texto = await el_radio.query_selector(SEL_ALT_TEXTO)
            if not el_letra or not el_texto:
                continue
            letra = (await el_letra.inner_text()).strip()
            texto = (await el_texto.inner_text()).strip()
            # Letra deve ser uma única letra A-E
            if not letra or len(letra) != 1 or not letra.isalpha():
                continue
            # Remover se o texto já começa com a letra + espaço (evita "A) A texto")
            if texto.upper().startswith(f"{letra} ") or texto.upper().startswith(f"{letra}."):
                texto = texto[2:].strip()
            # Deduplicar por texto
            texto_norm = texto.lower()
            if texto_norm in textos_vistos or not texto:
                continue
            textos_vistos.add(texto_norm)
            alternativas_raw.append(f"{letra.upper()}) {texto}")

        # Ordenar por letra (A, B, C, D, E)
        alternativas = sorted(alternativas_raw, key=lambda x: x[0])

        # Banca
        el_banca = await card.query_selector(SEL_BANCA)
        banca = (await el_banca.inner_text()).strip() if el_banca else ""

        # Disciplina (primeiro link do breadcrumb)
        el_disc = await card.query_selector(SEL_DISCIPLINA)
        disciplina = (await el_disc.inner_text()).strip() if el_disc else ""

        # Concurso/Prova
        el_conc = await card.query_selector(SEL_CONCURSO)
        concurso = (await el_conc.inner_text()).strip() if el_conc else ""

        # Ano — extrair do texto da div.q-question-info
        el_info = await card.query_selector("div.q-question-info")
        ano = None
        if el_info:
            info_text = await el_info.inner_text()
            m = re.search(r"Ano:\s*(\d{4})", info_text)
            if m:
                ano = int(m.group(1))

        tipo = "certo_errado" if len(alternativas) == 2 else "multipla_escolha"

        return {
            "questao_id_externo": questao_id,
            "banca": banca,
            "disciplina": disciplina,
            "concurso": concurso,
            "ano": ano,
            "tipo": tipo,
            "enunciado": enunciado,
            "alternativas": alternativas,
            "gabarito": "",
        }
    except Exception as e:
        logger.warning(f"Erro ao extrair questão: {e}")
        return None


async def _scrape_pagina(page: Page, url: str) -> list[dict]:
    await page.goto(url, timeout=30_000, wait_until="domcontentloaded")
    await _delay(2000, 3500)

    cards = await page.query_selector_all(SEL_CARD)
    logger.info(f"Encontrados {len(cards)} cards em: {url}")

    questoes = []
    for card in cards:
        q = await _extrair_questao(card)
        if q:
            q["url_fonte"] = url
            questoes.append(q)
        await _delay(50, 150)

    return questoes


async def _proxima_pagina_url(page: Page) -> str | None:
    el = await page.query_selector(SEL_NEXT_PAGE)
    if not el:
        return None
    href = await el.get_attribute("href")
    if not href:
        return None
    return href if href.startswith("http") else QCONCURSOS_BASE + href


async def raspar_questoes(
    filtros: dict,
    max_paginas: int = 5,
    email: str | None = None,
    senha: str | None = None,
    cargo: str = "",
    ano: int | None = None,
) -> list[dict]:
    params = []
    for key, values in filtros.items():
        for v in values:
            params.append((f"{key}[]", str(v)))

    url_base = f"{QCONCURSOS_BASE}{QUESTOES_PATH}?{urlencode(params)}"
    logger.info(f"URL de scraping: {url_base}")

    todas = []

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
        )
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1280, "height": 900},
            locale="pt-BR",
        )

        try:
            try:
                from playwright_stealth import stealth_async
                page = await context.new_page()
                await stealth_async(page)
            except ImportError:
                page = await context.new_page()

            if email and senha:
                logado = await _login(page, email, senha)
                logger.info(f"Login: {'sucesso' if logado else 'falhou'}")

            url_atual = url_base
            pagina = 1

            while url_atual and pagina <= max_paginas:
                logger.info(f"Scraping página {pagina}: {url_atual}")
                try:
                    questoes = await _scrape_pagina(page, url_atual)
                    for q in questoes:
                        if cargo and not q.get("cargo"):
                            q["cargo"] = cargo
                        if ano and not q.get("ano"):
                            q["ano"] = ano
                        q["fonte"] = "qconcursos"
                    todas.extend(questoes)
                    logger.info(f"Página {pagina}: {len(questoes)} questões extraídas")

                    prox = await _proxima_pagina_url(page)
                    await _delay(2000, 3500)
                    url_atual = prox
                    pagina += 1
                except PWTimeout:
                    logger.error(f"Timeout na página {pagina}")
                    break
                except Exception as e:
                    logger.error(f"Erro na página {pagina}: {e}")
                    break
        finally:
            await context.close()
            await browser.close()

    logger.info(f"Total raspado: {len(todas)} questões")
    return todas


def raspar_questoes_sync(
    filtros: dict,
    max_paginas: int = 5,
    email: str | None = None,
    senha: str | None = None,
    cargo: str = "",
    ano: int | None = None,
) -> list[dict]:
    return asyncio.run(raspar_questoes(filtros, max_paginas, email, senha, cargo, ano))
