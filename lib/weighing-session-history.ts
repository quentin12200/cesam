import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.ts";
import { calculateGmqKgPerDay, type FieldSessionEntry } from "./field-weighing.ts";
import { getWeighingSession, type WeighingSessionStatus } from "./weighing-sessions.ts";
import { parsePriceGroups, type PriceGroup } from "./price-simulation.ts";

export type WeighingSessionIndicators = {
  count: number;
  males: number;
  females: number;
  averageWeight: number | null;
  averageGmq: number | null;
};

export type WeighingSessionHistoryItem = WeighingSessionIndicators & {
  id: string;
  startedAt: string;
  endedAt: string | null;
  status: WeighingSessionStatus;
  hasSimulation: boolean;
  weighingDates: string[];
};

export type WeighingSessionHistoryDetail = WeighingSessionHistoryItem & {
  entries: FieldSessionEntry[];
  priceGroups: PriceGroup[];
  selectionData: unknown;
  simulationData: unknown;
};

export const WEIGHING_SESSION_FILTERS: Array<{ label: string; status?: WeighingSessionStatus }> = [
  { label: "Toutes" },
  { label: "En cours", status: "ACTIVE" },
  { label: "Terminées", status: "FINISHED" },
  { label: "Abandonnées", status: "ABANDONED" },
];

export function sortWeighingSessionsNewestFirst<T extends { startedAt: string; id: string }>(items: T[]): T[] {
  return [...items].sort((left, right) =>
    new Date(right.startedAt).getTime() - new Date(left.startedAt).getTime() || right.id.localeCompare(left.id),
  );
}

export function calculateWeighingSessionIndicators(
  entries: Array<Pick<FieldSessionEntry, "sexe" | "poids" | "gmq">>,
): WeighingSessionIndicators {
  const availableGmqs = entries.flatMap((entry) => entry.gmq === null ? [] : [entry.gmq]);
  return {
    count: entries.length,
    males: entries.filter((entry) => entry.sexe === "M").length,
    females: entries.filter((entry) => entry.sexe === "F").length,
    averageWeight: entries.length === 0
      ? null
      : Math.round(entries.reduce((total, entry) => total + entry.poids, 0) / entries.length),
    averageGmq: availableGmqs.length === 0
      ? null
      : Math.round((availableGmqs.reduce((total, gmq) => total + gmq, 0) / availableGmqs.length) * 10) / 10,
  };
}

function selectedIds(selectionData: unknown, fallbackIds: string[]): Set<string> {
  if (!selectionData || typeof selectionData !== "object") return new Set(fallbackIds);
  const value = (selectionData as { selectedPeseeIds?: unknown }).selectedPeseeIds;
  if (!Array.isArray(value)) return new Set(fallbackIds);
  return new Set(value.filter((id): id is string => typeof id === "string"));
}

async function fieldEntriesForSession(
  session: Awaited<ReturnType<typeof getWeighingSession>>,
): Promise<FieldSessionEntry[]> {
  const selected = selectedIds(session.selectionData, session.pesees.map((pesee) => pesee.id));
  return Promise.all(session.pesees.map(async (pesee) => {
    const previous = await prisma.pesee.findFirst({
      where: {
        animalId: pesee.animalId,
        createdAt: { lt: session.startedAt },
        id: { not: pesee.id },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: { poids: true, date: true },
    });
    return {
      id: pesee.id,
      animalId: pesee.animalId,
      nutrav: pesee.animal.nutrav,
      mereNutrav: pesee.animal.mere?.nutrav ?? null,
      birthDate: pesee.animal.danais.toISOString(),
      sexe: pesee.animal.sexbov === "M" ? "M" : "F",
      poids: pesee.poids,
      gmq: calculateGmqKgPerDay(pesee.poids, pesee.date, previous),
      selected: selected.has(pesee.id),
    };
  }));
}

export function parseHistoryPriceGroups(simulationData: unknown): PriceGroup[] {
  if (!simulationData || typeof simulationData !== "object") return [];
  return parsePriceGroups(JSON.stringify((simulationData as { priceGroups?: unknown }).priceGroups ?? []));
}

export async function getWeighingSessionHistoryDetail(
  id: string,
): Promise<WeighingSessionHistoryDetail> {
  const session = await getWeighingSession(id);
  const entries = await fieldEntriesForSession(session);
  const priceGroups = parseHistoryPriceGroups(session.simulationData);
  return {
    id: session.id,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    status: session.status,
    hasSimulation: priceGroups.length > 0,
    weighingDates: [...new Set(session.pesees.map((pesee) => weighingHistoryDay(pesee.date)))].sort(),
    entries,
    priceGroups,
    selectionData: session.selectionData,
    simulationData: session.simulationData,
    ...calculateWeighingSessionIndicators(entries),
  };
}

const parisDayFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
});

