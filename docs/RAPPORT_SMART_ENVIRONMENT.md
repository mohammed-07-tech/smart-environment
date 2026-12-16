# Smart Environment

## Surveillance et régulation environnementale de trois salles

Rapport technique de fin de module

Cloud Computing et Internet des Objets  
S5 — Informatique Appliquée  
Année universitaire 2026–2027

Établissement — [Nom de l’établissement]  
Enseignant·e — [Nom de l’enseignant·e]  
Groupe — [Identifiant du groupe]  
Étudiant·es — [Nom et prénom 1], [Nom et prénom 2]

Sujet 1 · Version évaluée : batch6-rc1  
Date limite indiquée dans le sujet : 20 décembre 2026

---

# 1. Contexte et besoin

La qualité des conditions ambiantes varie avec l’utilisation d’une salle. Une salle de cours occupée tend à accumuler du CO₂, les équipements d’un laboratoire dissipent de la chaleur et un petit bureau évolue plus lentement. Pour agir à temps, l’exploitant doit pouvoir lire les valeurs courantes, comprendre la cause d’une alerte et constater l’effet réel de sa commande. Smart Environment répond à ce besoin à l’échelle d’un poste local.

Le sujet 1 du projet de fin de module demande une chaîne IoT complète par couches, avec capteurs et actionneurs simulés, traitement en périphérie, plateforme locale, données persistantes et application de supervision [1]. Le projet retient la température, l’humidité relative et le CO₂ simulé. Une ventilation virtuelle par salle permet de démontrer la régulation et le retour d’état indépendamment de tout équipement physique.

L’utilisateur principal est un opérateur authentifié. Il surveille les trois salles, consulte les données historisées et peut intervenir sur les seuils ou sur la ventilation. La plateforme montre également si l’objet reste joignable et si une commande a réellement été confirmée.

## Profils simulés

| Salle | Identifiant | Caractéristique dominante |
|---|---|---|
| Classroom A | classroom_a | Occupation élevée et CO₂ de référence plus important |
| Computer Laboratory B | lab_b | Équipements et température de référence plus élevée |
| Office C | office_c | Faible occupation et dérive réduite |

## Résumé des résultats

La campagne RC1 valide 13 exigences fonctionnelles sur 13 et 7 exigences non fonctionnelles sur 8. Le déploiement a été vérifié sur Windows Docker Desktop avec des conteneurs Linux x86-64. Un hôte Linux natif distinct reste à vérifier. Les essais visuels couvrent Chrome uniquement. Le dépôt de remise contient la source, la configuration, un guide d’installation, un scénario de démonstration et les preuves associées.

---

# 2. Exigences et choix techniques

Chaque salle publie trois mesures avec un identifiant stable et un horodatage. L’interface doit rendre lisibles la valeur, son unité, sa fraîcheur et la gravité de la situation. Le système conserve mesures, changements d’alerte et résultats des commandes afin que l’opérateur puisse reconstituer le déroulement après un redémarrage.

Une situation anormale déclenche une alerte. La température ou le CO₂ peuvent déclencher la ventilation. L’humidité est un indicateur d’alerte. La décision de ventiler, l’envoi d’une commande et la confirmation par l’actionneur sont des étapes distinctes. L’exploitant peut forcer ON ou OFF dans une salle puis rendre la main au mode AUTO. Les trois extensions du sujet sont réalisées : comparaison par période, modification des seuils et commande manuelle.

| Choix | Justification dans le projet |
|---|---|
| Python et Paho MQTT | Modèle de simulation lisible et clients MQTT communs aux services concernés. |
| MQTT et Mosquitto | Le modèle publication–abonnement découple producteurs et consommateurs. Le même courtier transporte mesures, ordres et retours avec des ACL distinctes. |
| FastAPI | Sépare les transactions métier et la supervision HTTP du traitement edge. Les schémas de requête contrôlent les paramètres et les seuils. |
| PostgreSQL | Index par salle et date, transactions, contraintes d’unicité et agrégations pertinentes pour l’historique. |
| Nginx et Chart.js | Interface statique et graphique local, avec des appels API de même origine. |
| Docker Compose | Reproduction des six services sur un seul poste, dépendances de démarrage et volumes identifiés. |

MQTT QoS 1 favorise la livraison pendant une session connectée. Une rediffusion reste possible, d’où la déduplication explicite. L’API HTTP est réservée à l’application et aux opérations de l’exploitant. Le navigateur ne connaît aucun mot de passe de service.

---

# 3. Architecture et déploiement

La solution suit les couches du sujet [1]. Le simulateur produit les messages du côté objet. Mosquitto les transporte vers la passerelle, qui normalise la télémétrie puis publie du côté plateforme. FastAPI traite les événements et conserve leurs effets dans PostgreSQL. Nginx sert l’interface et transmet les appels de même origine vers FastAPI.

