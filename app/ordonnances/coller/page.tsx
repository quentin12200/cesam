"use client";

import CollerOrdonnance from "@/components/ordonnances/CollerOrdonnance";
import { useOriginNavigation } from "@/lib/use-origin-navigation";

export default function CollerOrdonnancePage() {
  const { closeToOrigin, returnTo } = useOriginNavigation();
  return <div className="mx-auto max-w-2xl px-3 pb-24 pt-4 sm:px-4">
    <CollerOrdonnance onCancel={() => closeToOrigin("/ordonnances")} retour={returnTo} />
  </div>;
}
