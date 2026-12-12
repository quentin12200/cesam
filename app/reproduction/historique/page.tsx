import Link from "next/link";
import type { Prisma } from "@prisma/client";
import BreedingRecordActions from "@/app/components/BreedingRecordActions";
import { bullNumbers } from "@/lib/bull-picker";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Historique des saillies et IA | Césame" };

const PATH = "/reproduction/historique";
const PAGE_SIZE = 30;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
type Params = { q?: string | string[]; type?: string | string[]; tri?: string | string[]; page?: string | string[] };

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

export default async function HistoriqueSaillies({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = one(params.q).trim().slice(0, 80);
  const typeValue = one(params.type);
  const type = typeValue === "IA" || typeValue === "NATURELLE" ? typeValue : "";
  const sortByDate = one(params.tri) === "date";
  const requestedPage = Number(one(params.page));
  const terms = [...new Set([query, query.toLocaleUpperCase("fr"), query.toLocaleLowerCase("fr")])];
  const where: Prisma.SaillieWhereInput = {
    ...(type ? { type } : {}),
    ...(query ? { OR: terms.flatMap(term => [
      { animal: { nobovi: { contains: term } } },
      { animal: { nutrav: { contains: term } } },
      { taureau: { nopere: { contains: term } } },
      { taureau: { nupere: { contains: term } } },
      { taureau: { traper: { contains: term } } },
    ]) } : {}),
  };

  const total = await prisma.saillie.count({ where });
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(lastPage, Math.max(1, requestedPage)) : 1;
  const records = await prisma.saillie.findMany({
    where,
    orderBy: [sortByDate ? { date: "desc" } : { createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true, type: true, date: true, updatedAt: true, estimation: true, taureauId: true,
      animal: { select: { nutrav: true, nobovi: true } },
      taureau: { select: { nupere: true, nopere: true, traper: true } },
      gestation: { select: { dateEcho: true, dateVelagePrevue: true, velage: { select: { id: true } } } },
      demandesEchographie: {
        where: { origine: "AUTOMATIQUE", etat: "A_FAIRE" },
        select: { id: true },
        take: 1,
      },
    },
  });

  function pageLink(n: number) {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (type) next.set("type", type);
    if (sortByDate) next.set("tri", "date");
    if (n > 1) next.set("page", String(n));
    return next.size ? `${PATH}?${next.toString()}` : PATH;
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4 p-4">
      <Link href="/reproduction" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-green-800 hover:underline">
        <span aria-hidden="true">←</span> Reproduction
      </Link>
      <h1 className="text-xl font-bold text-gray-900">Historique des saillies et IA</h1>
      <form method="get" action={PATH} className="space-y-3 rounded-xl border border-gray-200 bg-white p-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <label className="col-span-2 block min-w-0 text-sm font-medium text-gray-800 sm:col-span-1">
            Vache ou taureau
            <input name="q" type="search" defaultValue={query} maxLength={80}
              placeholder="Nom ou numéro" className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base" />
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Type
            <select name="type" defaultValue={type} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base">
              <option value="">Tous</option>
              <option value="IA">Insémination (IA)</option>
              <option value="NATURELLE">Saillie naturelle</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Trier par
            <select name="tri" defaultValue={sortByDate ? "date" : ""} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base">
              <option value="">Dernières saisies</option>
              <option value="date">Date de l’acte</option>
            </select>
          </label>
        </div>
        <div className="flex items-center gap-4">
          <button type="submit" className="min-h-11 rounded-lg bg-green-700 px-4 font-semibold text-white hover:bg-green-800">Filtrer</button>
          {(query || type || sortByDate) && <Link href={PATH} className="inline-flex min-h-11 items-center text-sm text-green-800 underline">Effacer les filtres</Link>}
        </div>
      </form>
      <p className="text-sm text-gray-600">{total} enregistrement{total !== 1 ? "s" : ""} · {sortByDate ? "dates d’acte les plus récentes d’abord" : "dernières saisies d’abord"}</p>
      {records.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">Aucune saillie ni insémination pour cette recherche.</p>
      ) : (
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
          {records.map(record => {
            const bull = record.taureau;
            const numbers = bull ? bullNumbers(bull) : null;
            const bullName = bull ? (bull.nopere || numbers?.number || numbers?.work ||
              (bull.nupere.startsWith("A_COMPLETER_") ? "Taureau à compléter" : bull.nupere)) : null;
            const bullDetails = [numbers?.number, numbers?.work].filter((value, i, all) =>
              value && value !== bullName && all.indexOf(value) === i).join(" · ");
            const typeLabel = record.type === "IA" ? "Insémination (IA)" :
              record.type === "NATURELLE" ? "Saillie naturelle" : record.type;
            return (
              <li key={record.id} className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1 px-3 py-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <time dateTime={record.date.toISOString().slice(0, 10)} className="text-sm font-semibold text-gray-800">{dateFormat.format(record.date)}</time>
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${record.type === "IA" ? "bg-blue-100 text-blue-900" : "bg-green-100 text-green-900"}`}>{typeLabel}</span>
                  </div>
                  <Link href={`/troupeau/${encodeURIComponent(record.animal.nutrav)}`} className="block break-words font-bold text-green-800 underline-offset-2 hover:underline">
                    {record.animal.nutrav}{record.animal.nobovi ? ` · ${record.animal.nobovi}` : ""}
                  </Link>
                  <p className="break-words text-sm text-gray-600">
                    Taureau : {bullName || "non renseigné"}{bullDetails ? ` · ${bullDetails}` : ""}
                  </p>
                </div>
                <div className="ml-auto min-w-0 max-w-full has-[form]:w-full">
                  <BreedingRecordActions
                    id={record.id}
                    type={record.type}
                    date={record.date.toISOString().slice(0, 10)}
                    version={record.updatedAt.toISOString()}
                    bullId={record.taureauId}
                    bullName={bullName}
                    linkedCalving={Boolean(record.gestation?.velage)}
                    dateLocked={Boolean(record.estimation || record.gestation?.dateEcho || record.gestation?.dateVelagePrevue || record.demandesEchographie.length)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lastPage > 1 && <nav aria-label="Pages de l’historique" className="flex items-center justify-between gap-2 text-sm">
        {page > 1 ? <Link className="inline-flex min-h-11 items-center font-semibold text-green-800 underline" href={pageLink(page - 1)}>Précédente</Link> : <span aria-hidden="true" />}
        <span className="text-gray-600">Page {page} / {lastPage}</span>
        {page < lastPage ? <Link className="inline-flex min-h-11 items-center font-semibold text-green-800 underline" href={pageLink(page + 1)}>Suivante</Link> : <span aria-hidden="true" />}
      </nav>}
    </section>
  );
}
