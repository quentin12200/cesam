import { createHash } from "node:crypto";

// Toutes les lignes sont lues et triées par identifiant avant cet appel.
export function empreinteSauvegarde(donnees) {
  return createHash("sha256").update(JSON.stringify(donnees)).digest("hex");
}
