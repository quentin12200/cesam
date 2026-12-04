import LabWelcome from "@/components/LabWelcome";
import { deploymentEnvironment } from "@/lib/database-guard";

// Bandeau permanent hors production, pour ne jamais confondre les versions.
const LABELS = {
  beta: { text: "BÊTA · pré-production, copie des données", className: "bg-amber-400 text-amber-950" },
  lab: { text: "LAB · données de test, aucune donnée réelle", className: "bg-blue-900 text-white" },
} as const;

export default function EnvironmentBanner() {
  const environment = deploymentEnvironment(process.env);
  if (environment !== "beta" && environment !== "lab") return null;
  const { text, className } = LABELS[environment];
  return (
    <>
      <div role="status" className={`print:hidden px-3 py-1 text-center text-xs font-bold ${className}`}>
        {text}
        {environment === "lab" && <a href="/lab" className="ml-3 inline-flex min-h-8 items-center rounded-md border border-white/60 px-3 font-semibold hover:bg-white/10">Comparer les versions</a>}
      </div>
      {/* Le bac à sable de Céline : message de bienvenue animé, en LAB seulement. */}
      {environment === "lab" && <LabWelcome />}
    </>
  );
}
