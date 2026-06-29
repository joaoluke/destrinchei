"""Comando para inspecionar o HTML do QConcursos e ajustar seletores."""
import asyncio
from pathlib import Path
from django.core.management.base import BaseCommand

URL = (
    "https://www.qconcursos.com/questoes-de-concursos/questoes"
    "?discipline_ids%5B%5D=9&examining_board_ids%5B%5D=61"
    "&examining_board_ids%5B%5D=73&job_ids%5B%5D=840"
)


async def _dump(output_path: str):
    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
        )
        ctx = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            locale="pt-BR",
        )
        page = await ctx.new_page()
        await page.goto(URL, timeout=30_000, wait_until="domcontentloaded")
        await asyncio.sleep(4)
        await page.evaluate("window.scrollTo(0, 600)")
        await asyncio.sleep(2)

        html = await page.content()
        Path(output_path).write_text(html, encoding="utf-8")

        # Tentar candidatos a seletores de card
        candidatos = [
            "article.q-question",
            "div.q-question",
            "[class*='q-question']",
            "li[class*='question']",
            "div[class*='question-item']",
            "div[class*='card']",
            "[data-testid*='question']",
        ]
        print("\n=== CANDIDATOS A CARD SELECTOR ===")
        for sel in candidatos:
            els = await page.query_selector_all(sel)
            print(f"  {sel!r:50s} → {len(els)} elementos")

        # Mostrar classes dos primeiros elementos filhos do body
        print("\n=== PRIMEIROS DIVs GRANDES ===")
        divs = await page.query_selector_all("div[class]")
        classes_encontradas = set()
        for div in divs[:200]:
            cls = await div.get_attribute("class") or ""
            if "question" in cls.lower() or "questao" in cls.lower() or "item" in cls.lower():
                if cls not in classes_encontradas:
                    classes_encontradas.add(cls)
                    count = await page.query_selector_all(f"[class='{cls}']")
                    print(f"  class={cls!r:60s} → {len(count)} ocorrências")

        await ctx.close()
        await browser.close()


class Command(BaseCommand):
    help = "Grava o HTML do QConcursos para inspecionar seletores."

    def add_arguments(self, parser):
        parser.add_argument("--output", default="/tmp/qconcursos_debug.html", help="Arquivo de saída")

    def handle(self, *args, **options):
        asyncio.run(_dump(options["output"]))
        self.stdout.write(self.style.SUCCESS(f"\nHTML salvo em: {options['output']}"))
