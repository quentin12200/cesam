// Garde-fou des environnements CESAM.
//
// - production : branche `principal`, vraie base Turso `cesam`.
// - beta       : branche `beta` (pré-production), base `cesam-beta`, copie de la vraie.
// - lab        : branche `labo` et toutes les autres préversions Vercel (PR),
//                base `cesam-lab`, jamais la vraie.
// - local      : poste de développement ou CI (pas de variable VERCEL_ENV).
//
// Une préversion Vercel ne peut jamais ouvrir la base de production, et chaque
// branche doit pointer vers la base qui porte son nom.

export const PRODUCTION_DATABASE_HOST = "cesam-quentin12200.aws-eu-west-1.turso.io";

export type CesamEnvironment = "production" | "beta" | "lab" | "local";

export type GuardEnv = {
  [name: string]: string | undefined;
  VERCEL_ENV?: string;
  VERCEL_GIT_COMMIT_REF?: string;
  DATABASE_URL?: string;
};

export function deploymentEnvironment(env: GuardEnv): CesamEnvironment {
  if (env.VERCEL_ENV === "production") return "production";
  if (env.VERCEL_ENV === "preview") return env.VERCEL_GIT_COMMIT_REF === "beta" ? "beta" : "lab";
  return "local";
}

export function databaseHost(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase() || null;
  } catch {
    return null;
  }
}

function databaseLabel(host: string): string {
  return host.split(".")[0] ?? "";
}

function configuredDatabaseUrl(env: GuardEnv): string | undefined {
  return env.DATABASE_URL?.trim() || undefined;
}

/** Adresse de la base à ouvrir pour ce déploiement. En production, sans
 *  DATABASE_URL, c'est la vraie base : un fichier SQLite local n'existe pas sur
 *  Vercel (incident du 7 décembre 2026 : « ./prisma/dev.db: 14 »). */
export function resolveDatabaseUrl(env: GuardEnv): string {
  const configured = configuredDatabaseUrl(env);
  if (configured) return configured;
  return deploymentEnvironment(env) === "production"
    ? `libsql://${PRODUCTION_DATABASE_HOST}`
    : "file:./prisma/dev.db";
}

/** La production n'ouvre que la vraie base : jamais une copie (les saisies y
 *  seraient perdues) ni un fichier local. */
function productionDatabaseError(env: GuardEnv): string | null {
  const configured = configuredDatabaseUrl(env);
  if (!configured) return null;
  const expected = databaseLabel(PRODUCTION_DATABASE_HOST);
  const host = databaseHost(configured);
  if (!host) {
    return `Production : DATABASE_URL n'est pas l'adresse de la base ${expected}. Corriger ou supprimer la variable Production dans Vercel.`;
  }
  if (databaseLabel(host) !== expected) {
    return `Production branchée sur ${databaseLabel(host)} au lieu de ${expected} : accès refusé pour ne pas enregistrer les saisies dans une copie. Corriger DATABASE_URL (Production) dans Vercel.`;
  }
  return null;
}

/** Message d'erreur si la base configurée est interdite pour ce déploiement, sinon null. */
export function databaseGuardError(env: GuardEnv): string | null {
  const target = deploymentEnvironment(env);
  if (target === "local") return null;
  if (target === "production") return productionDatabaseError(env);

  const expected = `cesam-${target}`;
  const host = databaseHost(env.DATABASE_URL);
  if (!host) {
    return `Préversion ${target} sans base distante : définir DATABASE_URL vers ${expected} dans Vercel.`;
  }
  if (host === PRODUCTION_DATABASE_HOST) {
    return `Préversion ${target} branchée sur la base de production : accès refusé.`;
  }
  if (!databaseLabel(host).startsWith(`${expected}-`)) {
    return `Préversion ${target} : la base doit être ${expected} (base configurée : ${databaseLabel(host)}).`;
  }
  return null;
}

/** Le chargement des données d'exemple efface le troupeau : autorisé seulement
 *  sur la base cesam-lab ou sur une base locale (fichier). */
export function seedGuardError(env: GuardEnv): string | null {
  const target = deploymentEnvironment(env);
  const url = env.DATABASE_URL ?? "file:./prisma/dev.db";
  const host = databaseHost(url);

  if (host === PRODUCTION_DATABASE_HOST) {
    return "Chargement des données d'exemple refusé : c'est la base de production.";
  }
  if (target === "production" || target === "beta") {
    return `Chargement des données d'exemple refusé en ${target}.`;
  }
  if (url.startsWith("file:")) return null;
  if (host && databaseLabel(host).startsWith("cesam-lab-")) return null;
  return "Chargement des données d'exemple autorisé uniquement sur cesam-lab ou une base locale.";
}
