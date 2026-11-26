# Rapport d'expérience : client test « Atelier Lumen »

Date : 26 novembre 2026. Version testée : commit `4301e8b`.

> **Ce que vaut ce rapport.** Le client est fictif et joué par l'assistant qui a aussi écrit le code. Aucune personne réelle n'a testé le produit. Les résultats techniques sont mesurés ; les réactions du client sont des suppositions à vérifier avec de vraies entreprises.

## Second passage, après corrections (26/11/2026)

Les 13 situations donnent le résultat attendu. Les 6 fichiers transmis par le client test sont acceptés par Mustang 2.26.0. 59 tests unitaires et 4 tests de conformité (facture, avoir, autoliquidation, franchise) passent. **Le reste du rapport décrit le premier passage.**

| Problème | Correction | Ce qui reste |
|---|---|---|
| 1. PDF et données contradictoires | Refus si le numéro, le total HT ou le total TTC sont introuvables dans le PDF | Simple recherche : un montant présent ailleurs sur la page passe, un numéro contenu dans un plus long aussi. Client, date, TVA et lignes ne sont pas comparés. Un total écrit sans centimes est refusé à tort |
| 2. Franchise de TVA | Code Z et identifiant fiscal (G1.47), mention ajoutée au XML | Le SIREN utilisé comme identifiant fiscal est un choix à vérifier. La mention sur le PDF n'est pas contrôlée |
| 3. Scan accepté | Refus d'un PDF sans texte | Un scan avec reconnaissance de texte (OCR) passe |
| 4. Particulier ou SIREN oublié | Deux messages distincts | L'écran devra poser la question |
| 5. Adresse électronique | Explication ajoutée | Pas de recherche dans l'annuaire |
| 6. Écart d'un centime | La cause est nommée | Toujours bloquant (BR-CO-17) |
| 7. Numéro refusé | Caractères fautifs indiqués | Facture déjà envoyée : décision comptable |
| 8. Polices | Marche à suivre pour Word et LibreOffice | Libellés des menus non vérifiés |

Les PDF d'essai portent désormais leurs totaux, comme une vraie facture.

## Le client

Camille, qui dirige « Atelier Lumen » (conseil et vente d'éclairage, quelques factures par semaine), doit émettre en électronique avant le 01/09/2027. Attente : « je dépose ma facture, on me dit ce qui manque, c'est envoyé. »

## Verdict

**Camille ne peut pas encore utiliser Passerelio.** Il n'y a ni écran ni lecture de PDF : les données de chaque facture doivent être écrites dans du code, avec des montants en dix-millièmes d'euro. Le moteur placé derrière traite correctement les cas courants, mais **trois cas sur treize laissent passer une facture qui aurait dû être arrêtée**.

## Résultats

| # | Situation | Attendu | Obtenu | Jugement |
|---|---|---|---|---|
| 01 | Facture de conseil | transmise | transmise, valide | ✅ |
| 02 | Plusieurs taux, remise | transmise | transmise, valide | ✅ |
| 03 | Avoir | transmise | transmise, valide | ✅ |
| 04 | Autoliquidation | transmise | transmise, valide | ✅ |
| 05 | Franchise de TVA, sans n° de TVA | transmise | transmise, **rejetée par Mustang (BR-E-02)** | ❌ bloquant |
| 06 | Autre adresse de livraison | transmise | transmise, valide | ✅ |
| 07 | Oublis (SIREN, adresse électronique, échéance) | refusée | refusée | ⚠️ message trompeur |
| 08 | Particulier | refusée | refusée | ⚠️ message superflu |
| 09 | TVA arrondie ligne par ligne | refusée | refusée | ⚠️ impasse |
| 10 | Numéro avec « # » et accent | refusée | refusée | ⚠️ impasse |
| 11 | Polices non incorporées | refusée | refusée | ⚠️ solution difficile |
| 12 | Facture scannée | refusée | **transmise** | ❌ hors périmètre accepté |
| 13 | PDF à 1 000 €, données à 100 € | refusée | **transmise** | ❌ bloquant |

« Transmise » signifie déposée sur la plateforme **simulée**.

## Problèmes, par priorité

### Bloquants

1. **Le PDF et les données peuvent se contredire (13).** Le client verrait 1 000 €, le logiciel de son destinataire lirait 100 € HT. Le validateur ne le détecte pas.
   *À faire :* lire le PDF (tâches 6 et 7), comparer les montants, afficher PDF et données côte à côte avec confirmation (tâche 9).
2. **Les entreprises en franchise de TVA sont rejetées (05).** Nos contrôles disent oui, le format dit non. Cela peut toucher beaucoup de micro-entreprises, qui font partie de la cible.
   *À faire :* ajouter l'identifiant fiscal exigé par BR-E-02, vérifier la bonne façon de le renseigner en France, ajouter le contrôle.
3. **Un scan est accepté (12),** alors que la conception l'exclut.
   *À faire :* refuser un PDF sans texte, avec une explication (tâche 6).

### Gênants

4. **« SIREN du client absent » évoque d'abord un particulier (07, 08).** Une entreprise qui a oublié le SIREN est classée `PARTICULIER`. *À faire :* demander « votre client est-il une entreprise ? » avant de juger.
5. **« Adresse de facturation électronique » est un terme inconnu (07).** Le message ne dit pas où la trouver. *À faire :* explication en une phrase et recherche dans l'annuaire.
6. **Un centime d'écart bloque tout (09).** La facture est déjà chez le client et le message ne dit ni quelle ligne ni quoi faire. *À faire :* vérifier la tolérance et les arrondis admis par les règles, puis proposer une solution.
7. **Numéro refusé (10) :** la facture existe déjà sous ce numéro. *À faire :* dire quel caractère pose problème et comment régler l'ancien outil.
8. **« Réexportez au format PDF/A » (11) :** beaucoup de personnes ne sauront pas le faire. *À faire :* guide par outil, et mesurer la fréquence sur de vraies factures.

## Ce qui fonctionne

- Cinq situations courantes produisent un fichier accepté par Mustang 2.26.0 (01 à 04 et 06).
- Les refus sont en français et plusieurs problèmes sont signalés d'un coup.
- Rien n'est envoyé quand un contrôle est en erreur.

## Non testé

- Écrans, temps passé, compréhension réelle : rien à tester pour l'instant.
- Vrais PDF (Word, Excel, logiciels du marché) : les PDF d'essai sont minimaux, sans totaux ni mentions légales.
- Fidélité visuelle de tous les PDF convertis : un seul a été ouvert (13).
- Double envoi et panne : couverts par les tests unitaires, non rejoués ici.
- Acomptes, remises globales, frais, factures déjà payées : non pris en charge par le modèle.
- Aucune plateforme agréée réelle.

## Ordre conseillé

1. Corriger la franchise de TVA (problème 2), peu coûteux.
2. Refuser les scans et lire les PDF (tâches 6 et 7).
3. Construire l'écran de contrôle (tâche 9) avec les messages revus (4 à 8).
4. Refaire ce test avec 3 à 5 vraies entreprises.

## Rejouer le test

```bash
node essais/client-test/lancer.mjs
```

Demande Python avec Playwright, Java et `npm run mustang`. Les fichiers produits sont dans `essais/client-test/sortie/` (exclu de Git).
