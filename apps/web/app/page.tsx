'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { emptyForm, emptyLine } from '../lib/form.ts';
import type { InvoiceForm, LineForm, PartyForm } from '../lib/form.ts';
import type { Verification } from '../lib/service.ts';

interface Sent { receipt: { id: string; status: string; reason?: string }; file: string }

const fieldId = (path: string) => `f-${path.replaceAll('.', '-')}`;

export default function Page() {
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState('');
  const [form, setForm] = useState<InvoiceForm>(emptyForm);
  const [result, setResult] = useState<Verification>();
  const [confirmed, setConfirmed] = useState(false);
  const [sent, setSent] = useState<Sent>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const report = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (result || error || sent) report.current?.focus(); }, [result, error, sent]);

  /** Toute modification annule la vérification et la confirmation. */
  const update = (patch: Partial<InvoiceForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setResult(undefined);
    setConfirmed(false);
    setSent(undefined);
  };

  async function call<T>(route: string, pdf: File, extra: Record<string, string> = {}): Promise<T | undefined> {
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.set('file', pdf);
      for (const [key, value] of Object.entries(extra)) body.set(key, value);
      const response = await fetch(`/api/${route}`, { method: 'POST', body });
      const data = await response.json();
      if (!response.ok) { setError(data.error); return undefined; }
      return data as T;
    } catch {
      setError("Le serveur ne répond pas. Rien n'a été envoyé.");
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function choose(pdf: File | undefined) {
    if (!pdf) return;
    setResult(undefined); setSent(undefined); setConfirmed(false);
    if (!(await call('analyse', pdf))) { setFile(undefined); setUrl(''); return; }
    setFile(pdf);
    setUrl(URL.createObjectURL(pdf));
    // L'identité du vendeur est conservée d'une facture à l'autre.
    setForm((f) => ({ ...emptyForm(), seller: f.seller, vatFranchise: f.vatFranchise, notePmt: f.notePmt, notePmd: f.notePmd, noteAab: f.noteAab }));
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    setSent(undefined);
    setResult(await call<Verification>('verifier', file!, { form: JSON.stringify(form) }));
  }

  async function send() {
    setSent(await call<Sent>('envoyer', file!, { form: JSON.stringify(form), confirmed: confirmed ? 'oui' : 'non' }));
  }

  const invalid = new Set(result?.issues.filter((i) => i.severity === 'erreur').map((i) => i.field));

  const input = (path: string, label: string, value: string, onChange: (v: string) => void, props: { type?: string; hint?: string } = {}) => (
    <div className="field">
      <label htmlFor={fieldId(path)}>{label}</label>
      <input id={fieldId(path)} type={props.type ?? 'text'} value={value} aria-invalid={invalid.has(path) || undefined}
        aria-describedby={props.hint ? `${fieldId(path)}-aide` : undefined} onChange={(e) => onChange(e.target.value)} />
      {props.hint && <small id={`${fieldId(path)}-aide`}>{props.hint}</small>}
    </div>
  );

  const checkbox = (path: string, label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="check" htmlFor={fieldId(path)}>
      <input id={fieldId(path)} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );

  const partyFields = (who: 'seller' | 'buyer', legend: string, extra: ReactNode) => {
    const value = form[who];
    const set = (key: keyof PartyForm) => (v: string) => update({ [who]: { ...value, [key]: v } });
    return (
      <fieldset id={fieldId(who)} tabIndex={-1}>
        <legend>{legend}</legend>
        {extra}
        {input(`${who}.name`, 'Nom ou raison sociale', value.name, set('name'))}
        {input(`${who}.siren`, 'SIREN (9 chiffres)', value.siren, set('siren'))}
        {input(`${who}.vatId`, 'Numéro de TVA', value.vatId, set('vatId'))}
        <div id={fieldId(`${who}.electronicAddress`)} tabIndex={-1}>
          {input(`${who}.eAddress`, 'Adresse de facturation électronique', value.eAddress, set('eAddress'),
            { hint: "Identifiant où les factures électroniques sont reçues, souvent basé sur le SIREN." })}
        </div>
        <div id={fieldId(`${who}.address`)} tabIndex={-1} className="grid">
          {input(`${who}.line1`, 'Adresse', value.line1, set('line1'))}
          {input(`${who}.postcode`, 'Code postal', value.postcode, set('postcode'))}
          {input(`${who}.city`, 'Ville', value.city, set('city'))}
          {input(`${who}.address.country`, 'Pays (code à 2 lettres)', value.country, set('country'))}
        </div>
      </fieldset>
    );
  };

  const setLine = (index: number, patch: Partial<LineForm>) =>
    update({ lines: form.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)) });

  return (
    <main>
      <header>
        <h1>Passerelio</h1>
        <p className="banner" role="note">Version d'essai : la plateforme agréée est <strong>simulée</strong>. Aucune facture n'est réellement transmise.</p>
      </header>

      <section aria-labelledby="titre-depot">
        <h2 id="titre-depot">1. Déposez votre facture</h2>
        <label htmlFor="pdf">Fichier PDF produit par votre logiciel (5 Mo au plus)</label>
        <input id="pdf" type="file" accept="application/pdf,.pdf" onChange={(e) => choose(e.target.files?.[0])} />
        {!file && error && <div ref={report} tabIndex={-1} role="alert" className="message danger">{error}</div>}
      </section>

      {file && (
        <div className="columns">
          <section aria-label="Aperçu du PDF" className="preview">
            <iframe src={url} title={`Aperçu de ${file.name}`} />
            <a href={url} target="_blank" rel="noreferrer">Ouvrir le PDF dans un autre onglet</a>
          </section>

          <form onSubmit={check} noValidate aria-labelledby="titre-saisie">
            <h2 id="titre-saisie">2. Recopiez les données et vérifiez</h2>

            <fieldset>
              <legend>Facture</legend>
              <div className="grid">
                {input('number', 'Numéro', form.number, (v) => update({ number: v }))}
                <div className="field">
                  <label htmlFor="f-type">Type</label>
                  <select id="f-type" value={form.typeCode} onChange={(e) => update({ typeCode: e.target.value as InvoiceForm['typeCode'] })}>
                    <option value="380">Facture</option><option value="381">Avoir</option>
                  </select>
                </div>
                {input('issueDate', "Date d'émission", form.issueDate, (v) => update({ issueDate: v }), { type: 'date' })}
                {input('dueDate', 'Échéance', form.dueDate, (v) => update({ dueDate: v }), { type: 'date' })}
                {input('deliveryDate', 'Date de livraison ou de prestation', form.deliveryDate, (v) => update({ deliveryDate: v }), { type: 'date' })}
                <div className="field">
                  <label htmlFor="f-cadre">Nature de la vente</label>
                  <select id="f-cadre" value={form.businessProcess} onChange={(e) => update({ businessProcess: e.target.value as InvoiceForm['businessProcess'] })}>
                    <option value="S1">Prestation de services</option><option value="B1">Livraison de biens</option><option value="M1">Biens et services</option>
                  </select>
                </div>
              </div>
              {checkbox('vatOnDebits', "J'ai opté pour la TVA d'après les débits", form.vatOnDebits, (v) => update({ vatOnDebits: v }))}
              {form.typeCode === '381' && (
                <div className="grid">
                  {input('precedingInvoice.number', 'Numéro de la facture corrigée', form.precedingNumber, (v) => update({ precedingNumber: v }))}
                  {input('precedingInvoice.date', 'Sa date', form.precedingDate, (v) => update({ precedingDate: v }), { type: 'date' })}
                </div>
              )}
            </fieldset>

            {partyFields('seller', 'Votre entreprise',
              checkbox('vatFranchise', 'Franchise en base de TVA (art. 293 B)', form.vatFranchise, (v) => update({
                vatFranchise: v,
                lines: form.lines.map((l) => (v ? { ...l, vatCategory: 'E', reason: l.reason || 'TVA non applicable, art. 293 B du CGI' } : { ...l, vatCategory: 'S', reason: '' })),
              })))}

            {partyFields('buyer', 'Votre client',
              checkbox('buyer', 'Mon client est un particulier', form.buyerIsIndividual, (v) => update({ buyerIsIndividual: v })))}

            <fieldset>
              <legend>Livraison</legend>
              {checkbox('otherDelivery', "L'adresse de livraison diffère de celle du client", form.otherDelivery, (v) => update({ otherDelivery: v }))}
              {form.otherDelivery && (
                <div className="grid" id={fieldId('deliveryAddress')} tabIndex={-1}>
                  {input('delivery.line1', 'Adresse', form.delivery.line1, (v) => update({ delivery: { ...form.delivery, line1: v } }))}
                  {input('delivery.postcode', 'Code postal', form.delivery.postcode, (v) => update({ delivery: { ...form.delivery, postcode: v } }))}
                  {input('delivery.city', 'Ville', form.delivery.city, (v) => update({ delivery: { ...form.delivery, city: v } }))}
                </div>
              )}
            </fieldset>

            <div id={fieldId('lines')} tabIndex={-1}>
              {form.lines.map((line, i) => (
                <fieldset key={i} id={fieldId(`lines.${i}`)} tabIndex={-1}>
                  <legend>Ligne {i + 1}</legend>
                  <div className="grid">
                    {input(`lines.${i}.name`, 'Désignation', line.name, (v) => setLine(i, { name: v }))}
                    {input(`lines.${i}.quantity`, 'Quantité', line.quantity, (v) => setLine(i, { quantity: v }))}
                    <div className="field">
                      <label htmlFor={`unite-${i}`}>Unité</label>
                      <select id={`unite-${i}`} value={line.unit} onChange={(e) => setLine(i, { unit: e.target.value })}>
                        <option value="C62">Unité</option><option value="HUR">Heure</option><option value="DAY">Jour</option>
                      </select>
                    </div>
                    {input(`lines.${i}.price`, 'Prix unitaire HT (€)', line.price, (v) => setLine(i, { price: v }))}
                    {input(`lines.${i}.discount`, 'Remise HT (€)', line.discount, (v) => setLine(i, { discount: v }))}
                    <div className="field">
                      <label htmlFor={`regime-${i}`}>Régime de TVA</label>
                      <select id={`regime-${i}`} value={line.vatCategory} onChange={(e) => setLine(i, { vatCategory: e.target.value as LineForm['vatCategory'] })}>
                        <option value="S">TVA normale</option><option value="E">Exonéré</option>
                        <option value="AE">Autoliquidation</option><option value="Z">Taux zéro</option>
                      </select>
                    </div>
                    {line.vatCategory === 'S'
                      ? input(`lines.${i}.vatRateBp`, 'Taux de TVA (%)', line.rate, (v) => setLine(i, { rate: v }))
                      : input(`lines.${i}.exemptionReason`, 'Motif', line.reason, (v) => setLine(i, { reason: v }))}
                  </div>
                  {form.lines.length > 1 && (
                    <button type="button" className="quiet" onClick={() => update({ lines: form.lines.filter((_, j) => j !== i) })}>
                      Retirer la ligne {i + 1}
                    </button>
                  )}
                </fieldset>
              ))}
              <button type="button" className="secondary" onClick={() => update({ lines: [...form.lines, emptyLine()] })}>Ajouter une ligne</button>
            </div>

            <fieldset id={fieldId('declaredTotals')} tabIndex={-1}>
              <legend>Totaux écrits sur le PDF</legend>
              <div className="grid">
                {input('totalNet', 'Total HT (€)', form.totalNet, (v) => update({ totalNet: v }))}
                {input('totalVat', 'Total TVA (€)', form.totalVat, (v) => update({ totalVat: v }))}
                {input('totalGross', 'Total TTC (€)', form.totalGross, (v) => update({ totalGross: v }))}
              </div>
            </fieldset>

            <fieldset>
              <legend>Mentions de paiement écrites sur le PDF (obligatoires)</legend>
              {input('notePmt', 'Indemnité de recouvrement', form.notePmt, (v) => update({ notePmt: v }))}
              {input('notePmd', 'Pénalités de retard', form.notePmd, (v) => update({ notePmd: v }))}
              {input('noteAab', 'Escompte', form.noteAab, (v) => update({ noteAab: v }))}
            </fieldset>

            <button type="submit" disabled={busy}>{busy ? 'Patientez…' : 'Vérifier'}</button>

            <div ref={report} tabIndex={-1} aria-live="polite" className="report">
              {error && <div role="alert" className="message danger">{error}</div>}

              {result && (
                <>
                  <p>Total calculé à partir des lignes : HT {result.totals.net} €, TVA {result.totals.vat} €, <strong>TTC {result.totals.gross} €</strong></p>
                  {result.issues.length > 0 && (
                    <ul className="issues">
                      {result.issues.map((issue, i) => (
                        <li key={i} className={`message ${issue.severity === 'erreur' ? 'danger' : 'warning'}`}>
                          <strong>{issue.severity === 'erreur' ? 'À corriger' : 'À vérifier'} : </strong>
                          <a href={`#${fieldId(issue.field)}`} onClick={(e) => { e.preventDefault(); document.getElementById(fieldId(issue.field))?.focus(); }}>
                            {issue.message}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {result?.ready && !sent && (
                <div className="confirm">
                  <h2>3. Confirmez et envoyez</h2>
                  <p>{form.buyer.name} · facture {form.number} · {result.totals.gross} € TTC</p>
                  {checkbox('confirm', "J'ai comparé chaque donnée avec le PDF", confirmed, setConfirmed)}
                  <button type="button" disabled={!confirmed || busy} onClick={send}>Envoyer (simulation)</button>
                </div>
              )}

              {sent && (
                <div role="status" className={`message ${sent.receipt.status === 'deposee' ? 'success' : 'danger'}`}>
                  <p>{sent.receipt.status === 'deposee'
                    ? `Facture déposée sur la plateforme simulée (référence ${sent.receipt.id}).`
                    : sent.receipt.reason}</p>
                  <a href={`data:application/pdf;base64,${sent.file}`} download={`${form.number.replaceAll('/', '-')}-facturx.pdf`}>
                    Télécharger le Factur-X
                  </a>
                </div>
              )}
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
