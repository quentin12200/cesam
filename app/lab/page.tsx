import LabTraitement from "./LabTraitement";
import { LabReproductionModalProvider } from "../components/ReproductionModalProvider";
import QuickActionsBar from "../troupeau/[nutrav]/QuickActionsBar";
import LabBouclage from "./LabBouclage";
import EchoShortcut from "@/app/components/EchoShortcut";
import LabEchoSession from "./LabEchoSession";
import LabFatherAudit from "./LabFatherAudit";
import LabCalvingPanel from "./LabCalvingPanel";
import Link from "next/link";
import LabExplorer from "./LabExplorer";
import LabSalesShortcut from "@/components/LabSalesShortcut";
import { DEMO_WORKSPACE_ANIMALS } from "@/app/prototype-espace-travail/demo-data";

export default function CesamLabPage() {
  const animaux = DEMO_WORKSPACE_ANIMALS.map(a => ({
    id: a.id, nutrav: a.nutrav, nobovi: a.name, sexbov: a.sex,
    danais: a.birthDate, aEchographier: a.echoDue,
    reproduction: a.reproductionStatus === "PREGNANT" ? "VERT" as const : a.reproductionStatus === "EMPTY" ? "ROUGE" as const : a.reproductionStatus === "TO_CHECK" ? "JAUNE" as const : null,
  }));
  const echeances = DEMO_WORKSPACE_ANIMALS.filter(a => a.reproductionStatus === "PREGNANT").map((a, i) => ({
    id: a.id, nutrav: a.nutrav, nom: a.name, date: new Date(Date.UTC(2026, 11, 1 + i * 3)).toISOString(),
  }));
  return <div className="mx-auto max-w-3xl space-y-4 px-3 py-4 pb-28">
    <header className="rounded-2xl bg-blue-900 p-5 text-white">
      <span className="text-xs font-bold tracking-wider">CESAM LAB · ENVIRONNEMENT DE TEST</span>
      <h1 className="mt-2 text-2xl font-black">Choisir une version</h1>
      <p className="mt-2 text-sm">Compare les interfaces existantes avant de retenir les meilleures idées pour la Bêta.</p>
    </header>
    <section className="grid gap-3 sm:grid-cols-3" aria-label="Versions à comparer">
      {[
        { href: "/", name: "A · Classique", description: "Application de test actuelle, avec son menu habituel.", scope: "Application de test" },
        { href: "/prototype-accueil-v3", name: "B · Terrain", description: "Accueil alternatif et raccourcis pour les actions du quotidien.", scope: "Prototype d’accueil" },
        { href: "/prototype-espace-travail", name: "C · Visuelle", description: "Espace de travail alternatif pour explorer les animaux.", scope: "Prototype d’espace de travail" },
      ].map(version => <Link key={version.href} href={version.href} prefetch={false} className="flex min-h-44 flex-col gap-2 rounded-2xl border border-blue-200 bg-white p-4 shadow-sm hover:border-blue-500">
        <span className="text-xs font-semibold text-slate-500">{version.scope}</span>
        <h2 className="text-lg font-bold text-blue-950">{version.name}</h2>
        <p className="flex-1 text-sm text-slate-600">{version.description}</p>
        <span className="text-sm font-bold text-blue-800">Ouvrir →</span>
      </Link>)}
    </section>
    <section className="rounded-2xl border bg-white p-4">
      <h2 className="text-lg font-bold">Ateliers par fonctionnalité</h2>
      <p className="mb-3 text-sm text-slate-600">Les essais indépendants restent accessibles ici.</p>
      <nav className="grid gap-2 sm:grid-cols-2" aria-label="Ateliers">
        <Link href="/stabulation" prefetch={false} className="min-h-11 rounded-xl border p-3 text-sm font-bold">Stabulation A · actuelle</Link>
        <Link href="/lab/stabulation-epuree" prefetch={false} className="min-h-11 rounded-xl border p-3 text-sm font-bold">Stabulation B · épurée</Link>
        <Link href="/lab/tickets-vente" prefetch={false} className="min-h-11 rounded-xl border p-3 text-sm font-bold">Tickets de vente · maquette</Link>
        <Link href="/lab/strategie-vente" prefetch={false} className="min-h-11 rounded-xl border p-3 text-sm font-bold">Stratégie de vente · simulateur</Link>
        <LabSalesShortcut />
      </nav>
    </section>
    <details className="space-y-4 rounded-2xl border bg-white p-4">
      <summary className="cursor-pointer font-bold">Autres essais et anciens prototypes</summary>
    <LabExplorer animaux={animaux} echeances={echeances} />
    <LabCalvingPanel />
    <LabFatherAudit />
    <div aria-label="Raccourci échographie fictif" role="region" className="grid grid-cols-3 gap-1.5"><EchoShortcut echoCount={animaux.filter(a => a.aEchographier).length} /></div>
    <LabEchoSession />
    <LabBouclage />
    <LabTraitement />
    <section aria-label="Actions rapides fictives" className="rounded-xl border p-3"><h2>Actions rapides fictives</h2><LabReproductionModalProvider><QuickActionsBar animalId="DEMO-ACTIONS" nutrav="DEMO-ACTIONS" isFemelle={true} isActif={true} /></LabReproductionModalProvider></section>
    </details>
    <Link href="/config" prefetch={false} className="inline-flex min-h-11 items-center font-bold underline">Quitter le Lab — paramètres réels</Link>
  </div>;
}
