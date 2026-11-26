# Tâches

Chaque tâche est terminée quand ses critères sont remplis et que `npm test` et `npm run build` passent.

## Phase 1 : prouver le cœur

- [x] **1. Socle du projet** (S) · dépend de : rien
  - Espaces de travail npm, TypeScript strict, tests, `.gitignore` (dont les factures réelles), README.
  - Vérification : `npm install`, `npm test`, `npm run build` réussissent.
- [x] **2. Modèle de facture et calculs** (S) · dépend de : 1
  - Facture alignée sur EN 16931, montants en centimes, totaux et TVA par taux.
  - Vérification : tests sur plusieurs taux, remises, arrondis et avoirs.
- [x] **3. Contrôles français** (M) · dépend de : 2
  - Lire d'abord les spécifications officielles et noter la source de chaque règle.
  - SIREN, mentions obligatoires, cohérence des totaux ; message en français indiquant quoi corriger.
  - Ventes aux particuliers et à l'étranger refusées avec explication.
  - Vérification : un test valide et un test en échec par règle.
- [x] **4. Production du Factur-X** (M) · dépend de : 2
  - XML conforme au profil retenu, intégré au PDF d'origine en PDF/A-3.
  - Vérification : le fichier passe un validateur Factur-X externe (Java disponible).
  - **État au 26/11/2026 : exemple accepté par Mustang 2.26.0, sans avertissement sur les règles françaises BR-FR.**
- [x] **5. PA simulée et adaptateur** (S) · dépend de : 2
  - Envoyer, lire le statut, simuler rejet et panne.
  - Un nouvel essai ou un double clic ne crée jamais deux envois.
  - Vérification : tests de rejet, panne et doublon.

**Point de contrôle 1** : des données saisies donnent un Factur-X validé, transmis à la PA simulée. Relecture ensemble.

## Phase 2 : lire les PDF

- [ ] **6. Extraction du texte et mesure** (M) · dépend de : 2, action B
  - Texte et positions ; PDF scanné refusé avec explication.
  - Script qui mesure les champs bien lus sur le jeu de factures.
  - Vérification : taux de réussite par champ affiché.
  - **État au 26/11/2026 : extraction du texte et refus des scans faits ; positions et mesure sur de vraies factures à faire.**
- [ ] **7. Reconnaissance des champs** (M) · dépend de : 6
  - Numéro, date, SIREN, totaux, TVA, lignes, avec un niveau de confiance par champ.
  - Un champ incertain est signalé, jamais deviné en silence.
  - Vérification : mesure de la tâche 6 comparée aux valeurs attendues.

**Point de contrôle 2** : décider si la lecture est assez fiable ou s'il faut une autre méthode.

## Phase 3 : parcours web

- [ ] **8. Dépôt et aperçu** (M) · dépend de : 1, 6
  - Dépôt d'un PDF, limite de taille, type contrôlé, aperçu ; système de design de la phase 2.
  - Vérification : test navigateur du dépôt, y compris un fichier refusé.
  - **État au 26/11/2026 : fait et testé, sauf l'aperçu du PDF, à vérifier à l'œil dans un vrai navigateur.**
- [x] **9. Écran de contrôle et validation** (M) · dépend de : 3, 7, 8
  - PDF à gauche, champs à droite, manques liés au champ ; envoi impossible sans confirmation.
  - Vérification : test navigateur de correction puis validation ; clavier seul.
  - **État au 26/11/2026 : fait avec saisie manuelle (la reconnaissance, tâche 7, attend de vraies factures).**
- [ ] **10. Conversion, envoi et suivi** (M) · dépend de : 4, 5, 9
  - Statut visible, rejet traduit en clair, nouvel essai.
  - Vérification : parcours complet contre la PA simulée.
- [ ] **11. Base de données** (M) · dépend de : 10
  - Factures, statuts, journal ; numéro unique par émetteur.
  - Vérification : un redémarrage conserve les données ; doublon refusé.
- [ ] **12. Comptes et isolation** (M) · dépend de : 11
  - Inscription par e-mail et SIREN ; chaque entreprise ne voit que ses données.
  - Vérification : test prouvant qu'un compte ne peut pas lire les données d'un autre.

**Point de contrôle 3** : parcours complet en local, revue de sécurité, essai par une personne extérieure.

## Phase 4 : ouvrir à de vraies entreprises

- [ ] **13. Connexion à la PA réelle** (M) · dépend de : 5, 12, action A
  - Vérification : envoi et statuts réussis dans le bac à sable.
- [ ] **14. Protection des données** (M) · dépend de : 12
  - Fichiers chiffrés, durée de conservation, suppression et export, aucune donnée de facture dans les journaux.
  - Vérification : tests et revue avec `security-and-hardening`.
- [ ] **15. Mise en ligne dans l'Union européenne** (M) · dépend de : 13, 14
  - Hébergement, PostgreSQL, sauvegardes testées, surveillance.
  - Vérification : restauration d'une sauvegarde réussie.

**Point de contrôle 4** : prêt pour la bêta privée, après vérification des points juridiques de la conception (section 9).
