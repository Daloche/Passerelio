import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { exampleInvoice } from '@passerelio/core/fixtures';
import { amountsIn, buildFacturX, compareWithText, PdfRefused } from '@passerelio/facturx';
import { fontPath, samplePdf } from './sample.ts';

test('lit les montants dans les écritures courantes', () => {
  for (const written of ['1 440,00', '1 440,00', '1.440,00', '1,440.00', '1440.00', '-1440,00 €'])
    assert.ok(amountsIn(`Total ${written}`).has(144_000), written);
});

test('texte concordant : aucun désaccord', () => {
  assert.deepEqual(compareWithText('Facture F-2026-0412 HT 1 200,00 TTC 1 440,00', exampleInvoice()), []);
});

test('numéro ou totaux différents : signalés', () => {
  assert.equal(compareWithText('Facture F-1 HT 12 000,00 TTC 14 400,00', exampleInvoice()).length, 3);
});

test('refuse un PDF sans texte (scan)', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  await assert.rejects(buildFacturX(await doc.save(), exampleInvoice()), (e: unknown) =>
    e instanceof PdfRefused && /texte/.test(e.message));
});

test('refuse un PDF qui contredit les données', { skip: !fontPath }, async () => {
  const invoice = exampleInvoice();
  invoice.lines[0]!.unitPrice4 = 1_000_000;
  await assert.rejects(buildFacturX(await samplePdf(), invoice), (e: unknown) =>
    e instanceof PdfRefused && /total TTC/.test(e.message));
});
