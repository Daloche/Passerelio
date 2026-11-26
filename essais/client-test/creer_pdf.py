"""Fabrique les PDF du client fictif avec Chromium (comme une impression depuis un outil web)."""
import base64
import html
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

out = pathlib.Path(sys.argv[1])
jobs = json.loads((out / "pdf-a-creer.json").read_text(encoding="utf-8"))

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 794, "height": 1123})
    for job in jobs:
        rows = "".join(
            f"<tr><td>{html.escape(n)}</td><td>{q}</td><td>{pu} €</td></tr>" for n, q, pu in job["lignes"]
        )
        page.set_content(
            "<meta charset='utf-8'><body style='font-family:Arial;padding:40px'>"
            f"<h1>Facture {html.escape(job['numero'])}</h1>"
            f"<p><b>{html.escape(job['vendeur'])}</b><br>Client : {html.escape(job['client'])}</p>"
            f"<table border='1' cellpadding='6'><tr><th>Désignation</th><th>Qté</th><th>Prix HT</th></tr>{rows}</table>"
            f"<p>Total HT : {job['totaux']['ht']} €<br>TVA : {job['totaux']['tva']} €<br>Total TTC : {job['totaux']['ttc']} €</p>"
        )
        if job["type"] == "scan":
            image = base64.b64encode(page.screenshot()).decode()
            page.set_content(f"<body style='margin:0'><img style='width:100%' src='data:image/png;base64,{image}'>")
        page.pdf(path=str(out / f"{job['id']}.pdf"), format="A4")
    browser.close()
