// Lancement local (jamais utilisé en production) : base dans data/dev-db.json,
// connexion d'essai sur /auth/dev?steamId=... sans passer par Steam.
process.env.DEV_LOGIN ||= "1";
process.env.ADMIN_STEAM_IDS ||= "76561190000000001";
process.env.PORT ||= "3200";
const { demarrer } = await import("../server/index.js");
await demarrer();
