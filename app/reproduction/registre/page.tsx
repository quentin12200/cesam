import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import BreedingRecordActions from "@/app/components/BreedingRecordActions";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { breedingRegistryOrigin, breedingRegistryHref } from "@/lib/breeding-registry-navigation";

export const dynamic = "force-dynamic";
const pageSize = 40;
const path = "/reproduction/registre";

export default async function RegistreSaillies({ searchParams }: {
  searchParams: Promise<{ animal?: string; acte?: string; page?: string; type?: string; q?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const animal = typeof params.animal === "string" ? params.animal.trim() : "";
  const acte = typeof params.acte === "string" ? params.acte.trim() : "";
  const type = params.type === "IA" || params.type === "NATURELLE" ? params.type : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const origin = breedingRegistryOrigin(animal, params.returnTo);
  const requestedPage = Number(params.page);
  const animalWhere: Prisma.AnimalWhereInput = {
    ...(animal ? { nutrav: animal } : {}),
    ...(q ? { OR: [{ nutrav: { contains: q } }, { nobovi: { contains: q } }, { nunati: { contains: q } }] } : {}),
  };
  const where: Prisma.SaillieWhereInput = {
    ...(animal || q ? { animal: animalWhere } : {}),
    ...(acte ? { id: acte } : {}),
    ...(type ? { type } : {}),
  };
  const count = await prisma.saillie.count({ where });
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(lastPage, Math.max(1, requestedPage)) : 1;
  const entries = await prisma.saillie.findMany({
    where,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true, date: true, updatedAt: true, type: true, estimation: true, taureauId: true,
      animal: { select: { nutrav: true, nobovi: true } },
      taureau: { select: { nopere: true, nupere: true } },
      gestation: { select: { dateEcho: true, dateVelagePrevue: true, resultatEcho: true, velage: { select: { id: true } } } },
    },
  });
  const pageHref = (nextPage: number, nextType = type) => breedingRegistryHref(origin, {
    ...(animal ? { animal } : {}), ...(acte ? { acte } : {}), ...(nextType ? { type: nextType } : {}),
    ...(q ? { q } : {}), ...(nextPage > 1 ? { page: String(nextPage) } : {}),
  });
  const chip = (active: boolean) => `inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-semibold ${active ? "border-green-800 bg-green-800 text-white" : "border-gray-200 bg-white text-gray-800"}`;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 pb-24">
      <Link href={origin ?? "/reproduction"}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-green-800">
        <ArrowLeft size={18} /> {origin ? "Retour à la fiche" : "Retour à la reproduction"}
      </Link>
      <header>
        <h1 className="text-xl font-bold text-green-950 sm:text-2xl">Registre des saillies et inséminations</h1>
        <p className="text-sm text-gray-600">{animal ? `Animal ${animal} · ` : ""}{count} acte{count === 1 ? "" : "s"}</p>
      </header>
      {animal && <div className="flex flex-wrap gap-2">
        {acte && <Link href={breedingRegistryHref(origin, { animal })} className={chip(false)}>Voir tous ses actes</Link>}
        <Link href={breedingRegistryHref(origin)} className={chip(false)}>Voir tout le troupeau</Link>
      </div>}
      {!acte && <>
        <nav aria-label="Filtrer les actes" className="flex flex-wrap gap-2">
          <Link href={pageHref(1, "")} className={chip(!type)} aria-current={!type ? "page" : undefined}>Tous</Link>
          <Link href={pageHref(1, "IA")} className={chip(type === "IA")} aria-current={type === "IA" ? "page" : undefined}>Inséminations</Link>
          <Link href={pageHref(1, "NATURELLE")} className={chip(type === "NATURELLE")} aria-current={type === "NATURELLE" ? "page" : undefined}>Saillies naturelles</Link>
        </nav>
        {!animal && <form action={path} method="get" className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-2">
          {type && <input type="hidden" name="type" value={type} />}
          {origin && <input type="hidden" name="returnTo" value={origin} />}
          <input type="search" name="q" aria-label="Rechercher une vache" defaultValue={q} placeholder="N° ou nom de la vache" maxLength={100}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-200 px-3 text-base" />
          <button type="submit" className="flex min-h-11 items-center gap-2 rounded-xl bg-green-800 px-3 text-sm font-bold text-white"><Search size={16}/> Rechercher</button>
        </form>}
      </>}
      {entries.length === 0 ? <p className="rounded-xl border bg-white p-4 text-sm text-gray-600">Aucun acte correspondant.</p> : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white px-3">
          {entries.map(entry => (
            <li key={entry.id} className="p-3">
              <div className="flex flex-wrap justify-between gap-x-3">
                <Link href={`/troupeau/${encodeURIComponent(entry.animal.nutrav)}`} className="font-bold text-green-900 underline">
                  {[entry.animal.nutrav, entry.animal.nobovi].filter(Boolean).join(" · ")}
                </Link>
                <time dateTime={entry.date.toISOString()} className="text-sm font-semibold text-gray-700">{formatDate(entry.date)}</time>
              </div>
              <p className="mt-1 text-sm text-gray-700">
                {[entry.type === "IA" ? "Insémination" : entry.type === "NATURELLE" ? "Saillie naturelle" : entry.type,
                  entry.taureau?.nopere ?? entry.taureau?.nupere, entry.estimation ? "Date estimée" : null].filter(Boolean).join(" · ")}
              </p>
              {entry.gestation?.resultatEcho && <p className="mt-1 text-xs text-gray-600">Échographie : {entry.gestation.resultatEcho === "PLEINE" ? "Pleine" : entry.gestation.resultatEcho === "VIDE" ? "Vide" : entry.gestation.resultatEcho}</p>}
              <BreedingRecordActions key={entry.updatedAt.toISOString()} id={entry.id} type={entry.type} date={entry.date.toISOString().slice(0,10)} version={entry.updatedAt.toISOString()}
                bullId={entry.taureauId} bullName={entry.taureau?.nopere ?? entry.taureau?.nupere ?? null}
                linkedCalving={Boolean(entry.gestation?.velage)} dateLocked={Boolean(entry.gestation?.dateEcho || entry.gestation?.dateVelagePrevue || entry.estimation)} />
            </li>
          ))}
        </ul>
      )}
      {lastPage > 1 && <nav aria-label="Pages du registre" className="flex items-center justify-center gap-3 text-sm">
        {page > 1 && <Link href={pageHref(page - 1)} className={chip(false)} aria-label="Précédente"><ChevronLeft size={18}/></Link>}
        <span>Page {page} sur {lastPage}</span>
        {page < lastPage && <Link href={pageHref(page + 1)} className={chip(false)} aria-label="Suivante"><ChevronRight size={18}/></Link>}
      </nav>}
    </main>
  );
}
