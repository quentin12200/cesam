import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PRODUCTION_DATABASE_HOST,
  databaseGuardError,
  deploymentEnvironment,
  resolveDatabaseUrl,
  seedGuardError,
} from "./database-guard.ts";

const PROD = `libsql://${PRODUCTION_DATABASE_HOST}`;
const BETA = "libsql://cesam-beta-quentin12200.aws-eu-west-1.turso.io";
const LAB = "libsql://cesam-lab-quentin12200.aws-eu-west-1.turso.io";

test("environnement déduit de Vercel", () => {
  assert.equal(deploymentEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "principal" }), "production");
  assert.equal(deploymentEnvironment({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "beta" }), "beta");
  assert.equal(deploymentEnvironment({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo" }), "lab");
  assert.equal(deploymentEnvironment({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "fix/une-pr" }), "lab");
  assert.equal(deploymentEnvironment({}), "local");
});

test("production et local ne sont pas bloqués", () => {
  assert.equal(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: PROD }), null);
  assert.equal(databaseGuardError({ DATABASE_URL: PROD }), null);
  assert.equal(databaseGuardError({}), null);
});

test("production sans DATABASE_URL ouvre la vraie base, jamais le fichier local", () => {
  assert.equal(resolveDatabaseUrl({ VERCEL_ENV: "production" }), PROD);
  assert.equal(resolveDatabaseUrl({ VERCEL_ENV: "production", DATABASE_URL: "  " }), PROD);
  assert.equal(databaseGuardError({ VERCEL_ENV: "production" }), null);
});

test("la base configurée reste prioritaire, le poste local garde son fichier", () => {
  assert.equal(resolveDatabaseUrl({ VERCEL_ENV: "production", DATABASE_URL: PROD }), PROD);
  assert.equal(resolveDatabaseUrl({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "beta", DATABASE_URL: BETA }), BETA);
  assert.equal(resolveDatabaseUrl({ DATABASE_URL: "file:./tmp/lab.db" }), "file:./tmp/lab.db");
  assert.equal(resolveDatabaseUrl({}), "file:./prisma/dev.db");
});

test("production branchée sur une copie ou un fichier local bloquée", () => {
  assert.match(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: BETA }) ?? "", /cesam-beta/);
  assert.match(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: LAB }) ?? "", /cesam-lab/);
  assert.match(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: "file:./prisma/dev.db" }) ?? "", /DATABASE_URL/);
});

test("production accepte une autre forme d'adresse de la vraie base", () => {
  assert.equal(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: "libsql://cesam-quentin12200.turso.io" }), null);
  assert.equal(databaseGuardError({ VERCEL_ENV: "production", DATABASE_URL: `https://${PRODUCTION_DATABASE_HOST}` }), null);
});

test("aucune préversion ne peut ouvrir la base de production", () => {
  for (const ref of ["beta", "lab", "fix/une-pr"]) {
    assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: ref, DATABASE_URL: PROD }) ?? "", /production/);
  }
});

test("chaque branche exige sa propre base", () => {
  assert.equal(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "beta", DATABASE_URL: BETA }), null);
  assert.equal(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: LAB }), null);
  assert.equal(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "fix/une-pr", DATABASE_URL: LAB }), null);
  assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "beta", DATABASE_URL: LAB }) ?? "", /cesam-beta/);
  assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: BETA }) ?? "", /cesam-lab/);
});

test("préversion sans base distante bloquée", () => {
  assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo" }) ?? "", /DATABASE_URL/);
  assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: "file:./prisma/dev.db" }) ?? "", /DATABASE_URL/);
  assert.match(databaseGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: "pas une url" }) ?? "", /DATABASE_URL/);
});

test("les données d'exemple ne se chargent que sur lab ou en local", () => {
  assert.equal(seedGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: LAB }), null);
  assert.equal(seedGuardError({}), null);
  assert.equal(seedGuardError({ DATABASE_URL: "file:./tmp/lab.db" }), null);
  assert.equal(seedGuardError({ DATABASE_URL: LAB }), null);
  assert.notEqual(seedGuardError({ VERCEL_ENV: "production", DATABASE_URL: PROD }), null);
  assert.notEqual(seedGuardError({ DATABASE_URL: PROD }), null);
  assert.notEqual(seedGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "beta", DATABASE_URL: BETA }), null);
  assert.notEqual(seedGuardError({ DATABASE_URL: BETA }), null);
  assert.notEqual(seedGuardError({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo", DATABASE_URL: PROD }), null);
});
