/* Connexion Steam (OpenID 2.0) pour tout le monde : sur un serveur GMod,
   chaque joueur a un compte Steam, et son SteamID64 identifie sa collection.
   La signature est vérifiée auprès de Steam lui-même : impossible de se
   faire passer pour un autre SteamID. Aucune clé API nécessaire. */
import { randomUUID } from "crypto";
import { signer } from "./auth.js";

const STEAM = "https://steamcommunity.com/openid/login";

/* Codes d'échange à usage unique (30 s) : le jeton ne passe jamais par une URL. */
const codes = new Map();
function nouveauCode(steamId){
  const code = randomUUID();
  codes.set(code, steamId);
  setTimeout(() => codes.delete(code), 30_000);
  return code;
}

export function routesSteam(app){
  app.get("/auth/steam", (req, res) => {
    const origine = `${req.protocol}://${req.get("host")}`;
    const p = new URLSearchParams({
      "openid.ns": "http://specs.openid.net/auth/2.0",
      "openid.mode": "checkid_setup",
      "openid.return_to": `${origine}/auth/steam/retour`,
      "openid.realm": origine,
      "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
      "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select"
    });
    res.redirect(`${STEAM}?${p}`);
  });

  app.get("/auth/steam/retour", async (req, res) => {
    try{
      const brut = req.originalUrl.split("?")[1] || "";
      const q = new URLSearchParams(brut);
      if(q.get("openid.mode") !== "id_res") return res.redirect("/?erreur=steam");
      const verif = new URLSearchParams(brut);
      verif.set("openid.mode", "check_authentication");
      const r = await fetch(STEAM, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: verif.toString()
      });
      if(!/is_valid\s*:\s*true/.test(await r.text())) return res.redirect("/?erreur=steam");
      const m = /\/openid\/id\/(\d{17})$/.exec(q.get("openid.claimed_id") || "");
      if(!m) return res.redirect("/?erreur=steam");
      res.redirect(`/connexion.html?code=${nouveauCode(m[1])}`);
    }catch(e){
      console.error("Connexion Steam échouée :", e);
      res.redirect("/?erreur=steam");
    }
  });

  app.post("/auth/echange", (req, res) => {
    const steamId = codes.get(req.body?.code);
    if(!steamId) return res.status(400).json({ ok: false, error: "Code expiré, reconnecte-toi." });
    codes.delete(req.body.code);
    res.json({ token: signer(steamId) });
  });

  /* Connexion d'essai sans Steam, pour le développement local uniquement. */
  if(process.env.DEV_LOGIN === "1" && process.env.NODE_ENV !== "production"){
    app.get("/auth/dev", (req, res) => {
      const steamId = /^\d{17}$/.test(req.query.steamId || "") ? req.query.steamId : "76561190000000001";
      res.redirect(`/connexion.html?code=${nouveauCode(steamId)}`);
    });
    console.warn("DEV_LOGIN actif : /auth/dev permet de se connecter sans Steam.");
  }
}
