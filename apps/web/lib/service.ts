// Logique serveur, indépendante de Next.js. La PA est simulée et rien n'est conservé sur disque.
import { createHash } from 'node:crypto';
import { computeTotals, formatCents } from '@passerelio/core';
import { buildFacturX, buildXml, compareWithText, frenchAmount, inspectPdf, PdfRefused, renderPdf } from '@passerelio/facturx';
import { createSubmitter, DuplicateInvoice, FakePa, PaUnavailable } from '@passerelio/pa';
import { checkInvoice } from '@passerelio/rules-fr';
import type { Issue } from '@passerelio/rules-fr';
import { toInvoice } from './form.ts';
import type { InvoiceForm } from './form.ts';

export const MAX_BYTES = 5 * 1024 * 1024;

export class Refused extends Error {}

export interface Verification {
  issues: Issue[];
  totals: { net: string; vat: string; gross: string };
  ready: boolean;
}

export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);

async function readText(pdf: Uint8Array): Promise<string> {
  if (pdf.length > MAX_BYTES) throw new Refused('Fichier trop lourd : 5 Mo au plus.');
  if (Buffer.from(pdf.subarray(0, 5)).toString('latin1') !== '%PDF-')
    throw new Refused("Ce fichier n'est pas un PDF.");
  try {
    return await inspectPdf(pdf);
  } catch (error) {
    if (error instanceof PdfRefused) throw new Refused(error.message);
    throw new Refused('PDF illisible. Exportez-le de nouveau depuis votre logiciel.');
  }
}

export async function analyse(pdf: Uint8Array): Promise<void> {
  await readText(pdf);
}

export async function verify(pdf: Uint8Array, form: InvoiceForm, now = new Date()): Promise<Verification> {
  const text = await readText(pdf);
  const { invoice, errors } = toInvoice(form);
  const issues: Issue[] = errors.map((e) => ({ ...e, code: 'SAISIE', severity: 'erreur', source: 'Saisie' }));
  // Tant que la saisie est illisible, les autres contrôles porteraient sur des zéros.
  if (!errors.length) {
    issues.push(...checkInvoice(invoice, today(now)));
    for (const problem of compareWithText(text, invoice))
      issues.push({ code: 'PDF', severity: 'erreur', field: 'number', source: 'Comparaison avec le PDF', message: `Dans le PDF, ${problem}.` });
  }
  const totals = computeTotals(invoice.lines);
  return {
    issues,
    totals: { net: formatCents(totals.netCents), vat: formatCents(totals.vatCents), gross: formatCents(totals.grossCents) },
    ready: !issues.some((i) => i.severity === 'erreur'),
  };
}

/** Facture créée dans l'application : les totaux viennent des lignes et le PDF est produit ici. */
export async function create(form: InvoiceForm, now = new Date()) {
  const computed = computeTotals(toInvoice(form).invoice.lines);
  const filled: InvoiceForm = {
    ...form,
    totalNet: frenchAmount(computed.netCents),
    totalVat: frenchAmount(computed.vatCents),
    totalGross: frenchAmount(computed.grossCents),
  };
  const { invoice, errors } = toInvoice(filled);
  const issues: Issue[] = errors.map((e) => ({ ...e, code: 'SAISIE', severity: 'erreur', source: 'Saisie' }));
  if (!errors.length) issues.push(...checkInvoice(invoice, today(now)));
  const ready = !issues.some((i) => i.severity === 'erreur');
  return {
    issues,
    totals: { net: formatCents(computed.netCents), vat: formatCents(computed.vatCents), gross: formatCents(computed.grossCents) },
    ready,
    form: filled,
    pdf: ready ? await renderPdf(invoice) : undefined,
  };
}

/** Produit le Factur-X sans rien transmettre. */
export async function generate(pdf: Uint8Array, form: InvoiceForm, confirmed: boolean, now = new Date()): Promise<Uint8Array> {
  if (!confirmed) throw new Refused('Confirmez avoir comparé les données avec le PDF.');
  if (!(await verify(pdf, form, now)).ready) throw new Refused('Des erreurs restent à corriger.');
  return buildFacturX(pdf, toInvoice(form).invoice, now);
}

export function createSender(pa = new FakePa()) {
  const submit = createSubmitter(pa);
  return async function send(pdf: Uint8Array, form: InvoiceForm, confirmed: boolean, now = new Date()) {
    const file = await generate(pdf, form, confirmed, now);
    const { invoice } = toInvoice(form);
    try {
      const receipt = await submit({
        sellerSiren: invoice.seller.siren!,
        number: invoice.number,
        issueDate: invoice.issueDate,
        file,
        contentHash: createHash('sha256').update(buildXml(invoice)).digest('hex'),
      });
      return { receipt, file };
    } catch (error) {
      if (error instanceof DuplicateInvoice || error instanceof PaUnavailable) throw new Refused(error.message);
      throw error;
    }
  };
}
