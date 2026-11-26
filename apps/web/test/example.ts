// Saisie fictive qui correspond au PDF d'essai.
import { emptyForm } from '../lib/form.ts';
import type { InvoiceForm } from '../lib/form.ts';

export function exampleForm(): InvoiceForm {
  const party = (name: string, siren: string, vatId: string) => ({
    name, siren, vatId, eAddress: siren, line1: '1 rue du Test', postcode: '75001', city: 'Paris', country: 'FR',
  });
  return {
    ...emptyForm(),
    number: 'F-2026-0412', issueDate: '2026-11-20', dueDate: '2026-12-20', deliveryDate: '2026-11-18',
    seller: party('Exemple Conseil SAS', '123456782', 'FR32123456782'),
    buyer: party('Client Fictif SARL', '987654324', ''),
    lines: [{ name: 'Audit', quantity: '2', unit: 'DAY', price: '600', discount: '', vatCategory: 'S', rate: '20', reason: '' }],
    totalNet: '1 200,00', totalVat: '240,00', totalGross: '1 440,00',
    notePmt: 'Indemnité de recouvrement : 40 euros.', notePmd: 'Pénalités : trois fois le taux légal.', noteAab: "Pas d'escompte.",
  };
}
