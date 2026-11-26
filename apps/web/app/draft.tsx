// Brouillon à l'écran, mis à jour pendant la saisie. Ce n'est pas le PDF final.
import { computeTotals, formatCents, lineNetCents } from '@passerelio/core';
import { toInvoice } from '../lib/form.ts';
import type { InvoiceForm, PartyForm } from '../lib/form.ts';

/** « 1234.56 » → « 1 234,56 € » */
export const euros = (value: string) => `${value.replace('.', ',').replace(/\B(?=(\d{3})+(?=,))/g, ' ')} €`;

/** Totaux recalculés à chaque frappe ; une valeur illisible compte pour zéro. */
export const liveTotals = (form: InvoiceForm) => computeTotals(toInvoice(form).invoice.lines);

const frenchDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—');

function Party({ title, party }: { title: string; party: PartyForm }) {
  return (
    <div>
      <h3>{title}</h3>
      <p className={party.name ? '' : 'blank'}>{party.name || 'Nom à saisir'}</p>
      <p>{party.line1}</p>
      <p>{party.postcode} {party.city}</p>
      {party.siren && <p>SIREN {party.siren}</p>}
    </div>
  );
}

export function Draft({ form }: { form: InvoiceForm }) {
  const { invoice } = toInvoice(form);
  const totals = computeTotals(invoice.lines);
  const money = (cents: number) => euros(formatCents(cents));
  return (
    <figure className="sheet-wrap">
      <figcaption>Brouillon, mis à jour pendant la saisie</figcaption>
      <div className="sheet">
        <p className="sheet-title">{form.typeCode === '381' ? 'Avoir' : 'Facture'} {form.number || '…'}</p>
        <p className="sheet-dates">Émise le {frenchDate(form.issueDate)} · Échéance {frenchDate(form.dueDate)}</p>
        <div className="sheet-parties">
          <Party title="De" party={form.seller} />
          <Party title="À" party={form.buyer} />
        </div>
        <table>
          <thead><tr><th scope="col">Désignation</th><th scope="col">Qté</th><th scope="col">Total HT</th></tr></thead>
          <tbody>
            {form.lines.map((line, i) => (
              <tr key={i}>
                <td className={line.name ? '' : 'blank'}>{line.name || `Ligne ${i + 1}`}</td>
                <td>{line.quantity}</td>
                <td>{money(lineNetCents(invoice.lines[i]!))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl>
          <div><dt>Total HT</dt><dd>{money(totals.netCents)}</dd></div>
          <div><dt>TVA</dt><dd>{money(totals.vatCents)}</dd></div>
          <div className="grand"><dt>Total TTC</dt><dd>{money(totals.grossCents)}</dd></div>
        </dl>
      </div>
    </figure>
  );
}
