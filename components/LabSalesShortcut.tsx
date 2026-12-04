import Link from "next/link";
import { deploymentEnvironment } from "@/lib/database-guard";

export default function LabSalesShortcut() {
  const local = deploymentEnvironment(process.env) === "local";
  if (!local && (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "labo")) return null;

  return (
    <Link href="/finances?nouvelle=groupe" prefetch={false}
      className="my-2 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-950">
      <span><strong className="block">Vente groupée</strong><span>Ouvrir le formulaire du Lab, hors de la maquette.</span></span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
