import { notFound } from "next/navigation";
import { getWeighingSessionHistoryDetail } from "@/lib/weighing-session-history";
import { WeighingSessionError } from "@/lib/weighing-sessions";
import SessionDetailClient from "./SessionDetailClient";
import { safeReturnTo } from "@/lib/origin-navigation";

export const dynamic = "force-dynamic";

export default async function WeighingSessionDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{returnTo?:string}> }) {
  try {
    const { id } = await params;
    const session = await getWeighingSessionHistoryDetail(id);
    const returnTo = safeReturnTo((await searchParams).returnTo ?? null);
    return <SessionDetailClient initialSession={session} returnTo={returnTo ?? undefined} />;
  } catch (error) {
    if (error instanceof WeighingSessionError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}
