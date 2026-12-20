"use client";

import { useEffect } from "react";

export default function OuvrirHistoriquePesees() {
  useEffect(() => {
    function ouvrir() {
      const ancre = window.location.hash;
      if (ancre !== "#historique-pesees" && ancre !== "#pesees") return;
      const cible = document.getElementById(ancre.slice(1));
      const volet = cible?.closest("details");
      if (volet && !volet.open) {
        volet.open = true;
        cible?.scrollIntoView({block:"start"});
      }
    }
    ouvrir();
    window.addEventListener("hashchange", ouvrir);
    return () => window.removeEventListener("hashchange", ouvrir);
  }, []);
  return null;
}
