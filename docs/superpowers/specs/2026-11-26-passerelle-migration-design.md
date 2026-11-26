# Passerelle de migration vers la facturation électronique : conception

Date : 26 novembre 2026. **Statut : brouillon, en attente de validation.**

Légende : **[Décidé]** choisi par le porteur du projet · **[Proposé]** choix par défaut à corriger si besoin · **[À vérifier]** fait non confirmé par une source officielle.

## 1. Intention

- **[Décidé]** Faciliter le passage des entreprises à la facturation électronique.
- **[Décidé]** Cible de départ : TPE, PME et startups en France, puis extension à l'international.
- **[Décidé]** Approche B, la passerelle : l'entreprise garde sa façon de produire ses factures.
- Échéance : l'émission devient obligatoire pour les TPE et PME le 01/09/2027. La réception l'est depuis le 01/09/2026.

## 2. Lien avec les documents existants (« Facturo »)

`docs/phase-1-cadrage.md` et `docs/phase-2-design.md` décrivent un logiciel complet (devis, factures, relances, achats) pour des PME de 10 à 250 salariés en services B2B.

**[Proposé]** La passerelle devient la première brique de Facturo, et le reste est repoussé. On reprend la décision « branché sur une PA partenaire », le système de design et les exigences d'accessibilité. La cible de ce document (TPE, PME, startups) remplace l'hypothèse Q2 de la phase 2. **À confirmer** : B pourrait aussi remplacer complètement Facturo.

La phase 2 renvoie à `design/prototype.html`, absent du dossier.

## 3. Objectifs

1. Transformer une facture PDF existante en facture électronique conforme et la transmettre par une plateforme agréée (PA).
2. Dire en langage clair ce qui manque et comment le corriger.
3. **[Proposé]** Première facture transmise moins de 15 minutes après l'inscription.
4. Permettre d'ajouter un pays sans réécrire le cœur.

### Hors périmètre de la V1 [Proposé]

- Devis, création de factures, relances, paiement en ligne, banque, comptabilité.
- Écrans de réception des factures fournisseurs (elle passe par l'interface de la PA partenaire).
- Ventes aux particuliers et à l'étranger (e-reporting) : détectées et refusées avec une explication.
- PDF scannés ou photos, fichiers Word et Excel bruts : l'utilisateur exporte en PDF.
- Devenir soi-même plateforme agréée.
- Tout pays autre que la France.

### Échecs à éviter

- Transmettre une donnée mal lue que l'utilisateur n'a pas vue.
- Transmettre deux fois la même facture.
- Laisser croire qu'une entreprise est en règle alors que la réception ou l'e-reporting ne sont pas couverts.

## 4. Approches envisagées

| Approche | Avantage | Inconvénient |
|---|---|---|
| A. Logiciel de facturation complet | Usage régulier | Change les habitudes, marché chargé, long à construire |
| **B. Passerelle de migration [Décidé]** | Répond directement à la migration | Lecture du PDF faillible ; dépend d'une PA |
| C. Diagnostic de conformité | Rapide à construire | Usage unique, n'envoie rien |

## 5. Parcours

1. **Inscription** : e-mail, puis SIREN de l'entreprise.
2. **Dépôt** d'une ou plusieurs factures PDF contenant du texte.
3. **Lecture** automatique des champs.
4. **Contrôle** : champs manquants ou incohérents signalés (SIREN du client, catégorie d'opération, adresse de livraison si différente, option TVA sur les débits, totaux).
5. **Validation** : PDF à gauche, données lues à droite. L'utilisateur corrige puis confirme. Aucun envoi sans confirmation.
6. **Conversion** en Factur-X.
7. **Transmission** à la PA.
8. **Suivi** : statut affiché, motif de rejet traduit en clair.

```
┌ Facture F-2026-0412 ───────────────┬──────────────────────────────┐
│                                    │ Client   Durand SAS          │
│        aperçu du PDF               │ SIREN    ⚠ manquant [______] │
│                                    │ Total HT 1 200,00 €          │
│                                    │ TVA        240,00 €  ✓       │
│                                    │        [ Valider et envoyer ]│
└────────────────────────────────────┴──────────────────────────────┘
```

## 6. Règles

- **[Proposé]** L'entreprise garde sa numérotation. La passerelle bloque un numéro déjà transmis pour le même émetteur.
- Une facture transmise n'est plus modifiable. La correction passe par un avoir, produit par l'outil habituel puis déposé.
- **[Proposé]** Les avoirs au format PDF sont acceptés comme les factures.
- Les champs corrigés sont mémorisés par client pour ne pas les ressaisir.
- Le client doit recevoir la version électronique, pas aussi le PDF d'origine comme second original. L'interface l'explique. **[À vérifier]**
- Une erreur de transmission ne perd rien : nouvel essai sans double envoi.

## 7. Architecture [Proposé]

| Module | Rôle | Dépend du pays |
|---|---|---|
| Dépôt | Reçoit et conserve le fichier d'origine | Non |
| Lecture | PDF vers données de facture, avec un niveau de confiance par champ | Peu |
| Modèle | Facture structurée alignée sur la norme européenne EN 16931 | Non |
| Règles `fr` | Mentions obligatoires et contrôles | Oui |
| Format | Production Factur-X | Oui |
| Adaptateur PA | Envoi et statuts ; une PA simulée pour le développement | Oui |
| Interface web | Parcours ci-dessus | Textes seulement |

- TypeScript et PostgreSQL, hébergement dans l'Union européenne (hypothèse Q4 de la phase 2).
- Lancement local sans Docker : Docker n'était pas installé au 06/11/2026.
- Données de chaque entreprise isolées ; fichiers chiffrés au repos.

## 8. Tests et critères de réussite [Proposé]

- Un jeu de factures PDF anonymisées issues de vrais outils (Word, Excel, au moins deux logiciels).
- Chaque Factur-X produit passe les validateurs de schéma et de règles métier.
- Montants, numéro, date et SIREN : jamais transmis sans validation visible.
- Parcours complet réussi contre la PA simulée, puis dans le bac à sable d'une PA réelle.
- Calendrier visé : bêta privée en mars 2027, ouverture en mai 2027.

## 9. À vérifier avant ou pendant la construction

1. **PA partenaire** : API, bac à sable, contrat autorisant la revente, tarif. Pistes repérées sur des sites tiers, non vérifiées : SuperPDP, Iopole. Comparer à la [liste officielle](https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees).
2. **Spécifications** : profil Factur-X accepté, mentions obligatoires et leurs dates, statuts. Source : [spécifications externes](https://www.impots.gouv.fr/specifications-externes-b2b).
3. **Annuaire** : comment la PA partenaire inscrit un client, et effet sur sa réception.
4. **Conservation** : qui archive, et combien de temps.
5. **RGPD** : contrat de sous-traitance, durée de conservation des fichiers.
6. **Demande** : montrer le parcours à quelques entreprises avant de développer la lecture automatique en détail.

## 10. Laissé au constructeur

Bibliothèques, méthode de lecture des PDF (à choisir sur essais avec le jeu de test), schéma de base de données, découpage en tâches.

## Relecture

Relu par l'auteur du document uniquement ; aucun relecteur indépendant. Les faits réglementaires viennent des documents du 6 novembre et de recherches sur des sites commerciaux.

## Évolution du 26/11/2026

**[Décidé]** L'application permet aussi de créer une facture sans PDF de départ (« Nouvelle facture »), et de générer le Factur-X sans l'envoyer. Cela revient sur l'exclusion de la création de factures (section 3). Non couvert : numérotation continue automatique, conservation, fichier clients et catalogue.
