
import express from "express";
import { MongoClient } from "mongodb";
import { createClient } from "redis";
import { performance } from "node:perf_hooks";

const app = express();
const PORT = 3000;

// Connexion MongoDB
const mongoClient = new MongoClient("mongodb://localhost:27017");

// Connexion Redis
const redisClient = createClient({
    url: "redis://localhost:6379"
});

redisClient.on("error", (err) => {
    console.error("Erreur Redis :", err);
});

async function startServer() {
    try {
        await mongoClient.connect();
        console.log("MongoDB connecté");

        await redisClient.connect();
        console.log("Redis connecté");

        const db = mongoClient.db("daiif");
        const productsCollection = db.collection("products");

        // Un produit possède un identifiant unique
        await productsCollection.createIndex(
            { id: 1 },
            { unique: true }
        );

        // ENDPOINT 1 : Importer les produits
        app.get("/seed/products", async (req, res) => {
            try {
                const response = await fetch(
                    "https://dummyjson.com/products?limit=0"
                );

                const data = await response.json();

                const operations = data.products.map(product => ({
                    updateOne: {
                        filter: { id: product.id },
                        update: { $setOnInsert: product },
                        upsert: true
                    }
                }));

                if (operations.length > 0) {
                    await productsCollection.bulkWrite(operations);
                }

                // Supprimer les anciens caches
                for await (const keys of redisClient.scanIterator({
                    MATCH: "products:*",
                    COUNT: 100
                })) {
                    if (keys.length > 0) {
                        await redisClient.del(keys);
                    }
                }

                res.json({
                    message: "Produits importés avec succès",
                    total: data.products.length
                });

            } catch (error) {
                console.error("ERREUR SEED :", error);

                res.status(500).json({
                    error: "Erreur lors de l'importation",
                    details: error.message
                });
            }
        });

        // ENDPOINT 2 : Récupérer les produits
        app.get("/products", async (req, res) => {
            const start = performance.now();

            try {
                const limit = Math.max(
                    1,
                    Math.min(100, parseInt(req.query.limit) || 10)
                );

                const skip = Math.max(
                    0,
                    parseInt(req.query.skip) || 0
                );

                // Clé du cache basée sur l'URL
                const cacheKey = `products:${limit}:${skip}`;

                // Vérifier Redis
                const cachedData = await redisClient.get(cacheKey);

                if (cachedData) {
                    const duration = performance.now() - start;

                    return res.json({
                        ...JSON.parse(cachedData),
                        cache: "HIT",
                        duration: Number(duration.toFixed(2))
                    });
                }

                // Si le cache est vide, interroger MongoDB
                const products = await productsCollection
                    .find({})
                    .skip(skip)
                    .limit(limit)
                    .toArray();

                const total = await productsCollection.countDocuments();

                const result = {
                    products,
                    total,
                    limit,
                    skip
                };

                // Enregistrer le résultat dans Redis pendant 60 secondes
                await redisClient.set(
                    cacheKey,
                    JSON.stringify(result),
                    { EX: 60 }
                );
                
                console.log("Clé enregistrée dans Redis :", cacheKey);

                console.log(
                    "Durée de vie de la clé :",
                    await redisClient.ttl(cacheKey)
                );

                const duration = performance.now() - start;

                res.json({
                    ...result,
                    cache: "MISS",
                    duration: Number(duration.toFixed(2))
                });

            } catch (error) {
                console.error(error);
                res.status(500).json({
                    error: "Erreur serveur"
                });
            }
        });

        app.listen(PORT, () => {
            console.log(`Serveur lancé sur http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("Erreur de démarrage :", error);
    }
}

startServer();
