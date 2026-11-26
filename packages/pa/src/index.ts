// Interface avec la plateforme agréée (PA) et PA simulée pour le développement.
// La PA simulée ne reproduit pas l'API normalisée XP Z12-013, non consultée à ce jour.

export interface Submission {
  sellerSiren: string;
  number: string;
  /** AAAA-MM-JJ */
  issueDate: string;
  file: Uint8Array;
  /** empreinte des données de la facture, indépendante de l'horodatage du fichier */
  contentHash: string;
}

export interface Receipt {
  id: string;
  status: 'deposee' | 'rejetee';
  reason?: string;
}

export interface PaAdapter {
  /** Doit être idempotent : une même clé et une même empreinte rendent le même reçu. */
  deposit(key: string, submission: Submission): Promise<Receipt>;
  getStatus(id: string): Promise<Receipt>;
}

export class PaUnavailable extends Error {}
export class DuplicateInvoice extends Error {}

/** Unicité d'une facture (G1.45) : SIREN du vendeur, année d'émission, numéro. */
export const invoiceKey = (s: Submission) => `${s.sellerSiren}/${s.issueDate.slice(0, 4)}/${s.number}`;

/** Fusionne les envois simultanés d'une même facture. La persistance viendra avec la base (tâche 11). */
export function createSubmitter(pa: PaAdapter): (submission: Submission) => Promise<Receipt> {
  const pending = new Map<string, Promise<Receipt>>();
  return (submission) => {
    const key = invoiceKey(submission);
    const slot = `${key}#${submission.contentHash}`;
    let current = pending.get(slot);
    if (!current) {
      current = pa.deposit(key, submission).finally(() => pending.delete(slot));
      pending.set(slot, current);
    }
    return current;
  };
}

export class FakePa implements PaAdapter {
  depositCount = 0;
  #byKey = new Map<string, { hash: string; receipt: Receipt }>();
  #byId = new Map<string, Receipt>();
  #failure?: 'indisponible' | 'reponse-perdue' | 'rejet';

  failNext(failure: 'indisponible' | 'reponse-perdue' | 'rejet'): void {
    this.#failure = failure;
  }

  async deposit(key: string, submission: Submission): Promise<Receipt> {
    const failure = this.#failure;
    this.#failure = undefined;
    if (failure === 'indisponible') throw new PaUnavailable('Plateforme injoignable. Réessayez plus tard.');

    const known = this.#byKey.get(key);
    if (known && known.receipt.status !== 'rejetee') {
      if (known.hash !== submission.contentHash)
        throw new DuplicateInvoice(`La facture ${submission.number} a déjà été transmise avec un autre contenu.`);
      return known.receipt;
    }

    const id = `sim-${++this.depositCount}`;
    const receipt: Receipt = failure === 'rejet'
      ? { id, status: 'rejetee', reason: 'Rejet simulé : données refusées par la plateforme.' }
      : { id, status: 'deposee' };
    this.#byKey.set(key, { hash: submission.contentHash, receipt });
    this.#byId.set(id, receipt);
    if (failure === 'reponse-perdue') throw new PaUnavailable('Réponse non reçue. Réessayez.');
    return receipt;
  }

  async getStatus(id: string): Promise<Receipt> {
    const receipt = this.#byId.get(id);
    if (!receipt) throw new Error(`Dépôt inconnu : ${id}`);
    return receipt;
  }
}
