// Vérifie la structure produite. Cela ne prouve PAS la conformité : voir facturx.conformite.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { exampleInvoice } from '@passerelio/core/fixtures';
import { buildFacturX, buildXml, PdfRefused } from '@passerelio/facturx';
import { fontPath, samplePdf } from './sample.ts';

test('le XML porte le cadre, les SIREN et les totaux', () => {
  const xml = buildXml(exampleInvoice());
  assert.match(xml, /<ram:ID>S1<\/ram:ID>/);
  assert.match(xml, /<ram:ID schemeID="0002">123456782<\/ram:ID>/);
  assert.match(xml, /<ram:GrandTotalAmount>1440\.00<\/ram:GrandTotalAmount>/);
  assert.match(xml, /<ram:BilledQuantity unitCode="DAY">2\.000<\/ram:BilledQuantity>/);
  assert.match(xml, /<ram:URIID schemeID="0225">987654324<\/ram:URIID>/);
  assert.doesNotMatch(xml, /DueDateTypeCode/);
});

test('TVA sur les débits : code 5', () => {
  const invoice = { ...exampleInvoice(), vatOnDebits: true };
  assert.match(buildXml(invoice), /<ram:DueDateTypeCode>5<\/ram:DueDateTypeCode>/);
});

test('les textes saisis sont échappés', () => {
  const invoice = exampleInvoice();
  invoice.buyer.name = 'A & <B>\u0001';
  assert.match(buildXml(invoice), /<ram:Name>A &amp; &lt;B&gt;<\/ram:Name>/);
});

test('le XML est joint au PDF avec métadonnées et profil couleur', { skip: !fontPath }, async () => {
  const result = await buildFacturX(await samplePdf(), exampleInvoice());
  const doc = await PDFDocument.load(result, { updateMetadata: false });
  for (const key of ['AF', 'Metadata', 'OutputIntents', 'Names'])
    assert.ok(doc.catalog.has(PDFName.of(key)), key);
  assert.equal(doc.getTitle(), 'Facture F-2026-0412');
  assert.match(Buffer.from(result).toString('latin1'), /<pdfaid:part>3<\/pdfaid:part>/);
});

test('refuse un PDF dont les polices ne sont pas incorporées', async () => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText('x', { font: await doc.embedFont(StandardFonts.Helvetica) });
  await assert.rejects(buildFacturX(await doc.save(), exampleInvoice()), (e: unknown) =>
    e instanceof PdfRefused && /Helvetica/.test(e.message));
});

test('refuse un fichier qui n’est pas un PDF', async () => {
  await assert.rejects(buildFacturX(new TextEncoder().encode('bonjour'), exampleInvoice()), PdfRefused);
});

test('refuse un PDF déjà converti', { skip: !fontPath }, async () => {
  const once = await buildFacturX(await samplePdf(), exampleInvoice());
  await assert.rejects(buildFacturX(once, exampleInvoice()), PdfRefused);
});
