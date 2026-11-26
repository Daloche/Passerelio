import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fontPath, samplePdf } from '../../../packages/facturx/test/sample.ts';
import { emptyForm, parseDecimal, toInvoice } from '../lib/form.ts';
import type { InvoiceForm } from '../lib/form.ts';
import { analyse, createSender, Refused, verify } from '../lib/service.ts';
import { exampleForm } from './example.ts';

const NOW = new Date('2026-11-26T12:00:00Z');

test('lit les nombres à la française sans arrondir', () => {
  assert.equal(parseDecimal('1 234,5', 2), 123_450);
  assert.equal(parseDecimal('0.0050', 4), 50);
  for (const bad of ['', 'abc', '1,234', '-3', '1.2.3']) assert.equal(parseDecimal(bad, 2), null, bad);
});

test('saisie vide : erreurs de saisie, aucune valeur devinée', () => {
  assert.ok(toInvoice(emptyForm()).errors.some((e) => e.field === 'totalGross'));
});

test('refuse un fichier trop lourd ou qui n’est pas un PDF', async () => {
  await assert.rejects(analyse(new TextEncoder().encode('bonjour')), Refused);
  await assert.rejects(analyse(new Uint8Array(6 * 1024 * 1024)), /5 Mo/);
});

test('facture saisie correctement : prête, puis déposée', { skip: !fontPath }, async () => {
  const pdf = await samplePdf();
  const result = await verify(pdf, exampleForm(), NOW);
  assert.deepEqual(result.issues, []);
  assert.equal(result.totals.gross, '1440.00');
  const { receipt } = await createSender()(pdf, exampleForm(), true, NOW);
  assert.equal(receipt.status, 'deposee');
});

test('envoi impossible sans confirmation ou avec une erreur', { skip: !fontPath }, async () => {
  const pdf = await samplePdf();
  const send = createSender();
  await assert.rejects(send(pdf, exampleForm(), false, NOW), /Confirmez/);
  const wrong: InvoiceForm = { ...exampleForm(), dueDate: '' };
  await assert.rejects(send(pdf, wrong, true, NOW), /corriger/);
});

test('même numéro avec un autre contenu : refus expliqué', { skip: !fontPath }, async () => {
  const pdf = await samplePdf();
  const send = createSender();
  await send(pdf, exampleForm(), true, NOW);
  await assert.rejects(send(pdf, { ...exampleForm(), deliveryDate: '2026-11-19' }, true, NOW), /déjà été transmise/);
});
