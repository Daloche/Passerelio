# Phase 1 : cadrage

État au 6 novembre 2026. Nom de code provisoire : **« Facturo »**. Ce nom ne sert qu'à travailler ; il n'a été vérifié ni à l'INPI ni pour la disponibilité du domaine.

## 1. Vérification des faits du brief

Légende : ✅ vérifié sur impots.gouv.fr · ⚠️ trouvé seulement sur des sources tierces · ❌ écart avec le brief · ❓ non vérifié

| # | Affirmation du brief | Statut | Source / commentaire |
|---|---|---|---|
| F1 | Depuis le 01/09/2026, toutes les entreprises assujetties doivent pouvoir recevoir des factures électroniques | ✅ | [impots.gouv.fr, FAQ « À partir de quand suis-je concerné »](https://www.impots.gouv.fr/professionnel/questions/partir-de-quand-suis-je-concerne-par-la-reforme-de-la-facturation) |
| F2 | Émission et e-reporting obligatoires au 01/09/2027 pour les PME, TPE et micro-entreprises | ✅ | Même page. **Omission dans le brief** : les grandes entreprises et les ETI émettent déjà depuis le 01/09/2026. Si nous servons des PME, nous recevrons donc dès aujourd'hui des factures de grands comptes. La réception est le besoin immédiat. |
| F3 | Amendes de 50 € par facture et de 500 € par e-reporting manquant, plafonnées à 15 000 €/an | ⚠️ | Les sites tiers ([Dougs](https://www.dougs.fr/blog/sanction-facturation-electronique/), [Indy](https://www.indy.fr/guide/facturation/electronique/augmentation-penalites-non-conformite/), [Serda](https://conseil.serda.com/post/facturation-electronique-loi-finances-2026-durcit-sanctions-retardataires)) l'attribuent à la loi de finances 2026 du 19/02/2026. Aucune page impots.gouv.fr consultée ne donne ces montants. **À confirmer sur Légifrance (art. 1737 CGI)** avant tout usage commercial. |
| F4 | Aucune sanction appliquée en 2026 | ❓ | Seulement une « tolérance » annoncée et relayée par des blogs ([Obat](https://www.obat.fr/blog/sanction-facturation-electronique/)). Aucun texte officiel n'a été trouvé. Le marketing ne doit pas l'affirmer. |
| F5 | Une plateforme agréée est immatriculée par la DGFiP | ✅ | [Liste officielle](https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees) (mise à jour le 03/11/2026). La candidature exige la conformité fiscale, la sécurité des infrastructures et l'interopérabilité PPF/PA. L'immatriculation définitive n'intervient qu'après les tests d'interopérabilité en conditions réelles. Les sites tiers comptent environ 150 à 165 opérateurs ; je n'ai pas compté moi-même. |
| F6 | Formats Factur-X, UBL et CII | ⚠️ | impots.gouv.fr renvoie à la norme AFNOR **XP Z12-012** (formats du socle), à **XP Z12-013** (API) et aux [spécifications externes v3.2 du 30/04/2026](https://www.impots.gouv.fr/specifications-externes-b2b). Il faut lire le zip v3.2, qui contient les XSD, pour confirmer les trois formats et récupérer les schémas de validation. |
| F7 | ISO 27001 exigée pour une PA | ❓ | Ce n'est pas mentionné sur les pages publiques lues. Seule la « sécurité des infrastructures et des données » est citée. Cela reste une hypothèse. |
| F8 | Offres gratuites chez Qonto, Tiime, Indy et Henrri ; offres payantes chez Pennylane, Sellsy, etc. | ❓ | Non vérifié. Les grilles tarifaires changent souvent ; il faudra un relevé daté avant la phase 6. |
| H1 | La cible PME de 10 à 250 salariés est la plus rentable | Hypothèse | Aucune donnée ne l'étaye. |
| H2 | Le support humain et un tarif lisible sont les leviers de différenciation les plus rapides | Hypothèse | À tester par des entretiens et une page tarifaire A/B. |

Pages non lues, à traiter en phase 3 : le PDF « documentation juridique », le PDF des fréquences et délais d'e-reporting, le zip des spécifications v3.2 et les fichiers XLSX de la liste des PA.

## 2. Décision structurante : devenir PA ou se brancher sur une PA partenaire

| Critère | Devenir PA | Solution branchée sur une PA partenaire (recommandé) |
|---|---|---|
| Délai de mise sur le marché | Dossier, audit et tests d'interopérabilité : plusieurs mois, durée inconnue | Quelques semaines d'intégration API |
| Fenêtre commerciale | Risque de rater la vague PME avant le 01/09/2027 | Lancement possible au premier semestre 2027 |
| Coût et équipe | Exploitation du réseau d'interopérabilité, annuaire, archivage, sécurité et audit | Concentrés sur l'UX, le support et l'encaissement, c'est-à-dire la promesse |
| Dépendance | Aucune | Forte. Pour la limiter, on cible l'API normalisée XP Z12-013 derrière un adaptateur, afin de pouvoir changer de PA |
| Marge | Meilleure à terme | Coût par facture reversé à la PA ; à négocier |

**Recommandation** : une solution branchée sur une PA partenaire au lancement, avec une couche d'abstraction « PA » qui permettrait de devenir PA plus tard si les volumes le justifient. La transmission au PPF, l'annuaire, une partie de l'e-reporting et éventuellement l'archivage sont alors délégués à la PA. Le cahier des charges reste couvert, mais une part de la conformité dépend du partenaire, et le contrat devra le prévoir.

## 3. Risques identifiés dès le cadrage

1. **Marché saturé et gratuit** : la différenciation doit se voir dès la page tarifaire et dans les quinze premières minutes. Sinon, aucune raison de payer.
2. **Le cahier des charges est trop large pour une V1 honnête.** Une V1 qui « tient en production » est réaliste sur les parcours prioritaires. Le paiement en ligne, les connecteurs et le multidevise dépendent de contrats tiers.
3. **Le support humain est un coût fixe**, pas une fonctionnalité. Il faut un dimensionnement (heures d'ouverture, SLA) avant de fixer les prix.
4. **L'archivage probant** doit garantir la valeur probante (intégrité, horodatage, conservation de 10 ans pour le commercial et de 6 ans pour le fiscal). Ces durées sont à confirmer et le prestataire reste à choisir.
5. **Le livrable « code exécutable »** sera fourni par incréments testés, avec une PA simulée (bouchon conforme aux spécifications) tant qu'aucun bac à sable partenaire n'est disponible.

## 4. Questions bloquantes (5)

1. **Nature et PA** : validez-vous l'option « branchée sur une PA partenaire » ? Avez-vous déjà une PA en vue ou un contrat ? Sinon, je construis contre un bouchon conforme à XP Z12-013.
2. **Cible précise** : PME de 10 à 250 salariés, en services B2B (conseil, agences, ESN) ou en négoce avec catalogue ? Cela change les modèles de document, l'import et les volumes.
3. **Contraintes** : taille de l'équipe, budget et date de lancement visée. Ma proposition est une bêta privée en mars 2027 et une ouverture publique en mai 2027.
4. **Stack et hébergement** : avez-vous une préférence ? Par défaut, je propose TypeScript (API NestJS et front Next.js), PostgreSQL et une file de tâches, avec un hébergement UE chez Scaleway ou OVHcloud. Docker est-il disponible sur votre poste ?
5. **Paiement et banque** : un prestataire imposé (Stripe, GoCardless, Mollie) et un agrégateur bancaire (Powens, Bridge) ? L'exigence « aucune commission cachée » impose d'afficher les frais du prestataire au centime près.

## 5. Fin de phase 1

- **Livrable** : ce document.
- **Vérifié** : F1, F2 et F5 sur impots.gouv.fr (pages lues le 06/11/2026) ; F3 et F6 en partie, via des sources tierces.
- **Hypothèses** : F4, F7, F8, H1 et H2, plus le nom du produit.
- **Décisions attendues de vous** : les réponses aux 5 questions ci-dessus, dont avant tout la question 1.
