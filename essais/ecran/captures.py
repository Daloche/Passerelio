"""Captures de l'écran aux formats usuels. PASSERELIO_URL indique le serveur.

python essais/ecran/captures.py avant
"""
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

URL = os.environ.get("PASSERELIO_URL", "http://127.0.0.1:3001")
out = pathlib.Path(__file__).parent / "sortie" / (sys.argv[1] if len(sys.argv) > 1 else "captures")
out.mkdir(parents=True, exist_ok=True)

DATA = {
    "number": "F-2026-0501", "issueDate": "2026-11-20", "dueDate": "2026-12-20",
    "seller-name": "Exemple Conseil SAS", "seller-siren": "123456782", "seller-vatId": "FR32123456782",
    "seller-eAddress": "123456782", "seller-line1": "1 rue du Test", "seller-postcode": "75001", "seller-city": "Paris",
    "buyer-name": "Client Fictif SARL", "buyer-siren": "987654324", "buyer-eAddress": "987654324",
    "buyer-line1": "2 avenue du Test", "buyer-postcode": "69001", "buyer-city": "Lyon",
    "lines-0-name": "Audit", "lines-0-price": "600",
}

with sync_playwright() as p:
    browser = p.chromium.launch()
    for label, width, height, scheme in (("bureau", 1440, 900, "light"), ("sombre", 1440, 900, "dark"), ("mobile", 390, 844, "light")):
        page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=scheme)
        page.goto(URL, wait_until="networkidle")
        page.screenshot(path=str(out / f"{label}-1-accueil.png"))
        page.get_by_role("button", name="Nouvelle facture").click()
        page.screenshot(path=str(out / f"{label}-2-saisie.png"), full_page=True)
        page.get_by_role("button", name="Créer la facture").click()
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(500)
        page.screenshot(path=str(out / f"{label}-3-erreurs.png"))
        for field, value in DATA.items():
            page.locator(f"#f-{field}").fill(value)
        page.get_by_role("button", name="Créer la facture").click()
        page.locator("#f-confirm").wait_for()
        page.wait_for_timeout(500)
        page.screenshot(path=str(out / f"{label}-4-pret.png"))
        overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        print(label, "débordement", overflow)
        page.close()
    browser.close()
print(out)
