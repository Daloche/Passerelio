import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSubmitter, DuplicateInvoice, FakePa, PaUnavailable } from '@passerelio/pa';
import type { Submission } from '@passerelio/pa';

const submission = (over: Partial<Submission> = {}): Submission => ({
  sellerSiren: '123456782', number: 'F-2026-0412', issueDate: '2026-11-20',
  file: new Uint8Array([1, 2, 3]), contentHash: 'a', ...over,
});

test('envoi puis lecture du statut', async () => {
  const pa = new FakePa();
  const receipt = await createSubmitter(pa)(submission());
  assert.equal(receipt.status, 'deposee');
  assert.equal((await pa.getStatus(receipt.id)).status, 'deposee');
});

test('double clic : un seul envoi', async () => {
  const pa = new FakePa();
  const submit = createSubmitter(pa);
  const [a, b] = await Promise.all([submit(submission()), submit(submission())]);
  assert.equal(a.id, b.id);
  assert.equal(pa.depositCount, 1);
});

test('panne : l’erreur remonte et un nouvel essai réussit', async () => {
  const pa = new FakePa();
  pa.failNext('indisponible');
  const submit = createSubmitter(pa);
  await assert.rejects(submit(submission()), PaUnavailable);
  assert.equal((await submit(submission())).status, 'deposee');
  assert.equal(pa.depositCount, 1);
});

test('réponse perdue après dépôt : le nouvel essai ne crée pas de doublon', async () => {
  const pa = new FakePa();
  pa.failNext('reponse-perdue');
  const submit = createSubmitter(pa);
  await assert.rejects(submit(submission()), PaUnavailable);
  await submit(submission());
  assert.equal(pa.depositCount, 1);
});

test('même numéro, même année, contenu différent : refusé (G1.45)', async () => {
  const submit = createSubmitter(new FakePa());
  await submit(submission());
  await assert.rejects(submit(submission({ contentHash: 'b' })), DuplicateInvoice);
});

test('même numéro une autre année : accepté', async () => {
  const pa = new FakePa();
  const submit = createSubmitter(pa);
  await submit(submission());
  await submit(submission({ issueDate: '2027-01-05', contentHash: 'b' }));
  assert.equal(pa.depositCount, 2);
});

test('rejet avec motif, puis correction acceptée', async () => {
  const pa = new FakePa();
  pa.failNext('rejet');
  const submit = createSubmitter(pa);
  const rejected = await submit(submission());
  assert.equal(rejected.status, 'rejetee');
  assert.ok(rejected.reason);
  assert.equal((await submit(submission({ contentHash: 'b' }))).status, 'deposee');
});
