"""Fabrique une facture fictive complète pour essayer l'écran : python essais/mon-test/creer.py"""
import pathlib

from playwright.sync_api import sync_playwright

HTML = """<meta charset="utf-8">
<style>
  body { font: 13px Arial; padding: 40px; color: #111 }
  h1 { margin: 0 0 4px } .parties { display: flex; gap: 40px; margin: 24px 0 }
  .parties div { flex: 1; border: 1px solid #bbb; padding: 10px }
  table { width: 100%; border-collapse: collapse } td, th { border: 1px solid #bbb; padding: 6px; text-align: left }
  .totaux { margin: 16px 0 0 auto; width: 260px } .petit { margin-top: 32px; font-size: 11px }
</style>
<h1>Facture TEST-2026-001</h1>
<div>Date d'émission : 25/11/2026 · Échéance : 25/12/2026 · Date de prestation : 24/11/2026<br>
Nature : prestation de services</div>
<div class="parties">
  <div><b>Vendeur</b><br>Studio Exemple SAS<br>10 rue des Lilas<br>75011 Paris (FR)<br>
    SIREN : 123456782<br>TVA : FR32123456782<br>Adresse de facturation électronique : 123456782</div>
  <div><b>Client</b><br>Garage Fictif SARL<br>5 avenue Imaginaire<br>69002 Lyon (FR)<br>
    SIREN : 987654324<br>Adresse de facturation électronique : 987654324</div>
</div>
<table>
  <tr><th>Désignation</th><th>Quantité</th><th>Unité</th><th>Prix unitaire HT</th><th>TVA</th><th>Total HT</th></tr>
  <tr><td>Création du site vitrine</td><td>3</td><td>Jour</td><td>500,00 €</td><td>20 %</td><td>1 500,00 €</td></tr>
  <tr><td>Formation à l'outil</td><td>4</td><td>Heure</td><td>80,00 €</td><td>20 %</td><td>320,00 €</td></tr>
</table>
<table class="totaux">
  <tr><td>Total HT</td><td>1 820,00 €</td></tr>
  <tr><td>Total TVA</td><td>364,00 €</td></tr>
  <tr><td><b>Total TTC</b></td><td><b>2 184,00 €</b></td></tr>
</table>
<div class="petit">
  <p>Indemnité de recouvrement : Indemnité forfaitaire de 40 euros.</p>
  <p>Pénalités de retard : Trois fois le taux d'intérêt légal.</p>
  <p>Escompte : Pas d'escompte pour paiement anticipé.</p>
  <p>Document fictif destiné aux essais.</p>
</div>
"""

target = pathlib.Path(__file__).parent / "facture-test.pdf"
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.set_content(HTML)
    page.pdf(path=str(target), format="A4", print_background=True)
    browser.close()
print(target)
