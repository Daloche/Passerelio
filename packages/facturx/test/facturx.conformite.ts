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
import { exampleInvoice } from '@passerelio/core/fixtures';
import { buildFacturX } from '@passerelio/facturx';
import { fontPath, samplePdf } from './sample.ts';

const jar = fileURLToPath(new URL('../../../tools/Mustang-CLI.jar', import.meta.url));

test('Mustang accepte le Factur-X produit', async () => {
  assert.ok(existsSync(jar), 'Validateur absent : lancez `npm run mustang`.');
  assert.ok(fontPath, 'Aucune police TrueType trouvée pour le PDF d’essai.');
  const dir = await mkdtemp(join(tmpdir(), 'passerelio-'));
  try {
    const file = join(dir, 'facture.pdf');
    await writeFile(file, await buildFacturX(await samplePdf(), exampleInvoice()));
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
