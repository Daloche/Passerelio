'use client';

import { useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent, ReactNode } from 'react';
import { formatCents, lineNetCents } from '@passerelio/core';
import { emptyForm, emptyLine, toInvoice } from '../lib/form.ts';
import type { InvoiceForm, LineForm, PartyForm } from '../lib/form.ts';
import type { Verification } from '../lib/service.ts';
import { Draft, euros, liveTotals } from './draft.tsx';

const standardNotes = {
  notePmt: 'Indemnité forfaitaire pour frais de recouvrement : 40 euros.',
  notePmd: "Pénalités de retard : trois fois le taux d'intérêt légal.",
  noteAab: "Pas d'escompte pour paiement anticipé.",
};

type Mode = 'depot' | 'creation';

interface Created extends Verification { form: InvoiceForm; pdf?: string }

interface Sent { receipt: { id: string; status: string; reason?: string }; file: string }

const fieldId = (path: string) => `f-${path.replaceAll('.', '-')}`;

/** Nom lisible de la zone concernée par un problème. */
function zone(path: string): string {
  const line = /^lines\.(\d+)/.exec(path);
  if (line) return `Ligne ${Number(line[1]) + 1}`;
  if (path.startsWith('seller')) return 'Votre entreprise';
  if (path.startsWith('buyer')) return 'Votre client';
  if (path.startsWith('total') || path === 'declaredTotals') return 'Totaux';
  if (path.startsWith('note')) return 'Mentions';
  if (path.startsWith('delivery')) return 'Livraison';
  return 'Facture';
}

