// Saisie de l'écran (textes) → modèle de facture (entiers). Aucune valeur n'est devinée.
import type { Address, Invoice, Line, Party, VatCategory } from '@passerelio/core';

export interface PartyForm {
  name: string; siren: string; vatId: string; eAddress: string;
  line1: string; postcode: string; city: string; country: string;
}

export interface LineForm {
  name: string; quantity: string; unit: string; price: string; discount: string;
  vatCategory: VatCategory; rate: string; reason: string;
}

export interface InvoiceForm {
  number: string; typeCode: '380' | '381'; issueDate: string; dueDate: string; deliveryDate: string;
  businessProcess: 'B1' | 'S1' | 'M1'; vatOnDebits: boolean;
  seller: PartyForm; vatFranchise: boolean;
  buyer: PartyForm; buyerIsIndividual: boolean;
  otherDelivery: boolean; delivery: { line1: string; postcode: string; city: string };
  precedingNumber: string; precedingDate: string;
  lines: LineForm[];
  totalNet: string; totalVat: string; totalGross: string;
  notePmt: string; notePmd: string; noteAab: string;
}

export interface FieldError { field: string; message: string }

const emptyParty = (): PartyForm => ({ name: '', siren: '', vatId: '', eAddress: '', line1: '', postcode: '', city: '', country: 'FR' });
export const emptyLine = (): LineForm => ({ name: '', quantity: '1', unit: 'C62', price: '', discount: '', vatCategory: 'S', rate: '20', reason: '' });
export const emptyForm = (): InvoiceForm => ({
  number: '', typeCode: '380', issueDate: '', dueDate: '', deliveryDate: '',
  businessProcess: 'S1', vatOnDebits: false,
  seller: emptyParty(), vatFranchise: false, buyer: emptyParty(), buyerIsIndividual: false,
  otherDelivery: false, delivery: { line1: '', postcode: '', city: '' },
  precedingNumber: '', precedingDate: '', lines: [emptyLine()],
  totalNet: '', totalVat: '', totalGross: '', notePmt: '', notePmd: '', noteAab: '',
});

/** « 1 234,5 » avec 2 décimales → 123450. Rend null si ce n'est pas un nombre exact à cette échelle. */
export function parseDecimal(input: string, places: number): number | null {
  const text = input.replace(/[\s  €%]/g, '').replace(',', '.');
  const match = /^(\d{1,9})(?:\.(\d+))?$/.exec(text);
  if (!match || (match[2]?.length ?? 0) > places) return null;
  return Number(match[1]) * 10 ** places + Number((match[2] ?? '').padEnd(places, '0') || '0');
}

const optional = (value: string) => value.trim() || undefined;

function party(form: PartyForm): Party {
  const eAddress = form.eAddress.replace(/\s/g, '');
  return {
    name: form.name.trim(),
    siren: optional(form.siren.replace(/\s/g, '')),
    vatId: optional(form.vatId.replace(/\s/g, '').toUpperCase()),
    electronicAddress: eAddress ? { scheme: '0225', value: eAddress } : undefined,
    address: address(form),
  };
}

const address = (a: { line1: string; postcode: string; city: string; country?: string }): Address => ({
  line1: a.line1.trim(), postcode: a.postcode.trim(), city: a.city.trim(),
  country: (a.country ?? 'FR').trim().toUpperCase(),
});

export function toInvoice(form: InvoiceForm): { invoice: Invoice; errors: FieldError[] } {
  const errors: FieldError[] = [];
  const number = (field: string, value: string, places: number, fallback?: number): number => {
    if (!value.trim() && fallback !== undefined) return fallback;
    const parsed = parseDecimal(value, places);
    if (parsed === null) {
      errors.push({ field, message: `Nombre attendu, avec ${places} décimales au plus.` });
      return 0;
    }
    return parsed;
  };

  const lines: Line[] = form.lines.map((l, i) => ({
    name: l.name.trim(),
    quantityMilli: number(`lines.${i}.quantity`, l.quantity, 3),
    unitCode: l.unit,
    unitPrice4: number(`lines.${i}.price`, l.price, 4),
    discountCents: number(`lines.${i}.discount`, l.discount, 2, 0) || undefined,
    vatCategory: l.vatCategory,
    vatRateBp: l.vatCategory === 'S' ? number(`lines.${i}.rate`, l.rate, 2) : 0,
    exemptionReason: optional(l.reason),
  }));

  // Les trois totaux sont lus sur le document : ils servent à détecter une erreur de saisie.
  const declaredTotals = {
    netCents: number('totalNet', form.totalNet, 2),
    vatCents: number('totalVat', form.totalVat, 2),
    grossCents: number('totalGross', form.totalGross, 2),
  };

  const notes = ([['PMT', form.notePmt], ['PMD', form.notePmd], ['AAB', form.noteAab]] as const)
    .filter(([, text]) => text.trim())
    .map(([subject, text]) => ({ subject, text: text.trim() }));

  const invoice: Invoice = {
    number: form.number.trim(),
    typeCode: form.typeCode,
    issueDate: form.issueDate,
    dueDate: optional(form.dueDate),
    deliveryDate: optional(form.deliveryDate),
    currency: 'EUR',
    businessProcess: form.businessProcess,
    vatOnDebits: form.vatOnDebits,
    seller: { ...party(form.seller), vatFranchise: form.vatFranchise },
    buyer: { ...party(form.buyer), isIndividual: form.buyerIsIndividual },
    deliveryAddress: form.otherDelivery ? address(form.delivery) : undefined,
    precedingInvoice: form.typeCode === '381' && form.precedingNumber.trim()
      ? { number: form.precedingNumber.trim(), date: optional(form.precedingDate) } : undefined,
    lines,
    notes,
    declaredTotals,
  };
  return { invoice, errors };
}
