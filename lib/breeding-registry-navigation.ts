import { safeReturnTo } from "./origin-navigation.ts";

// The cow we came from is independent of the currently displayed animal filter.
export function breedingRegistryOrigin(animal: string, requested: unknown): string | null {
  const safe = typeof requested === "string" ? safeReturnTo(requested) : null;
  if (safe && /^\/troupeau\/[^/?#]+(?:[?#]|$)/.test(safe)) return safe;
  return animal ? `/troupeau/${encodeURIComponent(animal)}#titre-frise` : null;
}

export function breedingRegistryHref(origin: string | null, filters: Record<string, string> = {}): string {
  const query = new URLSearchParams(filters);
  if (origin) query.set("returnTo", origin);
  return "/reproduction/registre" + (query.size ? "?" + query : "");
}
