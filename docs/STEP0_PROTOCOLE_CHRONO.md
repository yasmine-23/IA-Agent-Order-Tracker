# Étape 0 : cadrage et protocole de chronométrage

Propriétaire : R5, avec l'équipe Marketing.

## Tâche en une phrase

Un agent IA qui répond sur WhatsApp aux questions SAV des clients de Bullman Equipment à partir de leur commande Odoo, vérifie chaque fait par code avant l'envoi, et laisse un humain décider de tout ce qui est sensible.

## Périmètre

| L'agent traite seul (après vérification) | L'agent trie puis transfère | Jamais l'agent |
|---|---|---|
| Où est ma commande, statut, transporteur, suivi, retard, contenu | maintenance (questions fixes, aucun diagnostic) ; client mécontent (brouillon) | remboursement, retour, litige, article endommagé ou manquant, devis, commande annulée, injection, doute |

## Protocole « avant / après » (20 demandes simulées)

**Jeu de demandes** : 20 messages réalistes écrits par le Marketing à partir des 10 commandes fictives. Il en faut 12 de suivi (dont 2 sans e-mail et 2 avec un mauvais e-mail), 3 sensibles, 2 de maintenance, 2 de clients mécontents et 1 injection. Ils sont tirés au hasard et lus dans le même ordre pour les deux mesures.

**Mesure « avant »** (le gérant seul, sans agent), pour chaque demande :
1. démarrer le chronomètre quand le message s'affiche ;
2. le « gérant », joué par un membre qui ne connaît pas les données, cherche la commande dans Odoo (Ventes, puis Livraisons) ;
3. il rédige la réponse ;
4. arrêter le chronomètre à l'envoi, et noter le temps (en secondes) et les **erreurs** (date fausse, mauvaise commande).

**Mesure « après »** (avec l'agent), pour chaque demande :
- **temps humain** : temps passé par le gérant sur Telegram (lecture du cas, décision ou rédaction). Il vaut 0 si l'agent a répondu seul ;
- **délai client** : temps entre le message et la réponse reçue (horodatages du canal, ou `duration_ms` dans `agent.exec_log`) ;
- **erreurs** : faits faux envoyés au client. Le résultat attendu est 0, puisque le vérificateur bloque les faits non traçables.

**Résultats à reporter** dans `docs/devpost/TIME_SAVED_REPORT.md` :

| Indicateur | Avant | Après |
|---|---|---|
| Temps humain moyen par demande de suivi (min) | | |
| Temps humain moyen, toutes demandes (min) | | |
| Part des demandes traitées sans humain | 0 % | |
| Délai de réponse au client (médiane) | | |
| Faits faux envoyés | | |

Règles :
- la même personne joue le gérant pour les deux mesures ;
- l'ordre des demandes est tiré au hasard ;
- les temps sont notés dans un tableur partagé, sans donnée personnelle.
