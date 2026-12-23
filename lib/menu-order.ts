export type MenuOrder = { groups: string[]; links: Record<string, string[]> };
type Group = { title: string; links: { href: string }[] };

function reconcile(saved: unknown, defaults: string[]): string[] {
  const valid = Array.isArray(saved)
    ? [...new Set(saved.filter((item): item is string => typeof item === "string" && defaults.includes(item)))]
    : [];
  return [...valid, ...defaults.filter(item => !valid.includes(item))];
}

export function normalizeMenuOrder(groups: Group[], saved: unknown): MenuOrder {
  const value = saved && typeof saved === "object" ? saved as Partial<MenuOrder> : {};
  return {
    groups: reconcile(value.groups, groups.map(group => group.title)),
    links: Object.fromEntries(groups.map(group => [
      group.title, reconcile(value.links?.[group.title], group.links.map(link => link.href)),
    ])),
  };
}

export function moveMenuItem(items: string[], from: string, to: string): string[] {
  const start = items.indexOf(from), end = items.indexOf(to);
  if (start < 0 || end < 0 || start === end) return items;
  const next = [...items];
  next.splice(start, 1);
  next.splice(end, 0, from);
  return next;
}
