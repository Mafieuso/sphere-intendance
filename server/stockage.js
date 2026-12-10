/* Stockage : MongoDB en production (MONGODB_URI, variable Render), fichier
   JSON local en développement. Les deux offrent la même petite interface :
   get / find / put / del. Les collections sont préfixées "jcc_" pour ne
   jamais toucher aux anciennes données du casino dans la même base. */
import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";

let fabrique = null;

function mongo(db){
  return (nom) => {
    const c = db.collection("jcc_" + nom);
    return {
      get: (id) => c.findOne({ _id: id }),
      find: (filtre = {}) => c.find(filtre).toArray(),
      put: (doc) => c.replaceOne({ _id: doc._id }, doc, { upsert: true }).then(() => doc),
      del: (id) => c.deleteOne({ _id: id })
    };
  };
}

function fichier(chemin){
  let donnees = {};
  if(fs.existsSync(chemin)) donnees = JSON.parse(fs.readFileSync(chemin, "utf8"));
  let minuteur = null;
  const sauver = () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      fs.mkdirSync(path.dirname(chemin), { recursive: true });
      fs.writeFileSync(chemin, JSON.stringify(donnees));
    }, 50);
  };
  const copie = (d) => d ? structuredClone(d) : null;
  return (nom) => {
    const t = (donnees[nom] ||= {});
    return {
      get: async (id) => copie(t[id]),
      find: async (filtre = {}) => Object.values(t)
        .filter(d => Object.entries(filtre).every(([k, v]) => d[k] === v))
        .map(copie),
      put: async (doc) => { t[doc._id] = copie(doc); sauver(); return doc; },
      del: async (id) => { delete t[id]; sauver(); }
    };
  };
}

export async function initStockage(racine){
  const uri = process.env.MONGODB_URI;
  if(uri){
    const client = new MongoClient(uri);
    await client.connect();
    fabrique = mongo(client.db());
    console.log("Stockage : MongoDB");
  }else{
    if(process.env.NODE_ENV === "production") throw new Error("MONGODB_URI manquant en production.");
    fabrique = fichier(path.join(racine, "data", "dev-db.json"));
    console.log("Stockage : fichier local data/dev-db.json (développement)");
  }
}

export const col = (nom) => fabrique(nom);
