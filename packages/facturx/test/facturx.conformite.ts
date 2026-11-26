// Validation par le validateur externe Mustang (Java), téléchargé avec `npm run mustang`.
// Lancement : npm run test:conformite
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Invoice } from '@passerelio/core';
import { exampleInvoice } from '@passerelio/core/fixtures';
import { buildFacturX, renderPdf } from '@passerelio/facturx';
import { fontPath, samplePdf } from './sample.ts';

const jar = fileURLToPath(new URL('../../../tools/Mustang-CLI.jar', import.meta.url));

const zeroVat = (i: Invoice, vatCategory: 'E' | 'AE', exemptionReason: string) => {
  Object.assign(i.lines[0]!, { vatCategory, vatRateBp: 0, exemptionReason });
  i.declaredTotals = undefined;
};
const cases: [string, (i: Invoice) => void, (string[] | 'créé')?][] = [
  ["PDF créé par l'application", () => {}, 'créé'],
  ['facture', () => {}],
  ['avoir', (i) => { i.typeCode = '381'; i.precedingInvoice = { number: 'F-2026-0400', date: '2026-11-01' }; }],
  ['autoliquidation', (i) => { zeroVat(i, 'AE', 'Autoliquidation'); i.buyer.vatId = 'FR00987654324'; },
    ['F-2026-0412', 'HT 1 200,00', 'TTC 1 200,00']],
  ['franchise sans numéro de TVA', (i) => { zeroVat(i, 'E', 'Franchise'); i.seller.vatId = undefined; i.seller.vatFranchise = true; },
    ['F-2026-0412', 'HT 1 200,00', 'TTC 1 200,00']],
];

for (const [label, change, content] of cases) test(`Mustang accepte : ${label}`, async () => {
  assert.ok(existsSync(jar), 'Validateur absent : lancez `npm run mustang`.');
  assert.ok(fontPath, 'Aucune police TrueType trouvée pour le PDF d’essai.');
  const dir = await mkdtemp(join(tmpdir(), 'passerelio-'));
  try {
    const file = join(dir, 'facture.pdf');
    const invoice = exampleInvoice();
    change(invoice);
    const source = content === 'créé' ? await renderPdf(invoice) : await samplePdf(content);
    await writeFile(file, await buildFacturX(source, invoice));
    const report = await new Promise<{ code: number; output: string }>((resolve) => {
      execFile('java', ['-jar', jar, '--action', 'validate', '--source', file], { maxBuffer: 20_000_000 },
        (error, stdout, stderr) => resolve({ code: error ? 1 : 0, output: stdout + stderr }));
    });
    assert.equal(report.code, 0, report.output);
    // Les règles françaises manquantes ne remontent qu'en avertissement.
    assert.doesNotMatch(report.output, /<(error|warning)[^>]*>[^<]*BR-FR/, report.output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
