// Lecture des requêtes. Aucune donnée de facture n'est journalisée.
import type { InvoiceForm } from './form.ts';
import { emptyForm } from './form.ts';
import { MAX_BYTES, Refused } from './service.ts';

export async function readRequest(request: Request, needsFile = true) {
  // Seule l'application elle-même peut appeler ces routes depuis un navigateur.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') throw new Refused('Requête refusée.');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 200_000)
    throw new Refused('Fichier trop lourd : 5 Mo au plus.');

  const data = await request.formData();
  const file = data.get('file');
  if (needsFile && !(file instanceof File)) throw new Refused('Aucun fichier reçu.');
  const raw = data.get('form');
  let form: InvoiceForm = emptyForm();
  if (typeof raw === 'string') form = { ...form, ...JSON.parse(raw) };
  return { pdf: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(), form, confirmed: data.get('confirmed') === 'oui' };
}

export async function respond(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (error) {
    if (error instanceof Refused) return Response.json({ error: error.message }, { status: 422 });
    console.error('Erreur interne :', error instanceof Error ? error.name : 'inconnue');
    return Response.json({ error: "Une erreur est survenue. Rien n'a été envoyé." }, { status: 500 });
  }
}
