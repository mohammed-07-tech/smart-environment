# Inventaire de remise

**Sujet 1 — Smart Environment**  
Version applicative gelée `batch6-rc1`  
Date limite du sujet : 20 décembre 2026.

| Exigence du professeur, § 6 | Pièce incluse |
|---|---|
| Code source complet et organisé | `devices/`, `gateway/`, `backend/`, `dashboard/` et `tests/`. |
| Prérequis, installation, lancement et tests | [README.md](../README.md) et [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md). |
| Déploiement Compose et configuration | `docker-compose.yml`, `config/` et `.env.example` sans valeurs. |
| Schéma avec composants, protocoles et flux | [ARCHITECTURE.md](ARCHITECTURE.md) et figures 1 et 2 du rapport. |
| Rapport de 8 à 12 pages hors annexes | [Rapport A4](RAPPORT_SMART_ENVIRONMENT.pdf) avec dix pages principales, une couverture et une annexe. |

Le [sujet officiel](Projet_Cloud_IoT_S5.pdf), la [source Markdown du rapport](RAPPORT_SMART_ENVIRONMENT.md), les [captures RC1](evidence/), le [guide de démonstration](DEMONSTRATION.md) et le [manifeste des 60 fichiers gelés](BATCH6_RC1.sha256) accompagnent la remise. Renseigner les champs de couverture entre crochets avec les informations académiques du groupe avant la remise finale.

## Régénérer le rapport

Modifier la source Markdown dans `docs/`, conserver les images du dossier `evidence/`, puis lancer depuis la racine :

```powershell
$env:CHROME_PATH='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
bun docs/render-report.ts
```

Pour reconstruire et vérifier le ZIP final sous Windows, exécuter ensuite :

```powershell
bun docs/build-submission.ts
```

Le script vérifie les 60 empreintes RC1, produit `submission/Smart_Environment_S5_Final.zip` et contrôle chaque entrée de l’archive. L’archive inclut le modèle `.env.example`. Les fichiers de configuration secrets, les bases et volumes d’exécution, `.git`, `node_modules`, les autres ZIP et les rendus temporaires sont exclus. L’installation propre est testée avec de nouveaux secrets et de nouveaux volumes. Les limites RC1 restent Chrome uniquement et construction hors ligne pour conteneurs Linux x86-64, sans validation sur un hôte Linux natif distinct.
