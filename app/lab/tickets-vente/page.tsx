import Link from "next/link";
import TicketDemo from "./TicketDemo";

export default function TicketDemoPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-3 px-3 py-4 pb-20">
      <Link href="/lab" className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-900 underline">Retour au Lab</Link>
      <h1 className="text-2xl font-black text-gray-950">Tickets de vente</h1>
      <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-950">Maquette : veaux fictifs, essais enregistrés sur cet appareil seulement. Aucune sortie dans le troupeau CESAM.</p>
      <TicketDemo />
    </div>
  );
}
