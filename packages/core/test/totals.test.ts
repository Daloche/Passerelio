import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals, lineNetCents, formatCents } from '@passerelio/core';
import type { Line } from '@passerelio/core';

const line = (over: Partial<Line> = {}): Line => ({
  name: 'Prestation', quantityMilli: 1000, unitCode: 'C62', unitPrice4: 1_000_000,
  vatCategory: 'S', vatRateBp: 2000, ...over,
});

test('montant de ligne : quantité × prix, moins la remise', () => {
  assert.equal(lineNetCents(line({ quantityMilli: 2500 })), 25_000); // 2,5 × 100 €
  assert.equal(lineNetCents(line({ discountCents: 150 })), 9_850);
});

test('arrondi au centime le plus proche, demi vers le haut', () => {
  assert.equal(lineNetCents(line({ unitPrice4: 50 })), 1); // 0,0050 €
  assert.equal(lineNetCents(line({ unitPrice4: 49 })), 0);
});

test('la TVA est calculée par taux sur la somme des bases', () => {
  const l = line({ unitPrice4: 300, vatRateBp: 2000 }); // 0,03 €
  const t = computeTotals([l, l, l, line({ vatRateBp: 550 })]);
  assert.deepEqual(t.breakdown.map((b) => [b.vatRateBp, b.baseCents, b.vatCents]), [
    [2000, 9, 2],
    [550, 10_000, 550],
  ]);
  assert.equal(t.netCents, 10_009);
  assert.equal(t.vatCents, 552);
  assert.equal(t.grossCents, 10_561);
});

test('catégorie exonérée : pas de TVA', () => {
  const t = computeTotals([line({ vatCategory: 'E', vatRateBp: 0 })]);
  assert.equal(t.vatCents, 0);
  assert.equal(t.grossCents, 10_000);
});

test('formatage en euros sans calcul à virgule flottante', () => {
  assert.equal(formatCents(5), '0.05');
  assert.equal(formatCents(123_456), '1234.56');
  assert.equal(formatCents(-5), '-0.05');
});
