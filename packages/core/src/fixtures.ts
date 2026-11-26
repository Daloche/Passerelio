// Facture d'exemple fictive, partagée par les tests.
import type { Invoice } from './index.ts';

export function exampleInvoice(): Invoice {
  return {
    number: 'F-2026-0412',
    typeCode: '380',
    issueDate: '2026-11-20',
    dueDate: '2026-12-20',
    deliveryDate: '2026-11-18',
    currency: 'EUR',
    businessProcess: 'S1',
    vatOnDebits: false,
    seller: {
      name: 'Exemple Conseil SAS', siren: '123456782', vatId: 'FR32123456782',
      electronicAddress: { scheme: '0225', value: '123456782' },
      address: { line1: "1 rue de l'Exemple", postcode: '75001', city: 'Paris', country: 'FR' },
    },
    buyer: {
      name: 'Client Fictif SARL', siren: '987654324',
      electronicAddress: { scheme: '0225', value: '987654324' },
      address: { line1: '2 avenue du Test', postcode: '69001', city: 'Lyon', country: 'FR' },
    },
    lines: [{ name: 'Audit', quantityMilli: 2000, unitCode: 'DAY', unitPrice4: 6_000_000, vatCategory: 'S', vatRateBp: 2000 }],
    notes: [
      { subject: 'PMT', text: 'Indemnité forfaitaire de recouvrement : 40 euros.' },
      { subject: 'PMD', text: "Pénalités de retard : trois fois le taux d'intérêt légal." },
      { subject: 'AAB', text: "Pas d'escompte pour paiement anticipé." },
    ],
    declaredTotals: { netCents: 120_000, vatCents: 24_000, grossCents: 144_000 },
  };
}
