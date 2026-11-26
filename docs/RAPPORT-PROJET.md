# Passerelio : état du projet

Arrêté au 26 novembre 2026, commit `8c485f1`.

## 1. En bref

Passerelio vise à aider les TPE, PME et startups à passer à la facturation électronique, en France d'abord.

**Aujourd'hui : une version d'essai qui fonctionne sur un seul ordinateur.** Elle produit des factures électroniques (Factur-X), mais **ne transmet rien** et **ne conserve rien**. Elle ne doit pas être mise en ligne ni présentée comme conforme.

Échéance : l'émission électronique devient obligatoire pour les TPE et PME le **01/09/2027**. La réception l'est depuis le 01/09/2026.

## 2. Ce qui a été créé

### Fonctions

| Fonction | Détail |
|---|---|
| Nouvelle facture | Saisie, brouillon en direct, PDF mis en page |
| Dépôt d'un PDF existant | Saisie à la main des données à côté de l'aperçu |
| Contrôles | Mentions obligatoires, SIREN, TVA, totaux, messages en français |
| Concordance | Numéro, total HT et total TTC recherchés dans le PDF |
| Factur-X | Profil EN 16931, PDF/A-3 |
| Téléchargement | PDF fini, après confirmation |
| Envoi | **Simulé**, avec protection contre les doublons |
| Cas gérés | Facture, avoir, remise par ligne, plusieurs taux, autoliquidation, franchise de TVA, adresse de livraison |
| Démarrage | `Lancer Passerelio.cmd` (http://127.0.0.1:3210) |

### Code

| Dossier | Rôle |
|---|---|
| `packages/core` | Modèle de facture et calculs (montants en entiers) |
| `packages/rules-fr` | Règles françaises, chacune avec sa source |
| `packages/facturx` | XML, lecture du texte, mise en page, intégration au PDF |
| `packages/pa` | Interface de plateforme agréée et simulation |
| `apps/web` | Application Next.js |
| `scripts` | Démarrage et téléchargement du validateur |
| `essais` | Client test, parcours automatisé, captures, facture d'essai |

Techniques : TypeScript, Node 24, Next.js, React, pdf-lib, pdfjs-dist. Police DejaVu et profil couleur inclus avec le code.

### Documents

| Fichier | Contenu |
|---|---|
| `README.md` | Installation et utilisation |
| `docs/phase-1-cadrage.md` | Cadrage « Facturo » (antérieur) |
| `docs/phase-2-design.md` | Parcours et système de design (antérieur) |
| `docs/superpowers/specs/2026-11-26-passerelle-migration-design.md` | Conception de la passerelle |
| `docs/rapport-client-test.md` | Test avec un client fictif |
| `tasks/plan.md`, `tasks/todo.md` | Plan et tâches |
| `design/contrast-check.mjs` | Contrôle des contrastes |

Dépôt : https://github.com/Daloche/Passerelio (privé).

### Décisions prises

- Approche « passerelle », branchée sur une plateforme agréée partenaire, sans en devenir une.
- La passerelle est traitée comme la première étape de Facturo (hypothèse annoncée, non contredite).
- Ajout ensuite de la création de factures sans PDF, ce qui élargit le périmètre.
- Nom retenu pour le dépôt : Passerelio. Domaines `.com` et `.fr` non enregistrés au 26/11 ; **marque non vérifiée**.

## 3. Ce qui a été vérifié

| Vérification | Résultat |
|---|---|
| Tests unitaires | 69 sur 69 |
| Compilation | sans erreur |
| Validateur Mustang 2.26.0 | 5 cas acceptés : PDF créé par l'application, facture, avoir, autoliquidation, franchise |
| Parcours dans un navigateur automatisé | réussi, exécuté avant le dernier commit sur le même code |
| Client test fictif | 13 situations conformes à l'attendu (au commit `3b44141`) |

**Non vérifié**
- Aucun utilisateur réel.
- Aucune plateforme agréée n'a reçu un fichier.
- Aucune vraie facture d'un client.
- Aperçu du PDF dans un vrai navigateur.
- Lecteur d'écran.
- Revue de code ou de sécurité indépendante.
- Normes AFNOR XP Z12-012 et XP Z12-013 (payantes).

## 4. Limites actuelles

- Plateforme simulée : rien n'est transmis.
- Aucun compte ni protection d'accès ; aucune base de données ni archivage.
- Saisie entièrement manuelle pour un PDF déposé.
- La concordance avec le PDF est sommaire : client, date, TVA et lignes ne sont pas comparés. Un total écrit sans centimes est refusé à tort.
- Un scan passé par une reconnaissance de texte (OCR) n'est pas détecté.
- Numérotation non automatique.
- Non gérés : acomptes, remises globales, frais, factures déjà payées, devises autres que l'euro, ventes aux particuliers et à l'étranger (e-reporting).
- Réception des factures fournisseurs non gérée.
- Si un nombre est vide ou illisible, les autres erreurs n'apparaissent qu'après sa correction.
- Les doublons ne sont détectés que tant que le serveur reste allumé.

## 5. Ce qui reste à faire

### À faire par le porteur du projet

| Priorité | Action | Pourquoi |
|---|---|---|
| 1 | Contacter au moins deux plateformes agréées (accès de test, droit de revente, tarif) | Sans elles, le produit ne transmet rien |
| 2 | Montrer l'application à 3 à 5 entreprises | Savoir si le besoin existe avant d'investir |
| 3 | Réunir 10 à 20 factures PDF anonymisées dans `factures/` (exclu de Git) | Nécessaire à la lecture automatique |
| 4 | Faire confirmer par un comptable : mentions de paiement proposées, SIREN utilisé comme identifiant fiscal en franchise | Choix non validés |
| 5 | Vérifier la marque (data.inpi.fr, TMview) et réserver les domaines | Avant tout logo ou communication |
| 6 | Définir l'offre, le prix, le temps disponible et la date de bêta (mars 2027 envisagé) | Cadrer la suite |

### Développement (voir `tasks/todo.md` : 6 tâches cochées sur 15)

| Tâche | Contenu | État |
|---|---|---|
| 6 | Extraction du texte et mesure sur vraies factures | partielle |
| 7 | Reconnaissance et préremplissage des champs | à faire |
| 8 | Dépôt et aperçu | fait, aperçu à vérifier à l'œil |
| 10 | Conversion, envoi et suivi des statuts | partielle (simulation, pas de suivi) |
| 11 | Base de données et numéros uniques | à faire |
| 12 | Comptes et isolation entre entreprises | à faire |
| 13 | Connexion à une plateforme réelle | à faire, dépend de l'action 1 |
| 14 | Chiffrement, conservation, suppression, export | à faire |
| 15 | Mise en ligne dans l'Union européenne, sauvegardes | à faire |

### Avant la première vraie facture d'un client

- Plateforme réelle testée en bac à sable (tâche 13).
- Comptes, données protégées et sauvegardées (tâches 11, 12, 14, 15).
- Spécifications officielles et normes AFNOR relues, dont l'annuaire des adresses électroniques.
- Conservation légale des factures : qui archive, combien de temps.
- RGPD : contrat de sous-traitance, durées, suppression.
- Conditions générales d'utilisation et responsabilité en cas de rejet.
- Revue de sécurité (les données reçues par le serveur ne sont pas encore validées strictement).

### Plus tard

Réception des factures fournisseurs, e-reporting, autres pays, puis le reste de Facturo (devis, relances, paiements, catalogue).

## 6. Reprendre le projet

```bash
npm install
npm test                  # tests unitaires
npm run build             # types et application
npm run lancer            # démarre et ouvre le navigateur
npm run mustang           # télécharge le validateur (Java requis)
npm run test:conformite   # validation Factur-X
```

Prochaine étape recommandée : l'action 1 en parallèle de l'action 2. Côté code, la tâche 7 dès que des factures sont disponibles, sinon la tâche 11.
