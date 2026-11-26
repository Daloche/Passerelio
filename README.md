# Passerelio

Passerelle de migration vers la facturation électronique : une facture PDF existante devient un Factur-X transmis à une plateforme agréée.

**État : phase 1, bibliothèques uniquement. Pas d'application, pas de lecture de PDF, pas de plateforme réelle. La conformité du Factur-X n'est pas encore vérifiée par un validateur externe.**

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

## Contenu

| Dossier | Rôle |
|---|---|
| `packages/core` | modèle de facture et calculs |
| `packages/rules-fr` | contrôles français, avec leur source |
| `packages/facturx` | XML et intégration au PDF |
| `packages/pa` | interface de plateforme agréée et simulation |
| `docs`, `tasks` | conception et plan |

## Points à vérifier

- Les normes AFNOR XP Z12-012 et XP Z12-013 (payantes) n'ont pas été consultées : mentions supplémentaires, adresses électroniques (BT-34, BT-49) et API de la plateforme.
- Le modèle ne gère pas les remises globales, les frais, les acomptes ni les factures déjà payées.

Le profil couleur `packages/facturx/assets/sRGB.icc` vient de [Compact-ICC-Profiles](https://github.com/saucecontrol/Compact-ICC-Profiles) (CC0).

Aucune facture réelle ne doit être ajoutée au dépôt.