@diagram architecture

Figure 1. Déploiement local et séparation des réseaux. Les deux liaisons MQTT du gateway passent par le même courtier.

Le backend rejoint le réseau interne pour MQTT et SQL et le réseau web pour traiter les requêtes de Nginx. Seul le port du tableau de bord est publié, sur la boucle locale. L’accès à Mosquitto et à PostgreSQL reste interne au projet Compose. Le choix de réseaux séparés préserve cette isolation même quand l’interface doit être accessible sur l’hôte.

Deux volumes nommés persistent après l’arrêt. postgres_data contient mesures, alertes, commandes, réglages et sessions. simulator_state conserve les états des ventilateurs virtuels et les informations requises pour reconnaître les commandes déjà appliquées. Le broker, PostgreSQL, FastAPI et Nginx disposent de contrôles de santé, et les deux clients edge signalent leur disponibilité après acquittement des abonnements MQTT.

---

# 4. Messages et traitement edge

Le préfixe smartenv sépare les topics du projet. Les topics device portent les échanges entre simulateur et passerelle. Les topics platform portent les échanges entre passerelle et backend. Le topic smartenv/{côté}/{salle}/{type} combine une salle connue avec telemetry, command ou state. Les abonnements de salle utilisent le caractère générique MQTT +.

@diagram flow

Figure 2. Flux de télémétrie, de régulation et de retour. Chaque transfert MQTT passe par Mosquitto avec QoS 1 et sans rétention.

Chaque message JSON version 1 contient schema_version, message_id (UUID), room_id, device_id, timestamp (UTC) et values. Une mesure contient temperature_c, humidity_pct et co2_ppm. Une commande ajoute expires_at et une cible de ventilation ON ou OFF. Un état contient la ventilation déclarée, un résultat applied, rejected ou reported et, selon le cas, command_id. Un rejet contient aussi son motif.

La passerelle vérifie le format, les plages, l’identité et la cohérence du topic. Elle arrondit température et humidité au dixième, et préserve le CO₂ entier, l’UUID et la date d’origine. Une mesure répétée est filtrée jusqu’à 60 secondes après acquittement, dans une table bornée à 1 000 identifiants. Le stockage déduplique également par UUID. Les valeurs réellement élevées sont transmises. Les erreurs de format ou d’identité sont isolées et journalisées.

Une commande est un ordre absolu, donc une répétition ne doit pas inverser l’état. Les commandes dépassées ou expirées sont refusées. La tolérance d’horloge à l’émission est de deux secondes, sans prolongation de la date d’expiration. La reconnexion rétablit les abonnements, avec des sessions propres et sans garantie de relecture des messages manqués.

---

# 5. Données, alertes et régulation

La mesure, le retour réel, l’ordre et la transition d’alerte ont des historiques séparés. Les identifiants assurent la corrélation et l’idempotence. Des index sur la salle et l’horodatage accélèrent les recherches, et une mesure tardive reste dans l’historique sans remplacer une valeur plus récente.

| Tables principales | Information conservée |
|---|---|
| rooms, thresholds, control_settings | Salles, limites et modes AUTO ou MANUAL |
| measurements | UUID, identité, dates d’origine et de réception, trois valeurs |
| alerts, alert_transitions | Alerte ouverte unique par salle et changements de gravité |
| commands, actuator_states | Cible, dates, résultat et état réel annoncé par l’actionneur |
| users, sessions | Hachage de mot de passe, empreintes des sessions, CSRF et expiration |

| Indicateur | Attention | Critique | Récupération ventilation |
|---|---|---|---|
| Température | ≥ 26 °C | ≥ 30 °C | strictement < 25 °C |
| CO₂ simulé | ≥ 1 000 ppm | ≥ 1 500 ppm | strictement < 900 ppm |
| Humidité relative | < 35 % ou > 65 % | < 25 % ou > 75 % | aucune commande par ce critère |

Le backend applique le niveau le plus élevé des trois indicateurs et conserve une seule alerte active par salle. Elle change de niveau lors d’une aggravation ou d’une amélioration et se résout au retour à Normal. En AUTO, la température ou le CO₂ peuvent déclencher ON. OFF exige que les deux conditions de récupération soient réunies. Ainsi à 950 ppm et 23 °C la salle est Normal, mais le ventilateur reste ON après un épisode de CO₂ élevé.

Une salle devient périmée après trois périodes sans mesure fraîche, soit environ 15 secondes au réglage par défaut. Les dernières valeurs restent visibles et aucune nouvelle décision AUTO n’en découle. Le mode manuel est enregistré jusqu’au retour à AUTO. Une demande sans réponse devient non confirmée, tandis que l’interface conserve le dernier état réel.

