import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Invoice } from '@passerelio/core';
import { exampleInvoice } from '@passerelio/core/fixtures';
import { checkInvoice, isValidSiren } from '@passerelio/rules-fr';

const TODAY = '2026-11-26';
const run = (change: (i: Invoice) => void = () => {}, today = TODAY) => {
  const invoice = exampleInvoice();
  change(invoice);
  return checkInvoice(invoice, today);
};
const exempt = (i: Invoice, vatCategory: 'E' | 'AE', reason?: string) => {
  Object.assign(i.lines[0]!, { vatCategory, vatRateBp: 0, exemptionReason: reason });
  i.declaredTotals = undefined;
};

test("la facture d'exemple ne signale rien", () => {
  assert.deepEqual(run(), []);
});

test('clé de contrôle du SIREN', () => {
  assert.equal(isValidSiren('123456782'), true);
  assert.equal(isValidSiren('123456789'), false);
  assert.equal(isValidSiren('12345678'), false);
});

const failing: [string, (i: Invoice) => void][] = [
  ['NUMERO', (i) => { i.number = 'F  12'; }],
  ['NUMERO', (i) => { i.number = 'F#12'; }],
  ['NUMERO', (i) => { i.number = 'X'.repeat(36); }],
  ['DATE', (i) => { i.issueDate = '2026-02-30'; }],
  ['DATE', (i) => { i.issueDate = '2026-11-27'; }],
  ['DATE', (i) => { i.dueDate = '20/12/2026'; }],
  ['SIREN_VENDEUR', (i) => { i.seller.siren = undefined; }],
  ['SIREN_CLIENT', (i) => { i.buyer.siren = '111111111'; }],
  ['SIREN_CLIENT', (i) => { i.buyer.siren = undefined; }],
  ['PARTICULIER', (i) => { i.buyer.isIndividual = true; }],
  ['TVA_VENDEUR', (i) => { exempt(i, 'E', 'Exonération'); i.seller.vatId = undefined; }],
  ['FRANCHISE', (i) => { i.seller.vatFranchise = true; }],
  ['ETRANGER', (i) => { i.buyer.address.country = 'BE'; }],
  ['ADRESSE_ELECTRONIQUE', (i) => { i.seller.electronicAddress = undefined; }],
  ['ADRESSE_ELECTRONIQUE', (i) => { i.buyer.electronicAddress = undefined; }],
  ['DEVISE', (i) => { i.currency = 'USD'; }],
  ['ECHEANCE', (i) => { i.dueDate = undefined; }],
  ['AVOIR_REFERENCE', (i) => { i.typeCode = '381'; }],
  ['LIGNES', (i) => { i.lines = []; i.declaredTotals = undefined; }],
  ['LIGNE', (i) => { i.lines[0]!.name = ' '; }],
  ['LIGNE', (i) => { i.lines[0]!.quantityMilli = 0; }],
  ['TAUX_TVA', (i) => { i.lines[0]!.vatRateBp = 1900; i.declaredTotals = undefined; }],
  ['TAUX_TVA', (i) => { i.lines[0]!.vatCategory = 'E'; }],
  ['MOTIF_EXONERATION', (i) => { exempt(i, 'E'); }],
  ['TVA_VENDEUR', (i) => { i.seller.vatId = undefined; }],
  ['TVA_CLIENT', (i) => { exempt(i, 'AE', 'Autoliquidation'); }],
  ['TOTAUX', (i) => { i.declaredTotals!.grossCents += 1; }],
  ['ADRESSE', (i) => { i.buyer.address.city = ''; }],
];

for (const [index, [code, change]] of failing.entries()) {
  test(`signale ${code} (cas ${index + 1})`, () => {
    const issue = run(change).find((x) => x.code === code);
    assert.ok(issue, `${code} attendu`);
    assert.equal(issue.severity, 'erreur');
    assert.ok(issue.message.length > 10 && issue.source.length > 0);
  });
}

test('adresse de livraison incomplète : avertissement avant le 01/09/2027, erreur ensuite', () => {
  const change = (i: Invoice) => { i.deliveryAddress = { line1: '', postcode: '', city: 'Lille', country: 'FR' }; };
  assert.equal(run(change).find((x) => x.code === 'ADRESSE_LIVRAISON')?.severity, 'avertissement');
  assert.equal(run(change, '2027-09-01').find((x) => x.code === 'ADRESSE_LIVRAISON')?.severity, 'erreur');
});

test('franchise de TVA sans numéro de TVA : acceptée', () => {
  assert.deepEqual(run((i) => { exempt(i, 'E', 'Franchise'); i.seller.vatId = undefined; i.seller.vatFranchise = true; }), []);
});

test('les messages disent quoi corriger', () => {
  assert.match(run((i) => { i.number = 'F#é'; })[0]!.message, /# é/);
  const rounding = run((i) => {
    i.lines = [1, 2, 3].map(() => ({ ...i.lines[0]!, quantityMilli: 1000, unitPrice4: 300 }));
    i.declaredTotals = { netCents: 9, vatCents: 3, grossCents: 12 };
  });
  assert.match(rounding.find((x) => x.code === 'TOTAUX')!.message, /ligne par ligne/);
});

test('chaque mention de paiement absente est une erreur (BR-FR-05)', () => {
  const issues = run((i) => { i.notes = []; });
  assert.deepEqual(issues.map((x) => [x.field, x.severity]),
    [['notePmt', 'erreur'], ['notePmd', 'erreur'], ['noteAab', 'erreur']]);
});