export function weighingHistoryDay(date: Date): string {
  return parisDayFormatter.format(date);
}

export function normalizeWeighingHistoryDate(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const day = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value ? value : "";
}

/** Civil day in France, including the 23/25-hour days at DST transitions. */
export function weighingHistoryDayRange(value: unknown): { gte: Date; lt: Date } | undefined {
  const valid = normalizeWeighingHistoryDate(value);
  if (!valid) return undefined;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Paris", timeZoneName: "longOffset",
  });
  const midnight = (utcDay: Date) => {
    const offset = formatter.formatToParts(utcDay).find((part) => part.type === "timeZoneName")?.value;
    const match = offset?.match(/^GMT([+-])(\d{2}):(\d{2})$/);
    const minutes = match ? (Number(match[2]) * 60 + Number(match[3])) * (match[1] === "-" ? -1 : 1) : 0;
    return new Date(utcDay.getTime() - minutes * 60_000);
  };
  const day = new Date(valid + "T00:00:00.000Z");
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate() + 1);
  return { gte: midnight(day), lt: midnight(next) };
}

function weighingHistoryAnimalWhere(query: string): Prisma.AnimalWhereInput {
  const q = query.trim().slice(0, 100);
  return q ? {
    OR: [
      { nutrav: { contains: q } },
      { nobovi: { contains: q } },
      { nunati: { contains: q } },
      { numeroNational: { contains: q } },
    ],
  } : {};
}

export function buildWeighingSessionHistoryWhere(input: {
  status?: WeighingSessionStatus; query?: string; date?: string;
}): Prisma.WeighingSessionWhereInput {
  const where: Prisma.WeighingSessionWhereInput = input.status ? { status: input.status } : {};
  const animal = input.query?.trim() ? { animal: weighingHistoryAnimalWhere(input.query) } : {};
  const date = weighingHistoryDayRange(input.date);
  if (date) {
    // When filtering a backdated weighing, match the animal and the date on the
    // same recorded weighing. Sessions started on that date also remain findable.
    where.OR = [
      { startedAt: date, ...(input.query?.trim() ? { pesees: { some: animal } } : {}) },
      { pesees: { some: { date, ...animal } } },
    ];
  } else if (input.query?.trim()) where.pesees = { some: animal };
  return where;
}

export async function getWeighingSessionHistory(input: {
  page: number;
  limit: number;
  status?: WeighingSessionStatus;
  query?: string;
  date?: string;
}) {
  const where = buildWeighingSessionHistoryWhere(input);
  const [sessions, total] = await Promise.all([
    prisma.weighingSession.findMany({
      where,
      orderBy: [{ startedAt: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      select: { id: true },
    }),
    prisma.weighingSession.count({ where }),
  ]);
  const items = sortWeighingSessionsNewestFirst(
    await Promise.all(sessions.map(({ id }) => getWeighingSessionHistoryDetail(id))),
  );
  return { items, total, page: input.page, limit: input.limit };
}

/** Read historical, unlinked weights without inventing or creating sessions. */
export async function getUnlinkedWeighingHistory(input: {
  page: number; limit: number; query?: string; date?: string;
}) {
  const range = weighingHistoryDayRange(input.date);
  const records = await prisma.pesee.findMany({
    where: {
      weighingSessionId: null,
      ...(range ? { date: range } : {}),
      ...(input.query?.trim() ? { animal: weighingHistoryAnimalWhere(input.query) } : {}),
    },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    select: {
      id: true, date: true, poids: true,
      animal: { select: { nutrav: true, nobovi: true, sexbov: true } },
    },
  });
  const byDay = new Map<string, typeof records>();
  for (const record of records) {
    const day = weighingHistoryDay(record.date);
    const group = byDay.get(day);
    if (group) group.push(record);
    else byDay.set(day, [record]);
  }
  const groups = [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a));
  const items = groups.slice((input.page - 1) * input.limit, input.page * input.limit)
    .map(([day, rows]) => ({ day, rows: rows.sort((a, b) => a.animal.nutrav.localeCompare(b.animal.nutrav, "fr", { numeric: true })) }));
  return { items, total: groups.length, page: input.page, limit: input.limit };
}

export function statusLabel(status: WeighingSessionStatus): string {
  if (status === "ACTIVE") return "En cours";
  if (status === "FINISHED") return "Terminée";
  return "Abandonnée";
}

export function isHistorySessionReadOnly(status: WeighingSessionStatus): boolean {
  return status !== "ACTIVE";
}