---

# 6. Application et sécurité

Le tableau de bord, l’API REST et le proxy Nginx partagent la même origine locale. L’opérateur se connecte avant de lire les données ou de modifier un réglage. Toute mutation exige le cookie de session et un jeton CSRF valide. La déconnexion invalide la session côté serveur.

| Interface REST | Fonction |
|---|---|
| POST /api/login et /api/logout | Ouvrir et invalider une session |
| GET /api/session et /api/rooms | Lire la session, les mesures courantes, la fraîcheur et les états |
| GET /api/history/{kind} | Lire mesures, alertes, transitions, états et commandes |
| GET /api/statistics | Compter les mesures et calculer min, moyenne et max sur la fenêtre |
| PUT /api/rooms/{room}/thresholds | Valider et remplacer les seuils d’une salle |
| PUT /api/rooms/{room}/ventilation | Choisir ON, OFF ou AUTO |

Le compte opérateur est initialisé avec un hachage scrypt salé. Les sessions opaques expirent après huit heures et leurs identifiants sont stockés sous forme d’empreinte. Le cookie est HttpOnly et SameSite Strict. Le profil de démonstration utilise HTTP en boucle locale. Un déploiement avec accès distant demanderait une terminaison TLS et un cookie Secure.

Mosquitto impose trois comptes et des ACL limitées par rôle, famille de topics et direction. PostgreSQL exige une authentification SCRAM sur TCP. Le fichier .env local contient les secrets. Le modèle .env.example contient les noms des variables et des valeurs vides. Les journaux évitent les secrets et l’interface ne contient aucun identifiant MQTT. Les tests ont vérifié les refus de connexions MQTT anonymes, de mauvais identifiants et d’accès à un topic hors du rôle.

---

# 7. Interface et extensions

L’interface regroupe les salles, l’historique des mesures, les alertes, les comparaisons et les seuils. Elle actualise les cartes courantes et distingue explicitement les états Live et Offline, le niveau de gravité, l’état commandé et l’état réellement signalé. Une absence de confirmation apparaît comme un délai dépassé et l’état réel reste visible.

![Figure 3. Comparaison de température sur une même période et seuils éditables d’une salle. Capture du candidat RC1.](evidence/batch6-comparison.png)

La comparaison affiche le minimum, la moyenne et le maximum par salle sur une même fenêtre. Le backend SQL calcule les statistiques, expose un nombre de mesures et représente une fenêtre vide sans inventer de valeur. L’interface affiche l’unité et l’indicateur choisi.

La modification des seuils vérifie les bornes et leur ordre, puis recalcule la gravité sur la dernière mesure connue. Une mesure fraîche permet une réévaluation AUTO. Les tests ont vérifié le refus des seuils incohérents, la sauvegarde d’une modification et la conservation du réglage après redémarrage.

Les boutons Manual ON et Manual OFF agissent uniquement sur la salle choisie. Return to AUTO redonne la décision au backend. Le test d’interface a déclenché ON et OFF, observé les confirmations de l’actionneur et vérifié le mode AUTO restauré.

---

# 8. Campagne de validation

Les tests ont tourné sur des projets Compose distincts avec des volumes neufs. Les tests unitaires couvrent le simulateur, la passerelle et les règles du backend. Les régressions utilisent des clients MQTT authentifiés, le stockage réel, l’API et l’interface. Les mesures ci-dessous décrivent les essais locaux du candidat RC1 [3].

| Exigence ou famille | Attendu | Observé |
|---|---|---|
| FR-01 et NFR-04 | Authentification, CSRF et ACL | Lectures et écritures anonymes refusées. Déconnexion et refus MQTT vérifiés. |
| FR-02 à FR-06 | Acquisition, gravité, alerte et ventilation | Trois salles, un intervalle observé de 5 006 ms, transitions sur un même identifiant d’alerte et ON/OFF confirmés. |
| FR-07 et NFR-03 | Historique et réglages persistants | Mesures, transitions, commandes, rapports et réglages conservés après les redémarrages testés. |
| FR-08 à FR-10 | Extensions opérationnelles | Statistiques et fenêtre vide, contrôle de l’ordre des seuils, mode manuel et retour à AUTO vérifiés. |
| FR-11 à FR-13 | Périmé, filtrage et scénarios | Retour à Live, refus des données invalides et scénarios CO₂, température et humidité exécutés. |
| NFR-01 | Affichage ≤ 5 s, confirmation visée ≤ 5 s | Six observations entre 662 et 2 956 ms après réception. Première commande AUTO confirmée en 231 ms au dernier essai. |
| NFR-02, NFR-06 à NFR-08 | Fiabilité, structure, usage et tests | Reconnexion, diagnostics, interface Chrome et 11 tests unitaires sur les images finales. |
| NFR-05 | Déploiement Windows et Linux | Vérifié sur Windows Docker Desktop avec conteneurs Linux x86-64. Hôte Linux natif distinct non vérifié. |

