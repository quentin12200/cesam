import Link from "next/link";
import { Children, type ComponentType, type ReactNode } from "react";
import { ChevronRight, CircleCheck } from "lucide-react";

// Briques de la page « Ma journée ».
// Ton volontairement calme : pas de rouge d'alarme, des verbes d'action,
// et toujours un seul geste clair par carte.

type Icon = ComponentType<{ size?: number; className?: string }>;
export type JourneeTon = "attention" | "doux" | "info";

const TONS: Record<JourneeTon, { bar: string; bulle: string }> = {
  attention: { bar: "border-l-amber-400", bulle: "bg-amber-100 text-amber-800" },
  doux: { bar: "border-l-sky-300", bulle: "bg-sky-100 text-sky-800" },
  info: { bar: "border-l-green-300", bulle: "bg-green-100 text-green-800" },
};

export function JourneeSection({
  id,
  titre,
  icon: Icon,
  sousTitre,
  messageVide,
  children,
}: {
  id: string;
  titre: string;
  icon: Icon;
  sousTitre?: string;
  messageVide: string;
  children?: ReactNode;
}) {
  // Les conditions fausses ({x && <Carte />}) disparaissent ; s'il ne reste rien, message rassurant.
  const items = Children.toArray(children);
  return (
    <section data-layout-section={id} data-layout-label={titre} className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
          <Icon size={18} className="text-green-700" />
          {titre}
        </h2>
        {sousTitre && <p className="text-xs text-gray-500">{sousTitre}</p>}
      </div>
      {items.length === 0 ? (
        <p className="flex min-h-14 items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-900">
          <CircleCheck size={20} className="shrink-0 text-green-600" />
          {messageVide}
        </p>
      ) : (
        <div className="space-y-2">{items}</div>
      )}
    </section>
  );
}

export function JourneeCarte({
  icon: Icon,
  titre,
  nombre,
  detail,
  href,
  action = "Voir",
  ton = "doux",
  ligne = false,
  children,
}: {
  icon: Icon;
  titre: string;
  nombre?: number;
  detail?: ReactNode;
  href?: string;
  action?: string;
  ton?: JourneeTon;
  ligne?: boolean;
  children?: ReactNode;
}) {
  if (ligne && href && !children) {
    return (
      <Link href={href} className="flex min-h-11 items-center gap-2 px-3 py-2 text-[#193e33] transition hover:bg-[#f5f6f1] sm:px-4">
        <Icon size={16} className="shrink-0" />
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {titre}
          {detail && <span className="block text-xs font-normal text-[#4d655b]">{detail}</span>}
        </span>
        {nombre !== undefined && <span className="text-sm font-semibold tabular-nums">{nombre}</span>}
        <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
      </Link>
    );
  }

  const style = TONS[ton];
  const corps = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style.bulle}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-gray-900">
          {titre}
          {nombre !== undefined && <span className="ml-1.5 font-semibold tabular-nums text-gray-500">· {nombre}</span>}
        </p>
        {detail && <div className="line-clamp-2 text-xs text-gray-600">{detail}</div>}
        {children}
      </div>
    </>
  );
  const cadre = `flex min-h-16 items-center gap-3 rounded-2xl border border-l-4 border-gray-100 bg-white px-3 py-2.5 shadow-sm ${style.bar}`;

  // Carte simple : toute la carte est cliquable, cible large au doigt.
  if (href && !children) {
    return (
      <Link href={href} className={`${cadre} transition hover:bg-gray-50 active:scale-[0.99]`}>
        {corps}
        <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-green-800">
          {action}
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </Link>
    );
  }

  return (
    <article className={cadre}>
      {corps}
      {href && (
        <Link href={href} className="flex min-h-11 shrink-0 items-center gap-0.5 rounded-xl px-2 text-sm font-semibold text-green-800 hover:bg-green-50">
          {action}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}
