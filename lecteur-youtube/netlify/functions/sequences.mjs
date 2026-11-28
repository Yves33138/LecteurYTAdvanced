
import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

const KEY = "mes-sequences-v1";
const MAX_ITEMS = 300;
const MAX_BODY_BYTES = 100_000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function codeValide(request) {
  const attendu = process.env.BIBLIOTHEQUE_CODE || "";
  const fourni = request.headers.get("x-library-key") || "";
  if (!attendu || !fourni) return false;

  const a = Buffer.from(attendu, "utf8");
  const b = Buffer.from(fourni, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function sequenceValide(s) {
  return s &&
    typeof s.nom === "string" && s.nom.trim().length > 0 &&
    s.nom.length <= 120 &&
    typeof s.id === "string" && /^[A-Za-z0-9_-]{6,20}$/.test(s.id) &&
    typeof s.debut === "string" && s.debut.length <= 12 &&
    typeof s.fin === "string" && s.fin.length <= 12 &&
    (s.categorie === undefined || (typeof s.categorie === "string" && s.categorie.trim().length > 0 && s.categorie.length <= 80)) &&
    (s.theme === undefined || (typeof s.theme === "string" && s.theme.trim().length > 0 && s.theme.length <= 80));
}

export default async function handler(request) {
  try {
    const store = getStore("bibliotheque-youtube");

    if (request.method === "GET") {
      const data = await store.get(KEY, {
        type: "json",
        consistency: "strong"
      });
      return json(Array.isArray(data) ? data : []);
    }

    if (request.method === "PUT") {
      if (!process.env.BIBLIOTHEQUE_CODE) {
        return json({ error: "Code de modification non configuré." }, 503);
      }
      if (!codeValide(request)) {
        return json({ error: "Code incorrect." }, 401);
      }

      const raw = await request.text();
      if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
        return json({ error: "Bibliothèque trop volumineuse." }, 413);
      }

      let sequences;
      try {
        sequences = JSON.parse(raw);
      } catch {
        return json({ error: "JSON invalide." }, 400);
      }

      if (!Array.isArray(sequences) ||
          sequences.length > MAX_ITEMS ||
          !sequences.every(sequenceValide)) {
        return json({ error: "Contenu de bibliothèque invalide." }, 400);
      }

      await store.setJSON(KEY, sequences);
      return json({ success: true, count: sequences.length });
    }

    return json({ error: "Méthode non autorisée." }, 405);
  } catch (error) {
    console.error("Erreur bibliothèque YouTube :", error);
    return json({ error: "Erreur interne du serveur." }, 500);
  }
}
