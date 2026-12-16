# TP Redis et MongoDB

## Description
Ce projet consiste à développer une API REST avec Node.js et Express permettant d'importer des produits depuis DummyJSON, de les stocker dans MongoDB et d'utiliser Redis pour accélérer leur récupération grâce au système de cache.

## Technologies utilisées
- Node.js
- Express.js
- MongoDB
- Redis
- Docker

## Installation

1. Cloner le projet :
```bash
git clone https://github.com/soukainamedinou/TP_REDIS.git
cd TP_REDIS
```

2. Installer les dépendances :
```bash
npm install
```

3. Démarrer MongoDB et Redis.

4. Lancer le serveur :
```bash
npm run dev
```

Le serveur est accessible sur : `http://localhost:3000`

## Endpoints

### 1. Importer les produits
`GET /seed/products`

Récupère les produits depuis DummyJSON et les enregistre dans MongoDB sans créer de doublons.

### 2. Récupérer les produits
`GET /products?limit=5&skip=0`

Permet de récupérer les produits avec pagination.

- `limit` : nombre de produits à récupérer.
- `skip` : nombre de produits à ignorer.

## Cache Redis

Les résultats de `/products` sont stockés dans Redis pendant 60 secondes.

- **MISS** : les données sont récupérées depuis MongoDB et enregistrées dans Redis.
- **HIT** : les données sont récupérées directement depuis Redis.

Chaque réponse contient également la durée de traitement (`duration`).
