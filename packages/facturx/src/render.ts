// Met en page le PDF d'une facture créée dans l'application. Police DejaVu (libre) incorporée.
import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import type { PDFFont, PDFPage } from 'pdf-lib';
import { computeTotals, formatCents, lineNetCents } from '@passerelio/core';
import type { Invoice, Party } from '@passerelio/core';

const WIDTH = 595;
const HEIGHT = 842;
const MARGIN = 40;

/** 123456 → « 1 234,56 » */
export const frenchAmount = (cents: number) =>
  formatCents(cents).replace('.', ',').replace(/\B(?=(\d{3})+(?=,))/g, ' ');

/** entier à échelle fixe → texte sans zéros inutiles : 2500 à 3 décimales = « 2,5 » */
function trimmed(value: number, places: number, keep = 0): string {
  const [units, decimals = ''] = (value / 10 ** places).toFixed(places).split('.');
  const short = decimals.replace(/0+$/, '').padEnd(keep, '0');
  return short ? `${units},${short}` : units!;
}

const frenchDate = (iso: string) => iso.split('-').reverse().join('/');

export async function renderPdf(invoice: Invoice): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(await readFile(new URL('../assets/DejaVuSans.ttf', import.meta.url)), { subset: true });
  const bold = await doc.embedFont(await readFile(new URL('../assets/DejaVuSans-Bold.ttf', import.meta.url)), { subset: true });
  const supported = new Set(regular.getCharacterSet());

  let page: PDFPage = doc.addPage([WIDTH, HEIGHT]);
  let y = HEIGHT - MARGIN;

  // Un caractère absent de la police rendrait le fichier non conforme : il est remplacé.
  const clean = (value: string) =>
    [...value.replace(/\s/g, ' ')].map((c) => (supported.has(c.codePointAt(0)!) ? c : '?')).join('');

  function wrap(value: string, font: PDFFont, size: number, width: number): string[] {
    const lines: string[] = [];
    let current = '';
    for (const word of clean(value).split(' ')) {
      let rest = word;
      const joined = current ? `${current} ${rest}` : rest;
      if (font.widthOfTextAtSize(joined, size) <= width) { current = joined; continue; }
      if (current) lines.push(current);
      // mot plus large que la colonne : coupé
      while (font.widthOfTextAtSize(rest, size) > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      current = rest;
    }
    lines.push(current);
    return lines;
  }

  const room = (needed: number) => {
    if (y - needed < MARGIN) {
      page = doc.addPage([WIDTH, HEIGHT]);
      y = HEIGHT - MARGIN;
    }
  };
  const draw = (value: string, x: number, size = 9, font = regular) => page.drawText(value, { x, y, size, font });
  const right = (value: string, edge: number, size = 9, font = regular) =>
    draw(value, edge - font.widthOfTextAtSize(value, size), size, font);

  function paragraph(value: string, size = 9, font = regular) {
    for (const line of wrap(value, font, size, WIDTH - 2 * MARGIN)) {
      room(size + 5);
      draw(line, MARGIN, size, font);
      y -= size + 5;
    }
  }

  const isCredit = invoice.typeCode === '381';
  paragraph(`${isCredit ? 'Avoir' : 'Facture'} ${invoice.number}`, 18, bold);
  paragraph([
    `Date d'émission : ${frenchDate(invoice.issueDate)}`,
    invoice.dueDate && `Échéance : ${frenchDate(invoice.dueDate)}`,
    invoice.deliveryDate && `Livraison ou prestation : ${frenchDate(invoice.deliveryDate)}`,
  ].filter(Boolean).join('  ·  '));
  paragraph({ B1: 'Nature : livraison de biens', S1: 'Nature : prestation de services', M1: 'Nature : biens et services' }[invoice.businessProcess]);
  if (invoice.precedingInvoice) paragraph(`Corrige la facture ${invoice.precedingInvoice.number}`);

  const partyLines = (title: string, p: Party) => [
    title, p.name, p.address.line1, `${p.address.postcode} ${p.address.city} (${p.address.country})`,
    p.siren && `SIREN : ${p.siren}`, p.vatId && `TVA : ${p.vatId}`,
    p.electronicAddress && `Adresse électronique : ${p.electronicAddress.value}`,
  ].filter((v): v is string => Boolean(v)).flatMap((v) => wrap(v, regular, 9, 240));
  const seller = partyLines('VENDEUR', invoice.seller);
  const buyer = partyLines('CLIENT', invoice.buyer);
  y -= 12;
  for (let i = 0; i < Math.max(seller.length, buyer.length); i++) {
    room(14);
    if (seller[i]) draw(seller[i]!, MARGIN);
    if (buyer[i]) draw(buyer[i]!, 310);
    y -= 14;
  }
  if (invoice.deliveryAddress) {
    const a = invoice.deliveryAddress;
    paragraph(`Adresse de livraison : ${a.line1}, ${a.postcode} ${a.city}`);
  }

  // désignation | quantité | prix unitaire | TVA | total HT
  const edges = { qty: 345, price: 430, vat: 480, total: WIDTH - MARGIN };
  const header = () => {
    draw('Désignation', MARGIN, 9, bold);
    right('Qté', edges.qty, 9, bold);
    right('Prix HT', edges.price, 9, bold);
    right('TVA', edges.vat, 9, bold);
    right('Total HT', edges.total, 9, bold);
    y -= 16;
  };
  y -= 12;
  room(40);
  header();
  const units: Record<string, string> = { HUR: ' h', DAY: ' j' };
  for (const line of invoice.lines) {
    const label = wrap(line.name, regular, 9, 250);
    const height = label.length * 13;
    if (y - height < MARGIN) { room(height + 20); header(); }
    right(`${trimmed(line.quantityMilli, 3)}${units[line.unitCode] ?? ''}`, edges.qty);
    right(trimmed(line.unitPrice4, 4, 2), edges.price);
    right(line.vatCategory === 'S' ? `${trimmed(line.vatRateBp, 2)} %` : '0 %', edges.vat);
    right(frenchAmount(lineNetCents(line)), edges.total);
    for (const part of label) { draw(part, MARGIN); y -= 13; }
    if (line.discountCents) { draw(`Remise : -${frenchAmount(line.discountCents)} €`, MARGIN + 10, 8); y -= 12; }
  }

  const totals = computeTotals(invoice.lines);
  y -= 10;
  const rows: [string, number, PDFFont][] = [
    ['Total HT', totals.netCents, regular],
    ...totals.breakdown.filter((t) => t.vatRateBp > 0).map(
      (t): [string, number, PDFFont] => [`TVA ${trimmed(t.vatRateBp, 2)} % sur ${frenchAmount(t.baseCents)} €`, t.vatCents, regular]),
    ['Total TVA', totals.vatCents, regular],
    ['Total TTC', totals.grossCents, bold],
  ];
  for (const [label, cents, font] of rows) {
    room(14);
    right(label, 430, 9, font);
    right(`${frenchAmount(cents)} €`, edges.total, 9, font);
    y -= 14;
  }

  y -= 14;
  for (const reason of new Set(invoice.lines.map((l) => l.exemptionReason).filter(Boolean))) paragraph(reason!);
  if (invoice.seller.vatFranchise) paragraph('TVA non applicable, art. 293 B du CGI');
  if (invoice.vatOnDebits) paragraph("Option pour le paiement de la TVA d'après les débits");
  for (const note of invoice.notes ?? []) paragraph(note.text, 8);

  return doc.save();
}
