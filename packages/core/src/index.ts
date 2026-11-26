// Modèle de facture aligné sur EN 16931. Aucun nombre à virgule flottante pour les montants.

export interface Address {
  line1: string;
  postcode: string;
  city: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
}

export interface Party {
  name: string;
  siren?: string;
  vatId?: string;
  /** vendeur en franchise en base de TVA */
  vatFranchise?: boolean;
  /** acheteur particulier */
  isIndividual?: boolean;
  /** adresse de facturation électronique (BT-34, BT-49) */
  electronicAddress?: { scheme: string; value: string };
  address: Address;
}

export type VatCategory = 'S' | 'Z' | 'E' | 'AE';

export interface Line {
  name: string;
  /** quantité en millièmes : 2,5 = 2500 */
  quantityMilli: number;
  /** code UN/ECE rec 20 : C62 = unité, HUR = heure, DAY = jour */
  unitCode: string;
  /** prix unitaire HT en dix-millièmes d'euro : 100 € = 1_000_000 */
  unitPrice4: number;
  discountCents?: number;
  vatCategory: VatCategory;
  /** taux en centièmes de pour cent : 20 % = 2000 */
  vatRateBp: number;
  exemptionReason?: string;
}

export interface Invoice {
  number: string;
  /** 380 = facture, 381 = avoir */
  typeCode: '380' | '381';
  /** AAAA-MM-JJ */
  issueDate: string;
  dueDate?: string;
  deliveryDate?: string;
  currency: string;
  /** cadre de facturation (BT-23) : biens, services, mixte */
  businessProcess: 'B1' | 'S1' | 'M1';
  vatOnDebits: boolean;
  seller: Party;
  buyer: Party;
  deliveryAddress?: Address;
  lines: Line[];
  precedingInvoice?: { number: string; date?: string };
  notes?: { subject?: string; text: string }[];
  /** totaux lus sur le document d'origine, à comparer aux totaux recalculés */
  declaredTotals?: { netCents: number; vatCents: number; grossCents: number };
}

export interface VatBreakdown {
  vatCategory: VatCategory;
  vatRateBp: number;
  baseCents: number;
  vatCents: number;
  exemptionReason?: string;
}

export interface Totals {
  breakdown: VatBreakdown[];
  netCents: number;
  vatCents: number;
  grossCents: number;
}

/** Division entière avec arrondi au plus proche, demi vers l'extérieur. */
function divRound(a: bigint, b: bigint): number {
  const sign = a < 0n ? -1n : 1n;
  return Number(sign * ((sign * a * 2n + b) / (b * 2n)));
}

export function lineNetCents(line: Line): number {
  const gross = divRound(BigInt(line.quantityMilli) * BigInt(line.unitPrice4), 100_000n);
  return gross - (line.discountCents ?? 0);
}

export function computeTotals(lines: Line[]): Totals {
  const groups = new Map<string, VatBreakdown>();
  for (const line of lines) {
    const key = `${line.vatCategory}/${line.vatRateBp}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        vatCategory: line.vatCategory, vatRateBp: line.vatRateBp, baseCents: 0, vatCents: 0,
        exemptionReason: line.exemptionReason,
      };
      groups.set(key, group);
    }
    group.baseCents += lineNetCents(line);
  }
  const breakdown = [...groups.values()];
  for (const g of breakdown) g.vatCents = divRound(BigInt(g.baseCents) * BigInt(g.vatRateBp), 10_000n);
  const netCents = breakdown.reduce((sum, g) => sum + g.baseCents, 0);
  const vatCents = breakdown.reduce((sum, g) => sum + g.vatCents, 0);
  return { breakdown, netCents, vatCents, grossCents: netCents + vatCents };
}

/** 123456 → "1234.56" */
export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
