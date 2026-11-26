"""Parcours de l'écran dans Chromium. L'application doit tourner sur http://127.0.0.1:3000.

python essais/ecran/parcours.py
"""
import os
import pathlib
import sys

from playwright.sync_api import expect, sync_playwright

URL = os.environ.get("PASSERELIO_URL", "http://127.0.0.1:3000")
out = pathlib.Path(__file__).parent / "sortie"
out.mkdir(exist_ok=True)

HTML = (
    "<meta charset='utf-8'><body style='font-family:Arial;padding:40px'><h1>Facture F-2026-0500</h1>"
    "<p>Audit : 2 jours à 600,00 €</p><p>Total HT : 1 200,00 €<br>TVA : 240,00 €<br>Total TTC : 1 440,00 €</p>"
)


def fill(page, field, value):
    page.locator(f"#f-{field}").fill(value)


with sync_playwright() as p:
    browser = p.chromium.launch()
    maker = browser.new_page()
    maker.set_content(HTML)
    maker.pdf(path=str(out / "facture.pdf"), format="A4")
    (out / "faux.pdf").write_text("ceci n'est pas un pdf", encoding="utf-8")

    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")

    page.locator("#pdf").set_input_files(str(out / "faux.pdf"))
    expect(page.get_by_role("alert").filter(has_text="pas un PDF")).to_be_visible()
    print("OK fichier refusé")

    page.locator("#pdf").set_input_files(str(out / "facture.pdf"))
    expect(page.get_by_role("button", name="Vérifier")).to_be_visible()
    print("OK dépôt")

    fill(page, "number", "F-2026-0500")
    fill(page, "issueDate", "2026-11-20")
    fill(page, "deliveryDate", "2026-11-18")
    for who, name, siren in (("seller", "Exemple Conseil SAS", "123456782"), ("buyer", "Client Fictif SARL", "987654324")):
        fill(page, f"{who}-name", name)
        fill(page, f"{who}-siren", siren)
        fill(page, f"{who}-eAddress", siren)
        fill(page, f"{who}-line1", "1 rue du Test")
        fill(page, f"{who}-postcode", "75001")
        fill(page, f"{who}-city", "Paris")
    fill(page, "seller-vatId", "FR32123456782")
    fill(page, "lines-0-name", "Audit")
    fill(page, "lines-0-quantity", "2")
    fill(page, "lines-0-price", "600")
    fill(page, "totalNet", "1 200,00")
    fill(page, "totalVat", "240,00")
    fill(page, "totalGross", "1 440,00")
    fill(page, "notePmt", "Indemnité de recouvrement : 40 euros.")
    fill(page, "notePmd", "Pénalités : trois fois le taux légal.")
    fill(page, "noteAab", "Pas d'escompte.")

    page.get_by_role("button", name="Vérifier").click()
    link = page.get_by_role("link", name="Indiquez la date d'échéance du paiement.")
    expect(link).to_be_visible()
    expect(page.get_by_role("button", name="Envoyer (simulation)")).to_have_count(0)
    link.press("Enter")
    expect(page.locator("#f-dueDate")).to_be_focused()
    print("OK erreur signalée, envoi absent, lien vers le champ au clavier")

    fill(page, "dueDate", "2026-12-20")
    page.get_by_role("button", name="Vérifier").press("Enter")
    send = page.get_by_role("button", name="Envoyer (simulation)")
    expect(send).to_be_disabled()
    page.locator("#f-confirm").press("Space")
    expect(send).to_be_enabled()
    page.screenshot(path=str(out / "ordinateur.png"))
    print("OK confirmation obligatoire")

    send.press("Enter")
    expect(page.get_by_role("status")).to_contain_text("déposée sur la plateforme simulée")
    with page.expect_download() as info:
        page.get_by_role("button", name="Télécharger le PDF").click()
    info.value.save_as(str(out / "resultat-facturx.pdf"))
    print("OK envoi et téléchargement")

    fill(page, "buyer-name", "Autre nom")
    expect(page.get_by_role("button", name="Envoyer (simulation)")).to_have_count(0)
    print("OK une modification annule la vérification")

    page.get_by_role("button", name="Nouvelle facture").click()
    fill(page, "number", "F-2026-0501")
    fill(page, "issueDate", "2026-11-20")
    fill(page, "dueDate", "2026-12-20")
    fill(page, "buyer-name", "Client Fictif SARL")
    fill(page, "buyer-siren", "987654324")
    fill(page, "buyer-eAddress", "987654324")
    fill(page, "buyer-line1", "1 rue du Test")
    fill(page, "buyer-postcode", "75001")
    fill(page, "buyer-city", "Paris")
    fill(page, "lines-0-name", "Audit")
    fill(page, "lines-0-price", "600")
    page.get_by_role("button", name="Créer la facture").click()
    expect(page.locator("iframe")).to_be_visible()
    button = page.get_by_role("button", name="Télécharger le PDF")
    expect(button).to_be_disabled()
    page.locator("#f-confirm").check()
    with page.expect_download() as direct:
        button.click()
    assert direct.value.suggested_filename == "F-2026-0501-facturx.pdf"
    print("OK téléchargement en un clic")
    page.get_by_role("button", name="Générer la facture électronique").click()
    expect(page.get_by_role("status")).to_contain_text("Rien n'a été envoyé")
    with page.expect_download() as made:
        page.get_by_role("link", name="Enregistrer le fichier").click()
    made.value.save_as(str(out / "creee-facturx.pdf"))
    print("OK création sans PDF puis génération")

    page.set_viewport_size({"width": 320, "height": 700})
    overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    page.screenshot(path=str(out / "mobile.png"))
    print("débordement horizontal à 320 px :", overflow)

    browser.close()
    print("erreurs JavaScript :", errors)
    sys.exit(1 if errors or overflow > 0 else 0)
