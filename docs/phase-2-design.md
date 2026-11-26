# Phase 2 : design

Décision reçue : **solution branchée sur une plateforme agréée (PA) partenaire**. Les questions 2 à 5 restent sans réponse ; les hypothèses retenues pour avancer sont listées ci-dessous. Chacune peut être remise en cause sans casser la structure.

| # | Hypothèse retenue | Impact si elle est fausse |
|---|---|---|
| Q2 | Cible : PME de 10 à 250 salariés en **services B2B** (agences, conseil, ESN, bureaux d'études). Catalogue de moins de 2 000 articles, 50 à 2 000 factures émises par mois, 2 à 15 utilisateurs. | Négoce : catalogue volumineux, gestion des stocks hors périmètre, colonnes « quantité / unité / remise » plus centrales. |
| Q3 | Bêta privée en mars 2027, ouverture publique en mai 2027. | Calendrier des incréments en phase 4. |
| Q4 | TypeScript et PostgreSQL, hébergement UE. **Constat : Docker n'est pas installé sur votre poste** (Node 24 et Python 3.13 le sont). | La phase 3 doit prévoir un lancement local sans Docker. |
| Q5 | Paiement par un prestataire derrière une interface interchangeable ; frais affichés au centime. | Aucun impact sur le design. |

Livrables de cette phase :
- ce document : parcours, architecture de l'information, système de design, fiches écran et critique ;
- [design/prototype.html](../design/prototype.html) : maquettes haute fidélité navigables, adaptées à l'ordinateur et au mobile, en thème clair et sombre ;
- [design/contrast-check.mjs](../design/contrast-check.mjs) : vérification des contrastes des couleurs (`node design/contrast-check.mjs`).

---

## 1. Utilisateurs

| Rôle | Qui | Ce qu'il veut | Fréquence |
|---|---|---|---|
| **Administrateur** | Dirigeant, DAF | Être en règle et encaisser vite ; gérer l'abonnement et les accès | Hebdomadaire |
| **Facturation** | Assistant administratif et financier, ADV | Émettre vite et sans erreur, relancer | Quotidienne |
| **Approbateur** | Responsable d'équipe | Valider ou refuser les factures fournisseurs de son périmètre | Hebdomadaire |
| **Comptable** | Expert-comptable externe, comptable interne | Lire et exporter (FEC, Excel) ; ne rien modifier | Mensuelle |
| **Lecture seule** | Associé, commercial | Consulter un client et le statut de ses factures | Ponctuelle |

Matrice des droits : cinq rôles prédéfinis, attribués **par entité**. Une même personne peut être administratrice de l'entité A et comptable de l'entité B.

| Action | Admin | Facturation | Approbateur | Comptable | Lecture |
|---|:-:|:-:|:-:|:-:|:-:|
| Créer ou modifier un brouillon (devis, facture, avoir) | ✔ | ✔ | — | — | — |
| Émettre une facture (numérotation et transmission) | ✔ | ✔ | — | — | — |
| Approuver ou refuser une facture reçue | ✔ | — | ✔ (son périmètre) | — | — |
| Marquer comme encaissée | ✔ | ✔ | — | ✔ | — |
| Exports FEC et Excel | ✔ | ✔ | — | ✔ | — |
| Utilisateurs, entités, abonnement, clés d'API | ✔ | — | — | — | — |
| Journal d'audit | ✔ | — | — | ✔ | — |

## 2. Parcours prioritaires

### P1 : Onboarding et migration en moins de 15 minutes

Budget de temps visé : environ 11 minutes, ce qui laisse 4 minutes de marge.

| Étape | Ce que fait l'utilisateur | Ce que fait le système | Temps |
|---|---|---|---|
| 1. Compte | Saisit son e-mail et choisit une clé d'accès (passkey) ou un mot de passe | Envoie un lien de vérification ; aucun captcha cognitif (WCAG 3.3.8) | 1 min |
| 2. Entreprise | Saisit son **SIREN** | Pré-remplit raison sociale, adresse, forme juridique et n° de TVA calculé, à partir de l'API publique Recherche d'entreprises (**à vérifier** : conditions d'usage). L'utilisateur confirme. | 1 min |
| 3. Réception | Lit une explication simple (« Vos fournisseurs vous envoient leurs factures électroniques par une plateforme agréée. Nous passons par [PA partenaire]. ») et choisit l'une de deux options | Option A : aucune PA n'est encore déclarée, nous inscrivons [PA partenaire] à l'annuaire. Option B : une autre PA est déjà déclarée, et nous expliquons comment la changer ou la garder. **Le mécanisme exact de l'annuaire est à vérifier dans les spécifications v3.2.** | 2 min |
| 4. Identité visuelle | Dépose son logo | Extrait automatiquement la couleur principale et affiche un aperçu d'une facture réelle | 1 min |
| 5. Migration | Dépose un ou plusieurs fichiers (CSV ou XLSX exportés de l'ancien outil) : clients, articles, factures | Détecte le type de chaque fichier et associe les colonnes automatiquement (modèles pour Henrri, Tiime, Sellsy, Axonaut, Excel générique ; **liste à confirmer** avec des fichiers réels). L'utilisateur corrige les associations incertaines, signalées en orange. Les lignes en erreur sont téléchargeables, l'import continue. | 4 min |
| 6. Numérotation | Confirme le prochain numéro, déduit du dernier numéro importé (« Votre dernière facture était F-2026-0412 ; la prochaine sera F-2026-0413 ») | Garantit une **séquence continue, sans trou**, par entité et par série | 0,5 min |
| 7. Équipe | Invite son expert-comptable et ses collègues, ou passe l'étape | Envoie les invitations avec un rôle prédéfini | 0,5 min |
| 8. Première facture | Crée une facture pré-remplie avec un vrai client importé, ou un exemple non émis | Ouvre l'éditeur ; propose un appel avec un conseiller (bouton « Être rappelé », créneaux) | 1 min |

Règles :
- On peut quitter à n'importe quelle étape et reprendre plus tard.
- La progression est enregistrée.
- Les étapes 4 et 7 peuvent être passées.
- L'étape 3 peut être reportée, avec un bandeau persistant tant qu'elle n'est pas faite.

### P2 : Créer et envoyer une facture

1. Cliquer sur **Nouvelle facture** (raccourci `N`, ou depuis une fiche client ou un devis accepté).
2. **Client** : recherche instantanée. La création en ligne ne demande que le nom et le SIREN, qui pré-remplit le reste. Si le SIREN est absent, le système demande s'il s'agit d'un particulier ou d'un client étranger, ce qui change le canal d'envoi (voir l'étape 6).
3. **Lignes** : saisie depuis le catalogue ou en texte libre. Pour chaque ligne : quantité, unité, prix HT, TVA et remise. Les totaux sont recalculés en direct, avec un arrondi par ligne puis au total, selon une règle documentée.
4. **Contrôle de conformité en direct** : un panneau latéral liste les mentions obligatoires et les données exigées par le format (date de livraison ou de prestation, catégorie d'opération « biens / services / mixte », option pour le paiement de la TVA d'après les débits, adresse de livraison si elle diffère, etc.). **La liste exacte est à vérifier dans XP Z12-012 v3.2.** Chaque manque est un lien qui place le curseur sur le champ concerné.
5. **Aperçu** : rendu exact du PDF tel que le client le recevra.
6. **Émettre** : un écran de confirmation montre l'entité émettrice (nom et couleur), le client, le montant TTC et le **canal** :
   - **Client assujetti en France** : facture électronique transmise par la PA. Le PDF reste une copie lisible.
   - **Particulier ou client étranger** : PDF Factur-X envoyé en pièce jointe par e-mail ; les données sont ensuite déclarées en e-reporting.
7. Après l'émission : numéro définitif attribué, document verrouillé et horodaté. Le statut suit le cycle de vie (Déposée, Reçue, Mise à disposition, Prise en charge, Approuvée, Encaissée), avec un historique visible.

Règles :
- **Une facture émise ne peut ni être modifiée ni supprimée.** Le seul chemin est **Corriger par un avoir**, qui pré-remplit un avoir lié.
- Un double clic sur « Émettre » ne crée jamais deux factures : la requête est idempotente.

### P3 : Suivre et relancer les impayés

1. L'écran **Encaissements** montre l'encours total, les retards par ancienneté (non échues, 1–15 j, 16–30 j, 31–60 j, plus de 60 j) et la liste triée par **retard × montant**.
2. Chaque facture affiche la prochaine relance prévue (« Relance 2 le 12/11 par e-mail »). L'utilisateur peut, en une action :
   - mettre la relance en pause ;
   - enregistrer une promesse de paiement, ce qui suspend les relances jusqu'à la date promise ;
   - marquer comme payée (totalement ou partiellement) ;
   - envoyer maintenant.
3. **Scénario de relance par défaut**, modifiable par entité ou par client : courtoisie à J-3, rappel à J+1, relance ferme à J+10, relance avec indemnité forfaitaire de recouvrement à J+20 (montant légal à afficher : **40 €, à vérifier**, art. D441-5 du code de commerce), puis tâche « appeler le client » à J+30.
4. Garde-fou : **aucune relance n'est envoyée** si un paiement correspondant est détecté sur le compte bancaire et attend un rapprochement. L'utilisateur est alors invité à confirmer le rapprochement.
5. Chaque relance contient le lien de paiement en ligne et le PDF en pièce jointe.

### P4 : Recevoir une facture fournisseur

1. La facture arrive par la PA. Elle apparaît dans **Achats › À traiter**, avec le statut **Mise à disposition** transmis automatiquement.
2. Le système propose un **approbateur** (règles par fournisseur ou par montant) et signale les doublons possibles (même fournisseur, même montant, même numéro sur 90 jours).
3. L'approbateur ouvre la facture : PDF lisible à gauche, données structurées à droite, écarts mis en évidence (par exemple « le total des lignes diffère du total TTC de 0,02 € »). Il choisit :
   - **Approuver** ;
   - **Refuser** : motif obligatoire choisi dans une liste normalisée, plus un commentaire. Un message explique : « Le fournisseur doit vous émettre une nouvelle facture ; il ne peut pas modifier celle-ci. »
   - **Mettre en litige** : un désaccord partiel, avec un message au fournisseur.
4. Chaque décision est transmise à la PA comme statut du cycle de vie. Une confirmation indique ce que verra le fournisseur.
5. Les factures approuvées sont exportées vers la comptabilité et marquées « Paiement transmis » une fois réglées.

### P5 : Tableau de bord de conformité

Une page, cinq voyants, chacun rédigé en langage clair avec une action :

1. **Réception active** : « Vous pouvez recevoir des factures électroniques. » (inscription à l'annuaire vérifiée)
2. **Factures émises** : sur 30 jours, nombre de factures transmises, rejetées par la PA et en attente. Les rejets donnent accès à un bouton « Corriger ».
3. **E-reporting** : prochaine échéance, données prêtes, données manquantes (ventes à des particuliers ou à l'étranger, encaissements de prestations de services).
4. **Statuts « Encaissée »** : liste des factures de prestations de services encaissées dont le statut reste à transmettre (**obligation à vérifier** selon le régime de TVA).
5. **Archivage** : nombre de documents archivés et intégrité vérifiée (horodatage et empreinte) à la dernière vérification.

La page comporte aussi l'**échéancier** : « Le 1er septembre 2027, vous devrez émettre toutes vos factures en électronique. Vous êtes déjà prêt. »

## 3. Architecture de l'information

```
[Sélecteur d'entité ▾]                          [Rechercher (Ctrl+K)]  [Aide : chat · 01 xx xx xx xx]  [Profil]
│
├── Tableau de bord        à faire aujourd'hui, encours, chiffre d'affaires du mois, voyant de conformité
├── Ventes
│   ├── Devis
│   ├── Factures           (acomptes et factures finales dans la même liste, avec un filtre par type)
│   └── Avoirs
├── Encaissements
│   ├── Impayés et relances
│   └── Paiements reçus    (rapprochement bancaire)
├── Achats
│   ├── À traiter
│   └── Toutes les factures reçues
├── Conformité             voyants, e-reporting, journal des échanges avec la PA, archivage
├── Clients
├── Catalogue
└── Réglages
    ├── Entreprise et entités
    ├── Utilisateurs et rôles
    ├── Modèles de documents   (logo, couleurs, mentions, colonnes, textes des e-mails)
    ├── Numérotation
    ├── Relances
    ├── Paiement en ligne      (frais du prestataire affichés)
    ├── Banque
    ├── Intégrations et API    (clés, webhooks, exports FEC et Excel)
    ├── Journal d'audit
    └── Abonnement             (offre, factures, préavis de renouvellement, « Résilier »)
```

Règles de navigation :
- **L'aide est toujours au même endroit**, en haut à droite, sur toutes les pages (WCAG 3.2.6). Le numéro de téléphone et les horaires sont affichés en clair.
- Le **sélecteur d'entité** affiche le nom et une pastille de couleur. La couleur de l'entité est rappelée sur chaque écran de confirmation d'émission.
- Sur mobile, la barre du bas propose Tableau de bord, Ventes, Encaissements, Achats et Plus. « Nouvelle facture » est un bouton flottant.

## 4. Système de design

### 4.1 Couleurs (tokens)

| Token | Clair | Sombre | Usage |
|---|---|---|---|
| `--bg` | #F7F7F5 | #121412 | Fond de page |
| `--surface` | #FFFFFF | #1B1E1B | Cartes, tableaux |
| `--surface-2` | #EFF0EC | #252925 | Zones secondaires, en-têtes de tableau |
| `--border` | #DCDDD8 | #353A35 | Séparateurs décoratifs |
| `--border-strong` | #7C8077 | #7A8079 | Contours des champs (contraste ≥ 3:1) |
| `--text` | #1B1D1A | #ECEDEA | Texte |
| `--text-muted` | #545850 | #A6ABA3 | Texte secondaire (contraste ≥ 4,5:1) |
| `--accent` | #2645C7 | #9AB0FF | Action principale, liens, contour de focus |
| `--on-accent` | #FFFFFF | #0D1433 | Texte sur l'accent |
| `--success` / `-bg` | #16653A / #E2F2E7 | #7FD9A3 / #163223 | Payée, transmise, conforme |
| `--warning` / `-bg` | #7F4500 / #FCEFD9 | #F2BE6B / #3A2A10 | En retard, à compléter |
| `--danger` / `-bg` | #AE2A20 / #FBE7E4 | #FF9C92 / #3D1B18 | Rejet, erreur, résiliation |
| `--info` / `-bg` | #1C4B85 / #E3EDF8 | #9CC3F5 / #16273D | En cours, information |

Vérification : `node design/contrast-check.mjs` contrôle 28 paires. **Toutes passent le niveau AA** : texte ≥ 4,5:1, contours et focus ≥ 3:1. Le statut n'est **jamais signalé par la seule couleur** : chaque badge porte une icône et un libellé.

### 4.2 Typographie

- Police système (`system-ui`, Segoe UI, Roboto) : aucun chargement, rendu instantané. Une police de marque pourra être ajoutée plus tard sans changer l'échelle.
- Montants et numéros : `font-variant-numeric: tabular-nums`, alignés à droite. Format français : `1 234,56 €`, avec une espace insécable fine.
- Échelle : 12 / 14 / **15 (corps)** / 17 / 20 / 24 / 32 px. Interligne 1,5 pour le corps et 1,2 pour les titres. Graisses 400, 500 et 650.
- Le texte peut être agrandi à 200 % sans perte d'information. Aucune taille n'est fixée en px pour le corps : on utilise des `rem`.

### 4.3 Espacements, formes, élévation

- Échelle de 4 px : 4, 8, 12, 16, 24, 32, 48, 64.
- Rayons : 6 px (champs, boutons), 10 px (cartes), 999 px (badges).
- Ombres : uniquement pour les éléments superposés (menus, fenêtres modales). Les cartes ont une bordure.
- **Cible tactile minimale de 24 × 24 px (WCAG 2.5.8)**, et 40 px pour les boutons principaux et sur mobile.
- Gouttière mobile de 16 px. Points de rupture à 640, 960 et 1280 px.

### 4.4 Composants et états

| Composant | Variantes | États spécifiés |
|---|---|---|
| Bouton | principal, secondaire, discret, danger | repos, survol, focus visible (contour de 2 px, décalé de 2 px), pressé, désactivé (avec la raison en infobulle), **chargement** (libellé conservé, indicateur, clic bloqué) |
| Champ texte, montant, date | standard, avec préfixe ou suffixe (€, %) | repos, focus, rempli, **erreur** (message sous le champ qui dit quoi faire, `aria-describedby`), désactivé, lecture seule |
| Liste déroulante et recherche | simple, avec création (« + Créer le client "Durand SAS" ») | fermée, ouverte, résultats, aucun résultat, chargement |
| Badge de statut | brouillon, émise, transmise, reçue, approuvée, payée, en retard, rejetée, refusée, en litige | icône + libellé + couleur |
| Tableau | dense, confortable ; **cartes sur mobile** | vide, chargement (lignes squelettes), erreur (avec réessai), sélection multiple, tri |
| Bandeau | info, attention, erreur, succès | fermable sauf s'il est bloquant ; peut contenir une action |
| Notification brève | succès, erreur | 6 s, mise en pause au survol et au focus, `role="status"`, bouton « Annuler » quand c'est possible |
| Fenêtre modale | confirmation, formulaire | piège du focus, Échap pour fermer, focus rendu à l'élément d'origine |
| Étapes | horizontales (ordinateur), compteur « Étape 3 sur 8 » (mobile) | faite, en cours, à venir, passée |
| Chronologie | statuts du cycle de vie | événement, acteur, horodatage, détail technique repliable |
| État vide | illustration discrète + phrase + action | — |

Le prototype implémente ces composants dans tous les états listés ; les états sont visibles sur la page « Composants ».

## 5. Fiches écran

| Écran | Objectif | Utilisateur | Action principale | Vide | Chargement | Erreur | Cas limites |
|---|---|---|---|---|---|---|---|
| **Onboarding** | Être prêt à facturer en moins de 15 min | Admin | Continuer | — | SIREN : « Recherche… » ; import : barre de progression par fichier | SIREN introuvable : « Vérifiez les 9 chiffres ; si l'entreprise vient d'être créée, saisissez les informations à la main » ; fichier illisible : « Enregistrez-le en CSV UTF-8 ou XLSX » | Entreprise radiée ; plusieurs établissements (SIRET) ; import de plus de 10 000 lignes (traitement en arrière-plan, notification à la fin) ; doublons de clients |
| **Tableau de bord** | Savoir quoi faire aujourd'hui | Tous | La première tâche « à faire » | « Aucune facture pour l'instant » et bouton Créer | Squelettes | Bloc en erreur isolé, le reste s'affiche | Plusieurs entités : vue consolidée en option ; rôle Comptable : pas d'actions d'émission |
| **Liste des factures** | Retrouver et agir | Facturation | Nouvelle facture | « Pas encore de facture » et bouton Importer | Squelettes | « Liste indisponible, réessayer » ; les filtres sont conservés | Plus de 10 000 factures : pagination côté serveur, export asynchrone ; filtres enregistrés |
| **Éditeur de facture** | Émettre une facture juste du premier coup | Facturation | Émettre | Lignes vides avec un exemple en texte indicatif | Enregistrement automatique (« Enregistré à 14:02 ») | Champ manquant : lien vers le champ ; PA indisponible : « Facture enregistrée et numérotée ; transmission automatique dès le retour de la plateforme. Rien à refaire. » | Client sans SIREN ; montant négatif (renvoi vers un avoir) ; acompte déjà versé (déduit automatiquement) ; TVA mixte ; autoliquidation (mention ajoutée) ; ligne à 0 € |
| **Détail de facture** | Savoir où en est la facture | Facturation, Admin | Selon le statut : Relancer, Encaisser ou Corriger par avoir | — | Chronologie en squelette | Rejet par la PA : motif traduit en clair + bouton Corriger | Paiement partiel ; plusieurs avoirs ; facture importée (historique, non transmise) |
| **Encaissements** | Encaisser plus vite | Facturation, Admin | Relancer ou Marquer payée | « Aucun impayé, bravo » | Squelettes | Échec d'envoi d'une relance : affiché sur la ligne + Réessayer | Client en procédure collective (relances bloquées) ; promesse de paiement ; litige en cours |
| **Achats › À traiter** | Traiter les factures reçues avant échéance | Approbateur, Admin | Approuver | « Aucune facture à traiter » | Squelettes | Facture illisible ou incomplète : « Demander au fournisseur une nouvelle facture » | Doublon probable ; fournisseur inconnu ; facture adressée à une autre entité du groupe (proposer « Transférer ») |
| **Conformité** | Être sûr d'être en règle | Admin, Comptable | Corriger le premier point orange ou rouge | — | Voyants en squelette | Annuaire injoignable : « Dernière vérification il y a 2 h ; nouvelle tentative automatique » | Changement de PA ; entité sans activité |
| **Modèles de documents** | Des factures à mon image | Admin | Enregistrer le modèle | Modèle par défaut | Aperçu en cours | Logo trop lourd : « 2 Mo maximum ; PNG ou SVG » | Mentions personnalisées trop longues ; colonnes masquées que le format exige (refusé, avec explication) |
| **Abonnement** | Comprendre et maîtriser ce que je paie | Admin | Changer d'offre ou Résilier | — | — | Paiement refusé : « Mettez à jour votre carte avant le JJ/MM ; votre accès reste actif jusque-là » | Résiliation : confirmation en un clic, date d'effet, **export complet proposé**, accès en lecture et archives conservés pendant la durée légale |

## 6. Rédaction : aucun jargon sans explication

Chaque terme réglementaire affiché est souligné en pointillé et ouvre une définition d'une phrase :

| Terme | Définition affichée |
|---|---|
| Plateforme agréée (PA) | Opérateur immatriculé par l'administration fiscale qui transmet vos factures électroniques et vos données à l'État. Nous travaillons avec [PA partenaire]. |
| E-reporting | Déclaration automatique à l'administration des ventes qui ne passent pas par une facture électronique (particuliers, étranger) et de certains encaissements. Nous la préparons pour vous. |
| Statut du cycle de vie | Étape de traitement d'une facture (reçue, approuvée, payée…), partagée entre vous et votre client. |
| Factur-X | PDF lisible qui contient aussi les données de la facture, lisibles par un logiciel. |
| Autoliquidation | C'est votre client qui déclare la TVA à votre place. La mention est ajoutée automatiquement. |

Principes des messages d'erreur : dire ce qui s'est passé, puis **quoi faire**, puis si quelque chose a été perdu (le plus souvent : rien). On n'affiche jamais de code technique seul ; il reste disponible dans un détail repliable pour le support.

## 7. Accessibilité (WCAG 2.2 AA) : points traités dès la conception

- 1.4.3 et 1.4.11 : contrastes vérifiés par script.
- 1.4.1 : statut jamais signalé par la seule couleur.
- 1.4.10 : aucun défilement horizontal à 320 px ; les tableaux deviennent des cartes.
- 2.1.1 : tout est utilisable au clavier ; raccourcis désactivables (2.1.4).
- 2.4.7 et **2.4.11** : focus visible et **jamais masqué** par la barre collante ; `scroll-padding` prévu.
- **2.5.7** : aucune action qui exige un glisser-déposer. L'import accepte aussi un bouton « Choisir un fichier », et l'ordre des colonnes se règle avec des boutons ↑↓.
- **2.5.8** : cibles d'au moins 24 px.
- **3.2.6** : aide au même endroit sur toutes les pages.
- **3.3.7** : aucune ressaisie ; les données du SIREN et de l'import sont réutilisées.
- **3.3.8** : authentification sans test cognitif ; clés d'accès et gestionnaires de mots de passe autorisés (le collage n'est pas bloqué).
- 3.1.1 : `lang="fr"`.
- 4.1.3 : messages de statut annoncés par `role="status"` ou `aria-live`.

Non vérifié à ce stade : aucun test avec un lecteur d'écran (NVDA, VoiceOver) ni avec des utilisateurs. Ces tests sont prévus en phase 5.

## 8. Autocritique : où un utilisateur pressé se tromperait-il ?

| # | Erreur probable | Garde-fou dans le design | Ce qui reste fragile |
|---|---|---|---|
| 1 | Émettre depuis la **mauvaise entité** | Pastille de couleur et nom de l'entité dans l'en-tête et sur la confirmation d'émission | Deux entités au nom proche : ajouter le SIREN abrégé dans le sélecteur |
| 2 | Vouloir **supprimer ou modifier** une facture émise | Bouton absent ; « Corriger par un avoir » à la place, avec une phrase d'explication | Frustration probable : à mesurer pendant la bêta |
| 3 | **Relancer un client qui a déjà payé** | Blocage si un paiement non rapproché correspond ; rapprochement bancaire mis en avant | Sans connexion bancaire, le garde-fou ne fonctionne pas : l'expliquer dans les réglages des relances |
| 4 | **Double comptage d'un acompte** dans la facture finale | Les acomptes liés sont déduits automatiquement et affichés sous forme de lignes | Acompte payé mais non lié : proposer la liaison à la création de la facture finale |
| 5 | **Refuser au lieu de mettre en litige** une facture fournisseur à un détail près | Fenêtre qui explique la différence et ses conséquences pour le fournisseur ; motif obligatoire | Le texte doit être testé avec de vrais approbateurs |
| 6 | Choisir le **mauvais client homonyme** | La recherche affiche le SIREN et la ville ; alerte si le SIREN n'est pas trouvé à l'annuaire | — |
| 7 | **Rater des lignes en erreur** lors de l'import | Résumé chiffré et fichier des erreurs ; la tâche reste au tableau de bord tant qu'elle n'est pas traitée | — |
| 8 | Sur mobile, **émettre par erreur** d'un toucher | Émission toujours précédée d'une confirmation récapitulative ; aucun geste de balayage destructeur | — |
| 9 | **Résilier sans récupérer ses données** | Export proposé dans le parcours de résiliation et accès en lecture maintenu | Durée d'accès post-résiliation à fixer juridiquement |

**Écarts avec le cahier des charges** :
- Les maquettes sont en HTML, pas dans Figma. Elles sont navigables et serviront de référence au développement ; Figma reste possible si vous le souhaitez.
- Les écrans haute fidélité couvrent les cinq parcours prioritaires, la page Composants, la page Abonnement et la résiliation. Les écrans Devis, Avoirs, Catalogue, Clients et la plupart des Réglages ne sont décrits que dans les fiches. Ils réutilisent les mêmes composants.
- Aucun test utilisateur n'a été fait. Le chronométrage de 15 minutes de l'onboarding est **une estimation**, à mesurer en bêta.
- Les mentions obligatoires, les statuts du cycle de vie et le mécanisme de l'annuaire doivent être revérifiés dans les spécifications v3.2. Le design prévoit leur emplacement, pas leur liste définitive.