export default function Page() {
  const [mode, setMode] = useState<Mode>('depot');
  const [generated, setGenerated] = useState('');
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState('');
  const [form, setForm] = useState<InvoiceForm>(emptyForm);
  const [result, setResult] = useState<Verification>();
  /** vrai dès que la saisie a changé depuis la dernière vérification */
  const [stale, setStale] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [sent, setSent] = useState<Sent>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const report = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (result || error || sent || generated) report.current?.focus(); }, [result, error, sent, generated]);

  const forget = () => { setConfirmed(false); setSent(undefined); setGenerated(''); };

  /** Toute modification annule la confirmation ; les problèmes signalés restent visibles. */
  const update = (patch: Partial<InvoiceForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setStale(true);
    forget();
    // En création, le PDF affiché ne correspond plus à la saisie.
    if (mode === 'creation') { setFile(undefined); setUrl(''); }
  };

  const reset = (next: Mode) => {
    setMode(next);
    setFile(undefined); setUrl(''); setError(''); setResult(undefined);
    forget();
    setForm((f) => ({
      ...emptyForm(), seller: f.seller, vatFranchise: f.vatFranchise,
      ...(next === 'creation' ? standardNotes : {}),
    }));
  };

  async function call<T>(route: string, pdf: File | undefined, extra: Record<string, string> = {}): Promise<T | undefined> {
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      if (pdf) body.set('file', pdf);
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
    setResult(undefined); forget();
    if (!(await call('analyse', pdf))) { setFile(undefined); setUrl(''); return; }
    setFile(pdf);
    setUrl(URL.createObjectURL(pdf));
    // L'identité du vendeur est conservée d'une facture à l'autre.
    setForm((f) => ({ ...emptyForm(), seller: f.seller, vatFranchise: f.vatFranchise, notePmt: f.notePmt, notePmd: f.notePmd, noteAab: f.noteAab }));
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void choose(event.dataTransfer.files[0]);
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    forget();
    if (mode === 'depot') {
      setResult(await call<Verification>('verifier', file!, { form: JSON.stringify(form) }));
      setStale(false);
      return;
    }
    const created = await call<Created>('creer', undefined, { form: JSON.stringify(form) });
    if (!created) return;
    setResult(created);
    setStale(false);
    if (created.pdf) {
      const bytes = Uint8Array.from(atob(created.pdf), (c) => c.charCodeAt(0));
      const pdf = new File([bytes], 'facture.pdf', { type: 'application/pdf' });
      setForm(created.form);
      setFile(pdf);
      setUrl(URL.createObjectURL(pdf));
    }
  }

  const payload = () => ({ form: JSON.stringify(form), confirmed: confirmed ? 'oui' : 'non' });

  async function generate() {
    const data = await call<{ file: string }>('generer', file!, payload());
    if (data) setGenerated(data.file);
  }

  async function send() {
    setSent(await call<Sent>('envoyer', file!, payload()));
  }

  const fileName = () => `${form.number.replaceAll('/', '-')}-facturx.pdf`;

  /** Un seul clic : réutilise le fichier déjà produit, sinon le génère, puis l'enregistre. */
  async function download() {
    let data = sent?.file || generated;
    if (!data) {
      const made = await call<{ file: string }>('generer', file!, payload());
      if (!made) return;
      data = made.file;
      setGenerated(data);
    }
    const link = document.createElement('a');
    link.href = `data:application/pdf;base64,${data}`;
    link.download = fileName();
    link.click();
  }

  const errors = result?.issues.filter((i) => i.severity === 'erreur') ?? [];

  const input = (path: string, label: string, value: string, onChange: (v: string) => void,
    props: { type?: string; hint?: string; wide?: string; numeric?: boolean; issue?: string } = {}) => {
    const id = fieldId(path);
    const problem = errors.find((i) => i.field === (props.issue ?? path));
    const described = [props.hint && `${id}-aide`, problem && `${id}-erreur`].filter(Boolean).join(' ');
    return (
      <div className={`field ${props.wide ?? ''}`}>
        <label htmlFor={id}>{label}</label>
        <input id={id} type={props.type ?? 'text'} value={value} inputMode={props.numeric ? 'decimal' : undefined}
          aria-invalid={problem ? true : undefined} aria-describedby={described || undefined}
          onChange={(e) => onChange(e.target.value)} />
        {problem && <span className="field-error" id={`${id}-erreur`}>{problem.message}</span>}
        {props.hint && <small id={`${id}-aide`}>{props.hint}</small>}
      </div>
    );
  };

  const select = (id: string, label: string, value: string, onChange: (v: string) => void, options: [string, string][], wide = '') => (
    <div className={`field ${wide}`}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  );

  const checkbox = (path: string, label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="check" htmlFor={fieldId(path)}>
      <input id={fieldId(path)} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );

  const party = (who: 'seller' | 'buyer', legend: string, extra: ReactNode) => {
    const value = form[who];
    const set = (key: keyof PartyForm) => (v: string) => update({ [who]: { ...value, [key]: v } });
    return (
      <fieldset id={fieldId(who)} tabIndex={-1}>
        <legend>{legend}</legend>
        {extra}
        <div className="grid">
          {input(`${who}.name`, 'Nom ou raison sociale', value.name, set('name'), { wide: 'full' })}
          {input(`${who}.siren`, 'SIREN (9 chiffres)', value.siren, set('siren'), { wide: 'half', numeric: true })}
          {input(`${who}.vatId`, 'Numéro de TVA', value.vatId, set('vatId'), { wide: 'half' })}
        </div>
        <div id={fieldId(`${who}.electronicAddress`)} tabIndex={-1}>
          {input(`${who}.eAddress`, 'Adresse de facturation électronique', value.eAddress, set('eAddress'),
            { issue: `${who}.electronicAddress`, hint: 'Là où les factures électroniques sont reçues, souvent le SIREN.' })}
        </div>
        <div id={fieldId(`${who}.address`)} tabIndex={-1} className="grid">
          {input(`${who}.line1`, 'Adresse', value.line1, set('line1'), { wide: 'full' })}
          {input(`${who}.postcode`, 'Code postal', value.postcode, set('postcode'), { wide: 'third', numeric: true })}
          {input(`${who}.city`, 'Ville', value.city, set('city'), { wide: 'third' })}
          {input(`${who}.address.country`, 'Pays', value.country, set('country'), { wide: 'third' })}
        </div>
      </fieldset>
    );
  };

  const setLine = (index: number, patch: Partial<LineForm>) =>
    update({ lines: form.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)) });

  const parsedLines = toInvoice(form).invoice.lines;
  const total = euros(formatCents(liveTotals(form).grossCents));
  const showWork = mode === 'creation' || Boolean(file);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M3 23h26M6 23v-6c0-5.5 4.5-9 10-9s10 3.5 10 9v6M11.5 23v-5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4v5" />
          </svg>
          <h1>Passerelio</h1>
        </div>
        <nav className="switch" aria-label="Que voulez-vous faire ?">
          <button type="button" aria-pressed={mode === 'creation'} onClick={() => reset('creation')}>Nouvelle facture</button>
          <button type="button" aria-pressed={mode === 'depot'} onClick={() => reset('depot')}>J'ai déjà un PDF</button>
        </nav>
        <p className="badge" role="note">
          <strong>Version d'essai.</strong> Plateforme simulée, rien n'est transmis.
        </p>
      </header>

      <main>
        <div className="intro">
          <h2>{mode === 'creation' ? 'Créer une facture électronique' : 'Convertir votre facture PDF'}</h2>
          <p>{mode === 'creation'
            ? "Donnez un numéro qui suit votre dernière facture, sans trou : la numérotation n'est pas automatique."
            : 'Déposez le PDF, recopiez ses données, vérifiez, puis récupérez la facture électronique.'}</p>
        </div>

        {mode === 'depot' && (
          <div className={`drop ${file ? 'compact' : ''} ${dragging ? 'over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
            <label htmlFor="pdf">
              <strong>{file ? `Fichier choisi : ${file.name}` : 'Choisissez ou glissez votre facture PDF'}</strong>
              <span>PDF produit par votre logiciel, 5 Mo au plus. Les scans ne sont pas acceptés.</span>
            </label>
            <input id="pdf" type="file" accept="application/pdf,.pdf" onChange={(e) => choose(e.target.files?.[0])} />
            {!file && error && <div ref={report} tabIndex={-1} role="alert" className="message danger">{error}</div>}
          </div>
        )}

        {showWork && (
          <div className={`work ${mode}`}>
            <aside aria-label="Aperçu">
              {file ? (
                <div className="preview">
                  <iframe src={url} title={`Aperçu de ${file.name}`} />
                  <a href={url} target="_blank" rel="noreferrer">Ouvrir le PDF dans un autre onglet</a>
                </div>
              ) : <Draft form={form} />}
            </aside>

            <form onSubmit={check} noValidate aria-label="Données de la facture">
              <div className="panel">
                <fieldset>
                  <legend>Facture</legend>
                  <div className="grid">
                    {input('number', 'Numéro', form.number, (v) => update({ number: v }), { wide: 'third' })}
                    {select('f-type', 'Type', form.typeCode, (v) => update({ typeCode: v as InvoiceForm['typeCode'] }),
                      [['380', 'Facture'], ['381', 'Avoir']], 'third')}
                    {select('f-cadre', 'Nature de la vente', form.businessProcess, (v) => update({ businessProcess: v as InvoiceForm['businessProcess'] }),
                      [['S1', 'Prestation de services'], ['B1', 'Livraison de biens'], ['M1', 'Biens et services']], 'third')}
                    {input('issueDate', "Date d'émission", form.issueDate, (v) => update({ issueDate: v }), { type: 'date', wide: 'third' })}
                    {input('dueDate', 'Échéance', form.dueDate, (v) => update({ dueDate: v }), { type: 'date', wide: 'third' })}
                    {input('deliveryDate', 'Livraison ou prestation', form.deliveryDate, (v) => update({ deliveryDate: v }), { type: 'date', wide: 'third' })}
                  </div>
                  {form.typeCode === '381' && (
                    <div className="grid">
                      {input('precedingInvoice.number', 'Numéro de la facture corrigée', form.precedingNumber, (v) => update({ precedingNumber: v }), { wide: 'half' })}
                      {input('precedingInvoice.date', 'Sa date', form.precedingDate, (v) => update({ precedingDate: v }), { type: 'date', wide: 'half' })}
                    </div>
                  )}
                  {checkbox('vatOnDebits', "J'ai opté pour la TVA d'après les débits", form.vatOnDebits, (v) => update({ vatOnDebits: v }))}
                </fieldset>

                <div className="parties">
                  {party('seller', 'Votre entreprise',
                    checkbox('vatFranchise', 'Franchise en base de TVA (art. 293 B)', form.vatFranchise, (v) => update({
                      vatFranchise: v,
                      lines: form.lines.map((l) => (v ? { ...l, vatCategory: 'E', reason: l.reason || 'TVA non applicable, art. 293 B du CGI' } : { ...l, vatCategory: 'S', reason: '' })),
                    })))}
                  {party('buyer', 'Votre client',
                    checkbox('buyer', 'Mon client est un particulier', form.buyerIsIndividual, (v) => update({ buyerIsIndividual: v })))}
                </div>

                <fieldset id={fieldId('lines')} tabIndex={-1}>
                  <legend>Lignes</legend>
                  {form.lines.map((line, i) => (
                    <div key={i} className="line" role="group" aria-label={`Ligne ${i + 1}`} id={fieldId(`lines.${i}`)} tabIndex={-1}>
                      <div className="grid">
                        {input(`lines.${i}.name`, 'Désignation', line.name, (v) => setLine(i, { name: v }), { wide: 'full' })}
                        {input(`lines.${i}.quantity`, 'Quantité', line.quantity, (v) => setLine(i, { quantity: v }), { wide: 'third', numeric: true })}
                        {select(`unite-${i}`, 'Unité', line.unit, (v) => setLine(i, { unit: v }),
                          [['C62', 'Unité'], ['HUR', 'Heure'], ['DAY', 'Jour']], 'third')}
                        {input(`lines.${i}.price`, 'Prix unitaire HT (€)', line.price, (v) => setLine(i, { price: v }), { wide: 'third', numeric: true })}
                        {input(`lines.${i}.discount`, 'Remise HT (€)', line.discount, (v) => setLine(i, { discount: v }), { wide: 'third', numeric: true })}
                        {select(`regime-${i}`, 'Régime de TVA', line.vatCategory, (v) => setLine(i, { vatCategory: v as LineForm['vatCategory'] }),
                          [['S', 'TVA normale'], ['E', 'Exonéré'], ['AE', 'Autoliquidation'], ['Z', 'Taux zéro']], 'third')}
                        {line.vatCategory === 'S'
                          ? input(`lines.${i}.vatRateBp`, 'Taux de TVA (%)', line.rate, (v) => setLine(i, { rate: v }), { wide: 'third', numeric: true })
                          : input(`lines.${i}.exemptionReason`, 'Motif', line.reason, (v) => setLine(i, { reason: v }), { wide: 'third' })}
                      </div>
                      <div className="line-foot">
                        <span>Ligne {i + 1} : <strong>{euros(formatCents(lineNetCents(parsedLines[i]!)))}</strong> HT</span>
                        {form.lines.length > 1 && (
                          <button type="button" className="quiet" onClick={() => update({ lines: form.lines.filter((_, j) => j !== i) })}>
                            Retirer la ligne {i + 1}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <button type="button" className="secondary" onClick={() => update({ lines: [...form.lines, emptyLine()] })}>Ajouter une ligne</button>
                </fieldset>

                <fieldset>
                  <legend>Livraison</legend>
                  {checkbox('otherDelivery', "L'adresse de livraison diffère de celle du client", form.otherDelivery, (v) => update({ otherDelivery: v }))}
                  {form.otherDelivery && (
                    <div className="grid" id={fieldId('deliveryAddress')} tabIndex={-1}>
                      {input('delivery.line1', 'Adresse', form.delivery.line1, (v) => update({ delivery: { ...form.delivery, line1: v } }), { wide: 'full' })}
                      {input('delivery.postcode', 'Code postal', form.delivery.postcode, (v) => update({ delivery: { ...form.delivery, postcode: v } }), { wide: 'half', numeric: true })}
                      {input('delivery.city', 'Ville', form.delivery.city, (v) => update({ delivery: { ...form.delivery, city: v } }), { wide: 'half' })}
                    </div>
                  )}
                </fieldset>

                {mode === 'depot' && (
                  <fieldset id={fieldId('declaredTotals')} tabIndex={-1}>
                    <legend>Totaux écrits sur le PDF</legend>
                    <div className="grid">
                      {input('totalNet', 'Total HT (€)', form.totalNet, (v) => update({ totalNet: v }), { wide: 'third', numeric: true })}
                      {input('totalVat', 'Total TVA (€)', form.totalVat, (v) => update({ totalVat: v }), { wide: 'third', numeric: true })}
                      {input('totalGross', 'Total TTC (€)', form.totalGross, (v) => update({ totalGross: v }), { wide: 'third', numeric: true })}
                    </div>
                  </fieldset>
                )}

                <fieldset>
                  <legend>Mentions de paiement</legend>
                  <p className="note">{mode === 'creation'
                    ? 'Obligatoires. Les textes proposés sont à adapter avec votre comptable.'
                    : 'Obligatoires : recopiez celles écrites sur le PDF.'}</p>
                  {input('notePmt', 'Indemnité de recouvrement', form.notePmt, (v) => update({ notePmt: v }))}
                  {input('notePmd', 'Pénalités de retard', form.notePmd, (v) => update({ notePmd: v }))}
                  {input('noteAab', 'Escompte', form.noteAab, (v) => update({ noteAab: v }))}
                </fieldset>
              </div>

              <div className="actionbar">
                <p><span>Total TTC calculé</span><strong>{total}</strong></p>
                <button type="submit" disabled={busy}>{busy ? 'Patientez…' : mode === 'creation' ? 'Créer la facture' : 'Vérifier'}</button>
              </div>

              <div ref={report} tabIndex={-1} aria-live="polite" className="report">
                {error && <div role="alert" className="message danger">{error}</div>}

                {result && result.issues.length > 0 && (
                  <section className="problems" aria-label="Points à traiter">
                    <h3>{errors.length ? `${errors.length} point${errors.length > 1 ? 's' : ''} à corriger` : 'À vérifier avant de continuer'}</h3>
                    {stale && <p className="note">La saisie a changé : relancez la vérification pour mettre cette liste à jour.</p>}
                    <ul>
                      {result.issues.map((issue, i) => (
                        <li key={i} className={issue.severity === 'erreur' ? 'danger' : 'warning'}>
                          <span className="where">{zone(issue.field)}</span>
                          <a href={`#${fieldId(issue.field)}`} onClick={(e) => { e.preventDefault(); document.getElementById(fieldId(issue.field))?.focus(); }}>
                            {issue.message}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {result?.ready && !stale && !sent && (
                  <section className="confirm" aria-labelledby="titre-confirmation">
                    <h3 id="titre-confirmation">Tout est conforme. Confirmez.</h3>
                    <p className="summary">{form.buyer.name} · {form.number} · <strong>{euros(result.totals.gross)}</strong> TTC</p>
                    {checkbox('confirm', "J'ai comparé chaque donnée avec le PDF", confirmed, setConfirmed)}
                    <div className="actions">
                      <button type="button" disabled={!confirmed || busy} onClick={download}>Télécharger le PDF</button>
                      <button type="button" className="secondary" disabled={!confirmed || busy} onClick={generate}>Générer la facture électronique</button>
                      <button type="button" className="secondary" disabled={!confirmed || busy} onClick={send}>Envoyer (simulation)</button>
                    </div>
                    {generated && (
                      <p role="status" className="message success">
                        Facture électronique prête. Rien n'a été envoyé.{' '}
                        <a href={`data:application/pdf;base64,${generated}`} download={fileName()}>Enregistrer le fichier</a>
                      </p>
                    )}
                  </section>
                )}

                {sent && (
                  <div role="status" className={`message ${sent.receipt.status === 'deposee' ? 'success' : 'danger'}`}>
                    <p>{sent.receipt.status === 'deposee'
                      ? `Facture déposée sur la plateforme simulée (référence ${sent.receipt.id}).`
                      : sent.receipt.reason}</p>
                    <button type="button" onClick={download}>Télécharger le PDF</button>
                  </div>
                )}
              </div>
            </form>
          </div>
        )}
      </main>
    </>
  );
}
