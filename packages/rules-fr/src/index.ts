// Contrôles français. Sources « G… » : annexe 7 (règles de gestion V1.9) des
// spécifications externes v3.2 du 30/04/2026, publiées sur impots.gouv.fr.
import { computeTotals, formatCents } from '@passerelio/core';
import type { Address, Invoice } from '@passerelio/core';

export interface Issue {
  code: string;
  severity: 'erreur' | 'avertissement';
  /** chemin du champ à corriger */
  field: string;
  message: string;
  source: string;
}

// G1.24, en centièmes de pour cent
const VAT_RATES_BP = new Set([0, 1000, 1300, 2000, 850, 1960, 210, 550, 700, 2060, 105, 90, 175, 920, 960]);

/** Clé de Luhn des numéros SIREN. */
export function isValidSiren(siren: string): boolean {
  if (!/^\d{9}$/.test(siren)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const digit = Number(siren[i]) * (i % 2 === 1 ? 2 : 1);
    sum += digit > 9 ? digit - 9 : digit;
  }
  return sum % 10 === 0;
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const incomplete = (a: Address) => [a.line1, a.postcode, a.city, a.country].some((v) => !v.trim());

export function checkInvoice(invoice: Invoice, today: string): Issue[] {
  const issues: Issue[] = [];
  const add = (code: string, field: string, source: string, message: string, severity: Issue['severity'] = 'erreur') =>
    issues.push({ code, field, source, message, severity });

  const n = invoice.number;
  if (n.length > 35 || !/^[A-Za-z0-9\-+_/]+( [A-Za-z0-9\-+_/]+)*$/.test(n)) {
    const forbidden = [...new Set(n.match(/[^A-Za-z0-9\-+_/ ]/g))];
    const cause = forbidden.length ? `caractères interdits : ${forbidden.join(' ')}`
      : n.length > 35 ? 'plus de 35 caractères' : 'numéro vide, espaces doubles ou en bordure';
    add('NUMERO', 'number', 'G1.05',
      `Numéro de facture refusé (${cause}). Sont admis : lettres sans accent, chiffres, - + _ / et espaces simples. Modifiez le modèle de numérotation de votre outil ; pour une facture déjà envoyée, voyez avec votre comptable.`);
  }

  for (const field of ['issueDate', 'dueDate', 'deliveryDate'] as const) {
    const value = invoice[field];
    if (value !== undefined && !isDate(value)) add('DATE', field, 'G1.09', 'Date invalide : utilisez le format AAAA-MM-JJ.');
  }
  if (isDate(invoice.issueDate) && invoice.issueDate > today)
    add('DATE', 'issueDate', 'G1.07', 'La date de facture ne peut pas être dans le futur.');

  if (invoice.currency !== 'EUR')
    add('DEVISE', 'currency', 'Périmètre V1', 'Seules les factures en euros sont prises en charge pour le moment.');

  if (!isValidSiren(invoice.seller.siren ?? ''))
    add('SIREN_VENDEUR', 'seller.siren', 'BT-30, clé INSEE', 'Votre SIREN est absent ou erroné : 9 chiffres.');

  if (invoice.buyer.address.country !== 'FR')
    add('ETRANGER', 'buyer.address.country', 'Périmètre V1', "Client hors de France : cette vente relève de l'e-reporting, non pris en charge pour le moment.");
  else if (invoice.buyer.isIndividual)
    add('PARTICULIER', 'buyer', 'Périmètre V1', "Vente à un particulier : elle relève de l'e-reporting, non pris en charge pour le moment.");
  else if (!invoice.buyer.siren)
    add('SIREN_CLIENT', 'buyer.siren', 'BT-47', "SIREN du client absent. Il figure sur ses documents ou sur annuaire-entreprises.data.gouv.fr. Si votre client est un particulier, indiquez-le.");
  else if (!isValidSiren(invoice.buyer.siren))
    add('SIREN_CLIENT', 'buyer.siren', 'BT-47, clé INSEE', 'Le SIREN du client est erroné : vérifiez ses 9 chiffres.');

  for (const who of ['seller', 'buyer'] as const) {
    const party = invoice[who];
    if (!party.name.trim() || incomplete(party.address))
      add('ADRESSE', `${who}.address`, 'EN 16931', 'Nom ou adresse incomplets.');
    if (who === 'buyer' && party.isIndividual) continue;
    if (!party.electronicAddress?.value.trim() || !party.electronicAddress.scheme.trim())
      add('ADRESSE_ELECTRONIQUE', `${who}.electronicAddress`, who === 'seller' ? 'BR-FR-13 (BT-34)' : 'BR-FR-12 (BT-49)',
        `Adresse de facturation électronique ${who === 'seller' ? 'de votre entreprise' : 'du client'} absente. C'est l'identifiant où les factures électroniques sont reçues, souvent basé sur le SIREN. Demandez-la ${who === 'seller' ? 'à votre plateforme agréée' : 'à votre client'}.`);
  }

  if (invoice.deliveryAddress && incomplete(invoice.deliveryAddress))
    add('ADRESSE_LIVRAISON', 'deliveryAddress', 'G6.16', 'Adresse de livraison incomplète (obligatoire à partir du 01/09/2027 si elle diffère).',
      today >= '2027-09-01' ? 'erreur' : 'avertissement');

  if (!invoice.dueDate && computeTotals(invoice.lines).grossCents > 0)
    add('ECHEANCE', 'dueDate', 'EN 16931 (BR-CO-25)', "Indiquez la date d'échéance du paiement.");

  if (invoice.typeCode === '381' && !invoice.precedingInvoice?.number.trim())
    add('AVOIR_REFERENCE', 'precedingInvoice.number', 'G1.31', 'Un avoir doit indiquer le numéro de la facture corrigée.');

  if (invoice.lines.length === 0) add('LIGNES', 'lines', 'EN 16931', 'La facture doit contenir au moins une ligne.');

  invoice.lines.forEach((line, i) => {
    const at = `lines.${i}`;
    if (!line.name.trim() || line.quantityMilli <= 0 || line.unitPrice4 < 0 || (line.discountCents ?? 0) < 0)
      add('LIGNE', at, 'EN 16931', `Ligne ${i + 1} : désignation, quantité positive et prix non négatif requis.`);
    const standard = line.vatCategory === 'S';
    if (!VAT_RATES_BP.has(line.vatRateBp) || standard !== line.vatRateBp > 0)
      add('TAUX_TVA', `${at}.vatRateBp`, 'G1.24', `Ligne ${i + 1} : taux de TVA non autorisé ou incompatible avec le régime choisi.`);
    if ((line.vatCategory === 'E' || line.vatCategory === 'AE') && !line.exemptionReason?.trim())
      add('MOTIF_EXONERATION', `${at}.exemptionReason`, 'EN 16931', `Ligne ${i + 1} : indiquez le motif d'exonération ou d'autoliquidation.`);
  });

  if (invoice.seller.vatFranchise) {
    if (invoice.lines.some((l) => l.vatRateBp !== 0 || l.vatCategory === 'AE'))
      add('FRANCHISE', 'lines', 'CGI art. 293 B', 'En franchise de TVA, aucune ligne ne doit porter de TVA ni être en autoliquidation.');
  } else if (!invoice.seller.vatId)
    add('TVA_VENDEUR', 'seller.vatId', 'G1.47, BR-S-02', 'Votre numéro de TVA intracommunautaire est requis. En franchise de TVA, indiquez-le comme tel.');
  if (invoice.lines.some((l) => l.vatCategory === 'AE') && !invoice.buyer.vatId)
    add('TVA_CLIENT', 'buyer.vatId', 'EN 16931 (BR-AE-02)', 'Autoliquidation : le numéro de TVA du client est requis.');

  if (invoice.declaredTotals) {
    const computed = computeTotals(invoice.lines);
    const declared = invoice.declaredTotals;
    if (declared.netCents !== computed.netCents || declared.vatCents !== computed.vatCents || declared.grossCents !== computed.grossCents)
    {
      const perLine = invoice.lines.reduce((sum, l) => sum + computeTotals([l]).vatCents, 0);
      const cause = declared.netCents === computed.netCents && declared.vatCents === perLine
        ? " Votre outil arrondit la TVA ligne par ligne ; le format l'exige par taux, sur le total. Changez ce réglage ; pour une facture déjà envoyée, voyez avec votre comptable (avoir puis nouvelle facture)."
        : ' Vérifiez les quantités, prix, remises et taux saisis.';
      add('TOTAUX', 'declaredTotals', 'EN 16931 (BR-CO-17)',
        `Les totaux du document (TTC ${formatCents(declared.grossCents)} €) diffèrent du calcul à partir des lignes (TTC ${formatCents(computed.grossCents)} €).${cause}`);
    }
  }

  const subjects = new Set(invoice.notes?.filter((note) => note.text.trim()).map((note) => note.subject));
  for (const [subject, field, label] of [
    ['PMT', 'notePmt', "l'indemnité forfaitaire de recouvrement"],
    ['PMD', 'notePmd', 'les pénalités de retard'],
    ['AAB', 'noteAab', "l'escompte (ou son absence)"],
  ] as const)
    if (!subjects.has(subject))
      add('MENTIONS_PAIEMENT', field, 'BR-FR-05', `Mention obligatoire absente : recopiez celle qui concerne ${label}.`);

  return issues;
}
