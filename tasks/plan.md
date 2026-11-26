# Plan de réalisation : Passerelio, passerelle de migration (V1)

Source : `docs/superpowers/specs/2026-11-26-passerelle-migration-design.md`
Date : 26 novembre 2026. **Statut : à relire avant de coder.**
Tâches détaillées : `tasks/todo.md`.

## Vue d'ensemble

Une application web : dépôt d'une facture PDF, lecture, contrôle, validation, conversion en Factur-X, transmission à une plateforme agréée (PA), suivi du statut.

La passerelle est traitée comme la première étape de Facturo.

## Décisions d'architecture

- **TypeScript, un seul dépôt, espaces de travail npm.** `packages/` contient la logique sans interface, `apps/web` l'application.
- **Next.js** pour l'interface et l'API. La phase 2 proposait aussi NestJS ; un second serveur n'est pas utile pour la V1.
- **PGlite** (PostgreSQL embarqué dans Node) en local et dans les tests, puisque ni Docker ni PostgreSQL ne sont installés. PostgreSQL en production, mêmes requêtes SQL.
- **Adaptateur PA** avec une PA simulée d'abord. Le reste du code ignore quelle PA est utilisée.
- **Règles françaises isolées** dans `packages/rules-fr`.
- **Montants en centimes entiers**, jamais en nombres à virgule flottante.

## Ordre de construction

1. **Prouver le cœur** (tâches 1 à 5) : de données saisies à un Factur-X validé. C'est le plus risqué techniquement.
2. **Lire les PDF** (tâches 6 et 7).
3. **Parcours web** (tâches 8 à 12).
4. **Rendre utilisable par de vraies entreprises** (tâches 13 à 15).

## Risques

| Risque | Impact | Réponse |
|---|---|---|
| Aucune PA n'accepte une connexion à un tarif viable | Élevé | Démarche à lancer tout de suite (action A) ; PA simulée en attendant |
| Lecture des PDF peu fiable | Élevé | Mesurer tôt sur de vraies factures (tâche 6) ; saisie manuelle toujours possible |
| Factur-X refusé par les validateurs (PDF/A-3) | Élevé | Traité dès la tâche 4 |
| Règles réglementaires mal comprises | Élevé | Lire les spécifications officielles avant la tâche 3 |
| Peu d'intérêt des entreprises | Élevé | Entretiens (action C) avant la phase 3 |

## Actions du porteur du projet (en parallèle, non codables)

- **A.** Contacter au moins deux PA : accès au bac à sable, droit de revendre, tarif.
- **B.** Fournir 10 à 20 factures PDF réelles **anonymisées**, de plusieurs outils. Elles ne doivent pas être envoyées sur GitHub.
- **C.** Montrer le parcours à 3 à 5 entreprises.
- **D.** Vérifier la marque « Passerelio » (INPI, TMview).

## Questions ouvertes

- La passerelle est-elle bien la première étape de Facturo ?
- Quelle PA partenaire ?
- La bêta de mars 2027 reste-t-elle l'objectif, et combien d'heures par semaine sont disponibles ?
