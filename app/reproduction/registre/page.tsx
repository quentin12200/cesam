import Link from "next/link";
import BreedingDateEditor from "@/components/BreedingDateEditor";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

const pageSize = 40;

export default async function RegistreSaillies({ searchParams }: {
  searchParams: Promise<{ animal?: string; acte?: string; page?: string }>;
}) {
  const params = await searchParams;
  const animal = typeof params.animal === "string" ? params.animal.trim() : "";
  const acte = typeof params.acte === "string" ? params.acte : "";
  const requestedPage = Number(params.page);
  const where = { ...(animal ? { animal: { nutrav: animal } } : {}), ...(acte ? { id: acte } : {}) };
  const count = await prisma.saillie.count({ where });
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(lastPage, Math.max(1, requestedPage)) : 1;
  const entries = await prisma.saillie.findMany({
    where,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true, date: true, type: true, estimation: true,
      animal: { select: { nutrav: true, nobovi: true } },
      taureau: { select: { nopere: true, nupere: true } },
    },
  });
  const pageHref = (number: number) => `/reproduction/registre?${new URLSearchParams({
    page: String(number), ...(animal ? { animal } : {}),
  })}`;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Link href={animal ? `/troupeau/${encodeURIComponent(animal)}` : "/reproduction"}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline">
        {animal ? "Retour à la fiche" : "Retour à la reproduction"}
      </Link>
      <h1 className="text-2xl font-bold text-slate-900">Registre des saillies et inséminations</h1>
      {animal && <div className="flex flex-wrap items-center gap-x-4 text-sm">
        <p>Animal {animal} · {count} acte{count === 1 ? "" : "s"}</p>
        {acte && <Link href={`/reproduction/registre?animal=${encodeURIComponent(animal)}`}
          className="inline-flex min-h-11 items-center font-semibold text-green-800 underline">Voir tous ses actes</Link>}
        <Link href="/reproduction/registre" className="inline-flex min-h-11 items-center font-semibold text-green-800 underline">Voir tout le troupeau</Link>
      </div>}
      {entries.length === 0 ? <p>Aucune saillie ou insémination enregistrée.</p> : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-3">
          {entries.map((entry) => (
            <li key={entry.id} className="p-3">
              <div className="flex flex-wrap justify-between gap-x-3">
                <Link href={`/troupeau/${entry.animal.nutrav}`} className="font-semibold text-green-900 underline">
                  {[entry.animal.nutrav, entry.animal.nobovi].filter(Boolean).join(" · ")}
                </Link>
                <time dateTime={entry.date.toISOString()} className="text-sm text-slate-700">{formatDate(entry.date)}</time>
              </div>
              <p className="text-sm text-slate-700">
                {[entry.type === "IA" ? "Insémination" : entry.type === "NATURELLE" ? "Saillie naturelle" : entry.type,
                  entry.taureau?.nopere ?? entry.taureau?.nupere, entry.estimation ? "Date estimée" : null].filter(Boolean).join(" · ")}
              </p>
              <BreedingDateEditor id={entry.id} date={entry.date.toISOString()} />
            </li>
          ))}
        </ul>
      )}
      {lastPage > 1 && <nav aria-label="Pages du registre" className="flex flex-wrap items-center gap-4 text-sm">
        {page > 1 && <Link href={pageHref(page - 1)} className="inline-flex min-h-11 items-center text-green-800 underline">Précédente</Link>}
        <span>Page {page} sur {lastPage}</span>
        {page < lastPage && <Link href={pageHref(page + 1)} className="inline-flex min-h-11 items-center text-green-800 underline">Suivante</Link>}
      </nav>}
    </main>
  );
}
