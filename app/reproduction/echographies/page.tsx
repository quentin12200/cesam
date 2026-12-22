import EchoHistoryClient from "./EchoHistoryClient";
import { parseEchoHistoryPreset } from "@/lib/echo-history-navigation";

export default async function EchoHistoryPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[]; animal?: string | string[]; returnTo?: string | string[] }>;
}) {
  const params = await searchParams;
  const preset = parseEchoHistoryPreset(
    typeof params.date === "string" ? params.date : null,
    typeof params.animal === "string" ? params.animal : null,
    typeof params.returnTo === "string" ? params.returnTo : null,
  );
  return <EchoHistoryClient key={JSON.stringify(preset)} preset={preset} />;
}
