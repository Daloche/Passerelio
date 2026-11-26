// XML CII (UN/CEFACT D16B) au profil EN 16931. L'ordre des éléments est imposé par le schéma.
import { computeTotals, formatCents, lineNetCents } from '@passerelio/core';
import type { Address, Invoice, Party } from '@passerelio/core';

export const GUIDELINE = 'urn:cen.eu:en16931:2017';

// Les caractères de contrôle interdits en XML 1.0 sont retirés.
const escape = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Child = string | undefined | false;

/** Élément contenant d'autres éléments (déjà échappés). */
const el = (name: string, ...children: Child[]) => `<${name}>${children.filter(Boolean).join('')}</${name}>`;

/** Élément contenant du texte, omis si la valeur est absente. */
const text = (name: string, value: string | undefined, attrs = '') =>
  value === undefined || value === '' ? '' : `<${name}${attrs}>${escape(value)}</${name}>`;

const date = (value: string, ns = 'udt') =>
  `<${ns}:DateTimeString format="102">${escape(value.replaceAll('-', ''))}</${ns}:DateTimeString>`;

/** entier à échelle fixe → texte décimal */
function decimal(value: number, places: number): string {
  const digits = String(Math.abs(value)).padStart(places + 1, '0');
  return `${value < 0 ? '-' : ''}${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

const address = (a: Address) =>
  el('ram:PostalTradeAddress',
    text('ram:PostcodeCode', a.postcode), text('ram:LineOne', a.line1),
    text('ram:CityName', a.city), text('ram:CountryID', a.country));

const party = (name: string, p: Party) =>
  el(name,
    text('ram:Name', p.name),
    p.siren && el('ram:SpecifiedLegalOrganization', text('ram:ID', p.siren, ' schemeID="0002"')),
    address(p.address),
    p.electronicAddress && el('ram:URIUniversalCommunication',
      text('ram:URIID', p.electronicAddress.value, ` schemeID="${escape(p.electronicAddress.scheme)}"`)),
    p.vatId
      ? el('ram:SpecifiedTaxRegistration', text('ram:ID', p.vatId, ' schemeID="VA"'))
      // Franchise sans numéro de TVA : identifiant fiscal (BT-32), ici le SIREN.
      : p.vatFranchise && el('ram:SpecifiedTaxRegistration', text('ram:ID', p.siren, ' schemeID="FC"')));

const FRANCHISE_MENTION = 'TVA non applicable, art. 293 B du CGI';

/** G1.47 : en franchise sans numéro de TVA, le code Z remplace E, sans motif d'exonération. */
function applyFranchise(invoice: Invoice): Invoice {
  if (!invoice.seller.vatFranchise || invoice.seller.vatId) return invoice;
  return {
    ...invoice,
    lines: invoice.lines.map((l) => ({ ...l, vatCategory: 'Z' as const, exemptionReason: undefined })),
    notes: [...(invoice.notes ?? []), { text: FRANCHISE_MENTION }],
  };
}

export function buildXml(source: Invoice): string {
  const invoice = applyFranchise(source);
  const totals = computeTotals(invoice.lines);

  const lines = invoice.lines.map((line, i) =>
    el('ram:IncludedSupplyChainTradeLineItem',
      el('ram:AssociatedDocumentLineDocument', text('ram:LineID', String(i + 1))),
      el('ram:SpecifiedTradeProduct', text('ram:Name', line.name)),
      el('ram:SpecifiedLineTradeAgreement',
        el('ram:NetPriceProductTradePrice', text('ram:ChargeAmount', decimal(line.unitPrice4, 4)))),
      el('ram:SpecifiedLineTradeDelivery',
        text('ram:BilledQuantity', decimal(line.quantityMilli, 3), ` unitCode="${escape(line.unitCode)}"`)),
      el('ram:SpecifiedLineTradeSettlement',
        el('ram:ApplicableTradeTax',
          text('ram:TypeCode', 'VAT'), text('ram:CategoryCode', line.vatCategory),
          text('ram:RateApplicablePercent', decimal(line.vatRateBp, 2))),
        !!line.discountCents && el('ram:SpecifiedTradeAllowanceCharge',
          el('ram:ChargeIndicator', '<udt:Indicator>false</udt:Indicator>'),
          text('ram:ActualAmount', formatCents(line.discountCents)),
          text('ram:Reason', 'Remise')),
        el('ram:SpecifiedTradeSettlementLineMonetarySummation',
          text('ram:LineTotalAmount', formatCents(lineNetCents(line)))))));

  const taxes = totals.breakdown.map((tax) =>
    el('ram:ApplicableTradeTax',
      text('ram:CalculatedAmount', formatCents(tax.vatCents)),
      text('ram:TypeCode', 'VAT'),
      text('ram:ExemptionReason', tax.exemptionReason),
      text('ram:BasisAmount', formatCents(tax.baseCents)),
      text('ram:CategoryCode', tax.vatCategory),
      // G1.43 : le code 5 signale l'option de TVA d'après les débits (BT-8)
      invoice.vatOnDebits && text('ram:DueDateTypeCode', '5'),
      text('ram:RateApplicablePercent', decimal(tax.vatRateBp, 2))));

  const body = [
    el('rsm:ExchangedDocumentContext',
      el('ram:BusinessProcessSpecifiedDocumentContextParameter', text('ram:ID', invoice.businessProcess)),
      el('ram:GuidelineSpecifiedDocumentContextParameter', text('ram:ID', GUIDELINE))),
    el('rsm:ExchangedDocument',
      text('ram:ID', invoice.number),
      text('ram:TypeCode', invoice.typeCode),
      el('ram:IssueDateTime', date(invoice.issueDate)),
      ...(invoice.notes ?? []).map((note) =>
        el('ram:IncludedNote', text('ram:Content', note.text), text('ram:SubjectCode', note.subject)))),
    el('rsm:SupplyChainTradeTransaction',
      ...lines,
      el('ram:ApplicableHeaderTradeAgreement',
        party('ram:SellerTradeParty', invoice.seller),
        party('ram:BuyerTradeParty', invoice.buyer)),
      el('ram:ApplicableHeaderTradeDelivery',
        invoice.deliveryAddress && el('ram:ShipToTradeParty', address(invoice.deliveryAddress)),
        invoice.deliveryDate && el('ram:ActualDeliverySupplyChainEvent',
          el('ram:OccurrenceDateTime', date(invoice.deliveryDate)))),
      el('ram:ApplicableHeaderTradeSettlement',
        text('ram:InvoiceCurrencyCode', invoice.currency),
        ...taxes,
        invoice.dueDate && el('ram:SpecifiedTradePaymentTerms', el('ram:DueDateDateTime', date(invoice.dueDate))),
        el('ram:SpecifiedTradeSettlementHeaderMonetarySummation',
          text('ram:LineTotalAmount', formatCents(totals.netCents)),
          text('ram:TaxBasisTotalAmount', formatCents(totals.netCents)),
          text('ram:TaxTotalAmount', formatCents(totals.vatCents), ` currencyID="${escape(invoice.currency)}"`),
          text('ram:GrandTotalAmount', formatCents(totals.grossCents)),
          text('ram:DuePayableAmount', formatCents(totals.grossCents))),
        invoice.precedingInvoice && el('ram:InvoiceReferencedDocument',
          text('ram:IssuerAssignedID', invoice.precedingInvoice.number),
          invoice.precedingInvoice.date && el('ram:FormattedIssueDateTime',
            date(invoice.precedingInvoice.date, 'qdt'))))),
  ].join('');

  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<rsm:CrossIndustryInvoice'
    + ' xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"'
    + ' xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"'
    + ' xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"'
    + ' xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100">'
    + body
    + '</rsm:CrossIndustryInvoice>\n';
}
