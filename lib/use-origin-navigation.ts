"use client";

import { useEffect, useState } from "react";
import { auditSuccessTarget, isFatherAuditReturnTo } from "@/lib/father-audit-navigation";
import { usePathname, useRouter } from "next/navigation";
import {
  ORIGIN_CONFIRMATION_KEY,
  SCROLL_RESTORE_KEY,
  safeReturnTo,
  withReturnTo,
} from "@/lib/origin-navigation";

export function useOriginNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const [currentUrl, setCurrentUrl] = useState(pathname);
  const [returnTo, setReturnTo] = useState<string | null>(null);

  useEffect(() => {
    setCurrentUrl(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    setReturnTo(safeReturnTo(new URLSearchParams(window.location.search).get("returnTo")));
  });

  function markScrollRestoration() {
    window.sessionStorage.setItem(SCROLL_RESTORE_KEY, "1");
  }

  function hrefWithOrigin(href: string) {
    return withReturnTo(href, currentUrl);
  }

  function closeToOrigin(fallback?: string) {
    const target = safeReturnTo(new URLSearchParams(window.location.search).get("returnTo")) ?? fallback ?? null;
    if (!target) return false;
    markScrollRestoration();
    if (isFatherAuditReturnTo(target)) window.location.replace(target);
    else router.push(target);
    return true;
  }

  function completeToOrigin(message: string, fallback?: string) {
    const params = new URLSearchParams(window.location.search);
    const origin = safeReturnTo(params.get("returnTo"));
    const target = auditSuccessTarget(origin, params.get("successReturnTo")) ?? origin ?? fallback ?? null;
    if (!target) return false;
    window.sessionStorage.setItem(ORIGIN_CONFIRMATION_KEY, message);
    markScrollRestoration();
    // A completed audit edit must not remain in the browser's back history.
    if (isFatherAuditReturnTo(origin)) window.location.replace(target);
    else window.location.assign(target);
    return true;
  }

  return {
    currentUrl,
    returnTo,
    hrefWithOrigin,
    closeToOrigin,
    completeToOrigin,
  };
}
