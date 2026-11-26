// Lancement depuis la racine : node essais/client-test/lancer.mjs
// Demande Python avec Playwright, Java et tools/Mustang-CLI.jar.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { formatCents, computeTotals } from '@passerelio/core';
import { checkInvoice } from '@passerelio/rules-fr';
import { buildFacturX, buildXml } from '@passerelio/facturx';
import { createSubmitter, FakePa } from '@passerelio/pa';
import { scenarios } from './scenarios.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = here('./sortie/');
mkdirSync(out, { recursive: true });
const jar = here('../../tools/Mustang-CLI.jar');
const TODAY = '2026-11-26';

// 1. Les PDF « d'origine » du client
const printed = (s) => {
  const lines = s.montantPdf
    ? s.facture.lines.map((l) => ({ ...l, unitPrice4: s.montantPdf * 10000 }))
    : s.facture.lines;
  const t = computeTotals(lines);
  return { ht: formatCents(t.netCents), tva: formatCents(t.vatCents), ttc: formatCents(t.grossCents) };
};
const jobs = scenarios.filter((s) => s.pdf !== 'sans-polices').map((s) => ({
  totaux: printed(s),
  id: s.id, type: s.pdf ?? 'texte', numero: s.facture.number, vendeur: s.facture.seller.name, client: s.facture.buyer.name,
  lignes: s.facture.lines.map((l) => [l.name, l.quantityMilli / 1000, (s.montantPdf ?? l.unitPrice4 / 10000).toFixed(2)]),
}));
writeFileSync(`${out}pdf-a-creer.json`, JSON.stringify(jobs));
execFileSync('python', [here('./creer_pdf.py'), out], { stdio: 'inherit' });
for (const s of scenarios.filter((x) => x.pdf === 'sans-polices')) {
  const doc = await PDFDocument.create();
  doc.addPage().drawText(`Facture ${s.facture.number}`, { x: 50, y: 780, font: await doc.embedFont(StandardFonts.Helvetica) });
  writeFileSync(`${out}${s.id}.pdf`, await doc.save());
}

function validate(file) {
  const run = spawnSync('java', ['-jar', jar, '--action', 'validate', '--source', file], { encoding: 'utf8', maxBuffer: 2e7 });
  const messages = [...run.stdout.matchAll(/<(error|warning|exception)\b[^>]*>([^<]*)</g)].map((m) => `${m[1]} : ${m[2].trim().slice(0, 220)}`);
  return { valide: run.status === 0, messages };
}

// 2. Le parcours : contrôles, conversion, envoi simulé, validation externe
const pa = new FakePa();
const submit = createSubmitter(pa);
const results = [];
for (const s of scenarios) {
  const f = s.facture;
  const issues = checkInvoice(f, TODAY);
  const r = { id: s.id, titre: s.titre, attendu: s.attendu, totalTTC: formatCents(computeTotals(f.lines).grossCents),
    controles: issues.map((i) => `${i.severity} ${i.code} : ${i.message}`) };
  if (issues.some((i) => i.severity === 'erreur')) r.obtenu = 'refusee';
  else {
    try {
      const file = await buildFacturX(readFileSync(`${out}${s.id}.pdf`), f);
      const target = `${out}${s.id}.facturx.pdf`;
      writeFileSync(target, file);
      const receipt = await submit({ sellerSiren: f.seller.siren, number: f.number, issueDate: f.issueDate, file,
        contentHash: createHash('sha256').update(buildXml(f)).digest('hex') });
      r.obtenu = receipt.status === 'deposee' ? 'transmise' : 'refusee';
      r.mustang = validate(target);
    } catch (error) {
      r.obtenu = 'refusee';
      r.erreur = error.message;
    }
  }
  results.push(r);
}
writeFileSync(`${out}resultats.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
