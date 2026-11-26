# Passerelio

Passerelle de migration vers la facturation électronique : une facture PDF existante devient un Factur-X transmis à une plateforme agréée.

**État : version d'essai locale avec saisie manuelle. Pas de reconnaissance des champs du PDF (seuls le numéro et les totaux sont recherchés), pas de plateforme réelle. Le Factur-X d'exemple est accepté par le validateur Mustang 2.26.0 ; aucune plateforme agréée ne l'a encore testé.**

## Lancer

Node 24 ou plus récent.

```bash
npm install
npm test          # tests unitaires
npm run build     # vérification des types
```

Validation Factur-X (Java requis). Télécharge puis exécute le programme tiers [Mustang](https://github.com/ZUGFeRD/mustangproject) :

```bash
npm run mustang
npm run test:conformite
```

## Essayer l'application

Sous Windows, double-cliquez sur `Lancer Passerelio.cmd` (après un premier `npm install`). Le navigateur s'ouvre sur http://127.0.0.1:3210. Autre méthode : `npm run lancer`.

```bash
npm run build
npm run start -w @passerelio/web   # ou : npm run dev
```

Puis ouvrez http://127.0.0.1:3000. La plateforme est simulée et rien n'est enregistré. Il n'y a **ni comptes ni protection d'accès** : à utiliser sur votre poste uniquement.

Parcours automatisé (application lancée, Python avec Playwright) : `python essais/ecran/parcours.py`.

## Contenu

| Dossier | Rôle |
|---|---|
| `packages/core` | modèle de facture et calculs |
| `packages/rules-fr` | contrôles français, avec leur source |
| `packages/facturx` | XML et intégration au PDF |
| `packages/pa` | interface de plateforme agréée et simulation |
| `apps/web` | écran de dépôt, de contrôle et d'envoi |
| `docs`, `tasks` | conception et plan |

## Points à vérifier

- Les normes AFNOR XP Z12-012 et XP Z12-013 (payantes) n'ont pas été consultées : mentions supplémentaires, valeurs réelles des adresses électroniques (annuaire) et API de la plateforme.
- Le modèle ne gère pas les remises globales, les frais, les acomptes ni les factures déjà payées.

Le profil couleur `packages/facturx/assets/sRGB.icc` vient de [Compact-ICC-Profiles](https://github.com/saucecontrol/Compact-ICC-Profiles) (CC0).

Aucune facture réelle ne doit être ajoutée au dépôt.
