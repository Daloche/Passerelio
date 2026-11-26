// Données saisies → contrôles → Factur-X → PA simulée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { exampleInvoice } from '@passerelio/core/fixtures';
import { checkInvoice } from '@passerelio/rules-fr';
import { createSubmitter, FakePa } from '@passerelio/pa';
import { buildFacturX, buildXml } from '@passerelio/facturx';
import { fontPath, samplePdf } from './sample.ts';

test('parcours complet jusqu’à la PA simulée', { skip: !fontPath }, async () => {
  const invoice = exampleInvoice();
  assert.deepEqual(checkInvoice(invoice, '2026-11-26'), []);

  const pa = new FakePa();
  const receipt = await createSubmitter(pa)({
    sellerSiren: invoice.seller.siren!,
    number: invoice.number,
    issueDate: invoice.issueDate,
    file: await buildFacturX(await samplePdf(), invoice),
    contentHash: createHash('sha256').update(buildXml(invoice)).digest('hex'),
  });
  assert.equal(receipt.status, 'deposee');
  assert.equal(pa.depositCount, 1);
});
