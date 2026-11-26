// Client fictif : « Atelier Lumen », petite entreprise d'éclairage et de conseil.
// Toutes les données sont inventées.

const lumen = {
  name: 'Atelier Lumen SARL', siren: '123456782', vatId: 'FR32123456782',
  electronicAddress: { scheme: '0225', value: '123456782' },
  address: { line1: '12 rue des Essais', postcode: '31000', city: 'Toulouse', country: 'FR' },
};
const client = {
  name: 'Boulangerie Imaginaire SAS', siren: '987654324', vatId: 'FR00987654324',
  electronicAddress: { scheme: '0225', value: '987654324' },
  address: { line1: '4 place Fictive', postcode: '33000', city: 'Bordeaux', country: 'FR' },
};
const mentions = [
  { subject: 'PMT', text: 'Indemnité forfaitaire de recouvrement : 40 euros.' },
  { subject: 'PMD', text: "Pénalités de retard : trois fois le taux d'intérêt légal." },
  { subject: 'AAB', text: "Pas d'escompte pour paiement anticipé." },
];
const line = (name, quantity, price, rate = 20, extra = {}) => ({
  name, quantityMilli: Math.round(quantity * 1000), unitCode: 'C62', unitPrice4: Math.round(price * 10000),
  vatCategory: 'S', vatRateBp: Math.round(rate * 100), ...extra,
});
const base = (number, lines, over = {}) => ({
  number, typeCode: '380', issueDate: '2026-11-20', dueDate: '2026-12-20', deliveryDate: '2026-11-18',
  currency: 'EUR', businessProcess: 'S1', vatOnDebits: false,
  seller: structuredClone(lumen), buyer: structuredClone(client), lines, notes: mentions, ...over,
});

/** attendu : 'transmise' ou 'refusee' */
export const scenarios = [
  { id: '01-simple', titre: 'Facture de conseil ordinaire', attendu: 'transmise',
    facture: base('AL-2026-101', [line('Conseil éclairage', 2, 450)]) },
  { id: '02-taux-remise', titre: 'Plusieurs taux de TVA et une remise', attendu: 'transmise',
    facture: base('AL-2026-102', [line('Lampes', 12, 39.9, 20, { discountCents: 2000 }), line('Livre technique', 1, 30, 5.5)],
      { businessProcess: 'M1' }) },
  { id: '03-avoir', titre: 'Avoir sur une facture précédente', attendu: 'transmise',
    facture: base('AV-2026-007', [line('Lampe défectueuse', 1, 39.9)],
      { typeCode: '381', businessProcess: 'B1', precedingInvoice: { number: 'AL-2026-102', date: '2026-11-20' } }) },
  { id: '04-autoliquidation', titre: 'Sous-traitance en autoliquidation', attendu: 'transmise',
    facture: base('AL-2026-103', [line('Pose en sous-traitance', 1, 1800, 0, { vatCategory: 'AE', exemptionReason: 'Autoliquidation' })]) },
  { id: '05-franchise', titre: 'Micro-entreprise en franchise de TVA, sans numéro de TVA', attendu: 'transmise',
    facture: base('MC-2026-015', [line('Dépannage', 1, 120, 0, { vatCategory: 'E', exemptionReason: 'TVA non applicable, art. 293 B du CGI' })],
      { seller: { ...structuredClone(lumen), vatId: undefined, vatFranchise: true } }) },
  { id: '06-livraison', titre: 'Livraison à une autre adresse', attendu: 'transmise',
    facture: base('AL-2026-104', [line('Suspensions', 4, 85)],
      { businessProcess: 'B1', deliveryAddress: { line1: '9 rue du Dépôt', postcode: '33100', city: 'Bordeaux', country: 'FR' } }) },
  { id: '07-oublis', titre: 'Export habituel : sans SIREN client, adresse électronique ni échéance', attendu: 'refusee',
    facture: base('AL-2026-105', [line('Conseil', 1, 300)],
      { dueDate: undefined, buyer: { name: client.name, address: client.address } }) },
  { id: '08-particulier', titre: 'Vente à un particulier', attendu: 'refusee',
    facture: base('AL-2026-106', [line('Lampe de bureau', 1, 59)],
      { buyer: { name: 'Personne Fictive', address: client.address, isIndividual: true } }) },
  { id: '09-arrondi', titre: "TVA arrondie ligne par ligne par l'ancien outil", attendu: 'refusee',
    facture: base('AL-2026-107', [line('Vis', 1, 0.03), line('Écrou', 1, 0.03), line('Rondelle', 1, 0.03)],
      { declaredTotals: { netCents: 9, vatCents: 3, grossCents: 12 } }) },
  { id: '10-numero', titre: 'Numéro de facture avec « # » et accent', attendu: 'refusee',
    facture: base('Facture n°42 #été', [line('Conseil', 1, 100)]) },
  { id: '11-polices', titre: 'PDF dont les polices ne sont pas incorporées', attendu: 'refusee', pdf: 'sans-polices',
    facture: base('AL-2026-108', [line('Conseil', 1, 100)]) },
  { id: '12-scan', titre: 'Facture scannée (image seule)', attendu: 'refusee', pdf: 'scan',
    facture: base('AL-2026-109', [line('Conseil', 1, 100)]) },
  { id: '13-saisie-fausse', titre: 'Montant saisi différent de celui du PDF', attendu: 'refusee', montantPdf: 1000,
    facture: base('AL-2026-110', [line('Conseil', 1, 100)]) },
];