Le bilan fonctionnel est de 13 réussites sur 13. Sept exigences non fonctionnelles sur huit sont entièrement vérifiées et NFR-05 reste partielle. L’interface Chrome a été vérifiée aux largeurs 1 440, 768 et 390 pixels. Les latences rapportées proviennent d’un échantillon local et ne constituent pas une garantie de charge.

---

# 9. Démonstration et difficultés

Le mode normal montre les trois profils et des actionneurs OFF. Pour une transition contrôlée de la salle de cours, le scénario publie 1 100 puis 1 550 ppm sur le topic device. La demande ON est envoyée par le backend via MQTT et la passerelle. Le simulateur applique la ventilation et renvoie son état réel. À 950 ppm l’alerte se résout, mais le ventilateur reste ON. À 800 ppm et 23 °C, l’appareil confirme OFF.

![Figure 4. Salle de cours à 1 550 ppm, état Critical et ventilation ON confirmée en AUTO. Les autres salles peuvent être périmées pendant l’injection contrôlée.](evidence/batch6-critical-auto.png)

Les essais ont révélé trois difficultés. Un paramètre mal nommé empêchait le démarrage du simulateur sur une construction neuve. L’arrêt du simulateur et de la passerelle se terminait par un arrêt forcé, corrigé par la gestion de SIGTERM. Enfin, un ajustement d’horloge d’environ 400 ms a fait paraître une commande future auprès du gateway. Le correctif accepte un décalage d’émission de deux secondes, avec une expiration stricte. Les tests correspondants ont été rejoués [3].

La démonstration montre ensuite les transitions d’alerte, la comparaison des salles, une édition de seuil, le pilotage manuel et le retour à AUTO. Le guide fournit les commandes et les observations attendues [4].

---

# 10. Limites et conclusion

La solution met en œuvre les objectifs du sujet 1 dans des conditions de laboratoire. Le CO₂, la température, l’humidité et les ventilateurs proviennent d’un modèle de simulation. Les résultats démontrent des échanges, des règles et une supervision. Ils ne valident ni la précision d’un capteur physique ni le comportement thermique d’un bâtiment.

La validation visuelle est limitée à Chrome. Les dépendances Python disponibles hors ligne ciblent Linux x86-64. Le démarrage a été vérifié avec Docker Desktop sous Windows, et la validation sur un hôte Linux natif reste ouverte. Les sessions MQTT propres et les files bornées peuvent perdre des échantillons pendant un arrêt du courtier. La détection d’état périmé et la reprise à la prochaine mesure valide bornent ce comportement sans prétendre reconstituer des observations jamais arrivées.

L’ajout de capteurs réels demanderait un étalonnage et une validation des profils. Un déploiement partagé appellerait une terminaison TLS, une gestion séparée des accès, de la supervision et des tests de charge. Une campagne Firefox/Safari et une réexécution sur Linux natif compléteraient la couverture de compatibilité.

## Conclusion

L’opérateur peut comparer les conditions ambiantes, observer une alerte et contrôler une salle avec confirmation de l’état réel. La chaîne bidirectionnelle part de l’objet simulé, transforme les messages à la périphérie, enregistre les décisions et restitue leurs effets dans l’interface. L’hystérésis évite de couper prématurément la ventilation. Les volumes et les identifiants de messages préservent la continuité des données après les redémarrages testés.

## Références

[1] Projet de fin de module, Cloud Computing et Internet des Objets, S5 Informatique Appliquée 2026–2027, §§ 2–6, sujet 1.  
[2] Smart Environment, spécification approuvée et documentation d’architecture, fichiers SPECIFICATION.md et ARCHITECTURE.md.  
[3] Smart Environment, campagne RC1, RELEASE_VERIFICATION.md et captures du dossier evidence.  
[4] Smart Environment, guide DEMONSTRATION.md et README du projet.

---

# Annexe A. Captures et reproduction

![Figure A1. Classroom A revenue à Normal avec ventilation OFF confirmée. Capture du scénario RC1.](evidence/batch6-recovery.png)

![Figure A2. État de santé des six services et publication de la seule interface sur la boucle locale.](evidence/batch6-services.png)

Les captures complémentaires, notamment l’alerte, les états périmés, les statistiques et les seuils, sont fournies dans le dossier evidence. La remise inclut le protocole de vérification, les commandes de démonstration et les empreintes SHA-256 des fichiers gelés.
