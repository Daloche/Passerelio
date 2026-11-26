// Garde-fou : le PDF doit contenir du texte, le numéro et les totaux déclarés.
// Ce n'est pas une reconnaissance des champs : un montant présent ailleurs sur la page passe.
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { computeTotals, formatCents } from '@passerelio/core';
import type { Invoice } from '@passerelio/core';

export async function extractText(pdf: Uint8Array): Promise<string> {
  // pdf.js s'approprie le tampon reçu : on lui donne une copie.
  const task = getDocument({ data: new Uint8Array(pdf), verbosity: VerbosityLevel.ERRORS });
  try {
    const doc = await task.promise;
    const parts: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      for (const item of content.items) if ('str' in item) parts.push(item.str, item.hasEOL ? '\n' : ' ');
    }
    return parts.join('');
  } finally {
    await task.destroy();
  }
}

/** Montants à deux décimales trouvés dans le texte, en centimes et sans signe. */
export function amountsIn(text: string): Set<number> {
  const found = new Set<number>();
  // milliers séparés par espace, point ou virgule, ou non séparés
  const pattern = /(?<![\d.,])(\d{1,3}(?:[   .,]\d{3})+|\d+)[.,](\d{2})(?!\d)/g;
  for (const match of text.matchAll(pattern)) {
    const units = match[1]!.replace(/\D/g, '');
    found.add(Number(units) * 100 + Number(match[2]));
    // « 2 450,00 » peut aussi être « quantité 2, prix 450,00 » : on retient les deux lectures.
    const last = match[1]!.split(/[   ]/).at(-1)!;
    if (/^\d+$/.test(last)) found.add(Number(last) * 100 + Number(match[2]));
  }
  return found;
}

/** Rend la liste des désaccords entre le PDF et les données ; vide si rien à signaler. */
export function compareWithText(text: string, invoice: Invoice): string[] {
  const problems: string[] = [];
  const compact = (value: string) => value.replace(/\s/g, '').toLowerCase();
  if (!compact(text).includes(compact(invoice.number)))
    problems.push(`le numéro ${invoice.number} est introuvable`);
  const amounts = amountsIn(text);
  const totals = computeTotals(invoice.lines);
  for (const [label, cents] of [['HT', totals.netCents], ['TTC', totals.grossCents]] as const)
    if (!amounts.has(Math.abs(cents))) problems.push(`le total ${label} ${formatCents(cents)} € est introuvable`);
  return problems;
}
