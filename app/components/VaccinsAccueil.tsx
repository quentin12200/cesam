"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lienFocusVaccin } from "@/lib/vaccine-home-focus.mjs";
import { ChevronLeft, ChevronRight, Grip, Settings2, Syringe, X } from "lucide-react";
import { echeanceVisible, lireDecisionsVaccinales } from "@/lib/vaccine-agenda-decisions";
import { resumerVaccinsAccueil, type ActionVaccinAccueil, type LigneVaccinAccueil } from "@/lib/vaccine-home-summary";

const stockage = "cesam.accueil.vaccins.masques.v1";
const stockageNoms = "cesam.accueil.vaccins.noms-courts.v1";
const longueurNomCourt = 20;
const stockageDisposition = "cesam.accueil.vaccins.disposition.v1";
const categories = ["Adultes", "Veaux", "À classer"] as const;
type GroupeVaccins = typeof categories[number];
type Disposition = { ordre: string[]; groupes: Record<string, GroupeVaccins> };

function groupeParDefaut(nom: string): GroupeVaccins {
  if (/bultavo|cryptium|rotavec/i.test(nom)) return "Adultes";
  if (/hepizovac|bovigrip|nasalgen|intranasal/i.test(nom)) return "Veaux";
  return "À classer";
}

function ordreParDefaut(nom: string) {
  const motifs = [/bultavo/i, /cryptium/i, /rotavec/i, /bovigrip/i, /hepizovac/i, /nasalgen/i, /intranasal/i];
  const i = motifs.findIndex(m => m.test(nom));
  return i === -1 ? motifs.length : i;
}

function estGroupe(groupe: unknown): groupe is GroupeVaccins {
  return typeof groupe === "string" && categories.some(c => c === groupe);
}

function nomCourtParDefaut(nom: string): string {
  if (/^hepizovac\b/i.test(nom)) return "MHE";
  if (/^rotavec\b/i.test(nom)) return "Rotavec";
  if (/^bovilis\s+bovigrip\b/i.test(nom)) return "Bovigrip";
  if (/^bultavo\s+3\b/i.test(nom)) return "Bultavo 3";
  if (/^bovilis\s+cryptium\b/i.test(nom)) return "Cryptium";
  if (/^bovilis\s+intranasal\b/i.test(nom)) return "Intra RSP";
  return nom;
}

function delai(jours: number): string {
  if (jours === 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours} jours`;
}

function urgence(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return 0;
  if (l.type === "RAPPEL_RETARD") return 1;
  if (l.type === "RAPPEL" && l.jours <= 3) return 2;
  if (l.type === "RAPPEL") return 3;
  return 4;
}

function etiquette(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return "Fin de fenêtre d’ici 3 jours";
  if (l.type === "RAPPEL_RETARD") return "En retard · à vérifier";
  if (l.type === "RAPPEL") return `Rappel ${delai(l.jours)}`;
  return l.nombre === 1 ? "Prêt à vacciner" : "Prêts à vacciner";
}

function rangAccueil(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE" && l.jours === 0) return 0;
  if (l.type === "RAPPEL" && l.jours === 0) return 1;
  if (l.type === "RAPPEL_RETARD") return 2;
  if (l.type === "FIN_PROCHE") return 3;
  if (l.type === "RAPPEL" && l.jours <= 3) return 4;
  if (l.type === "RAPPEL") return 5;
  return 6;
}

function monogramme(nom: string, court: string): string {
  if (/^hepizovac\b/i.test(nom)) return "MHE";
  if (/^rotavec\b/i.test(nom)) return "RV";
  if (/^bovilis\s+bovigrip\b/i.test(nom)) return "BG";
  if (/^bultavo\s+3\b/i.test(nom)) return "FCO3";
  if (/^bovilis\s+cryptium\b/i.test(nom)) return "CR";
  if (/^bovilis\s+intranasal\b/i.test(nom)) return "RSP";
  return court.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase();
}

function delaiCourt(jours: number) {
  if (jours === 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours} j`;
}

function nombreDetail(l: LigneVaccinAccueil) {
  return l.type === "FIN_PROCHE" ? l.proches : l.nombre;
}

const styles = [
  "border-[#efb8a2] bg-[#fff3eb] text-[#913c21]",
  "border-[#edc4a4] bg-[#fff5e9] text-[#884a26]",
  "border-[#e8d39e] bg-[#fff9e9] text-[#835d1c]",
  "border-[#c9d8e6] bg-[#f0f6fb] text-[#315d7b]",
  "border-[#c9dfce] bg-[#eff7ef] text-[#275a43]",
];

export default function VaccinsAccueil({ actions, aujourdHui, lireDecisions, lienDirect = false }: {
  actions: ActionVaccinAccueil[];
  aujourdHui: string;
  lireDecisions: boolean;
  lienDirect?: boolean;
}) {
  const router = useRouter();
  const [decisions, setDecisions] = useState<Record<string, string> | null>(null);
  const [masques, setMasques] = useState<string[]>([]);
  const [nomsCourts, setNomsCourts] = useState<Record<string, string>>({});
  const [personnaliser, setPersonnaliser] = useState(false);
  const [organiser, setOrganiser] = useState(false);
  const [disposition, setDisposition] = useState<Disposition>({ ordre: [], groupes: {} });
  const [glisse, setGlisse] = useState<string | null>(null);
  const [survol, setSurvol] = useState<string | null>(null);
  const glisseRef = useRef<{nom:string; x:number; y:number; bouge:boolean} | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);
  const detailsId = useId();
  const detailsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const sauvegarde: unknown = JSON.parse(localStorage.getItem(stockage) ?? "[]");
      if (Array.isArray(sauvegarde)) setMasques(sauvegarde.filter((v): v is string => typeof v === "string"));
    } catch {
      // Un stockage indisponible laisse les vaccins visibles.
    }
    try {
      const sauvegarde: unknown = JSON.parse(localStorage.getItem(stockageNoms) ?? "{}");
      if (sauvegarde && typeof sauvegarde === "object" && !Array.isArray(sauvegarde)) {
        const noms = Object.entries(sauvegarde)
          .filter((entree): entree is [string, string] => typeof entree[1] === "string")
          .map(([nom, court]) => [nom, court.slice(0, longueurNomCourt)]);
        setNomsCourts(Object.fromEntries(noms));
      }
    } catch {
      // Les noms courts par défaut restent disponibles.
    }
    try {
      const sauvegarde = JSON.parse(localStorage.getItem(stockageDisposition) ?? "{}");
      const ordre: string[] = Array.isArray(sauvegarde.ordre) ? sauvegarde.ordre.filter((v: unknown): v is string => typeof v === "string") : [];
      const groupes: Record<string, GroupeVaccins> = {};
      if (sauvegarde.groupes && typeof sauvegarde.groupes === "object") {
        for (const [nom, groupe] of Object.entries(sauvegarde.groupes)) if (estGroupe(groupe)) groupes[nom] = groupe;
      }
      setDisposition({ ordre, groupes });
    } catch { /* classement par défaut */ }
    setCharge(true);
  }, []);
  useEffect(() => {
    if (ouvert) detailsRef.current?.scrollIntoView({ block: "nearest" });
  }, [ouvert]);
  useEffect(() => {
    if (!lireDecisions) return;
    function actualiser() {
      try { setDecisions(lireDecisionsVaccinales()); }
      catch { setDecisions(null); }
    }
    actualiser();
    window.addEventListener("focus", actualiser);
    window.addEventListener("storage", actualiser);
    window.addEventListener("pageshow", actualiser);
    window.addEventListener("cesam:vaccins:annulations-change",actualiser);
    return () => {
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("pageshow", actualiser);
      window.removeEventListener("cesam:vaccins:annulations-change",actualiser);
    };
  }, [lireDecisions]);

  function changer(nom: string) {
    const suivant = masques.includes(nom) ? masques.filter((v) => v !== nom) : [...masques, nom];
    setMasques(suivant);
    try { localStorage.setItem(stockage, JSON.stringify(suivant)); } catch {}
    if (ouvert === nom) setOuvert(null);
  }
  function toutAfficher() {
    setMasques([]);
    try { localStorage.removeItem(stockage); } catch {}
  }

  function modifierNom(nom: string, valeur: string) {
    const suivants = { ...nomsCourts };
    if (valeur) suivants[nom] = valeur;
    else delete suivants[nom];
    setNomsCourts(suivants);
    try { localStorage.setItem(stockageNoms, JSON.stringify(suivants)); } catch {}
  }

  function sauverDisposition(suivante: Disposition) {
    setDisposition(suivante);
    try { localStorage.setItem(stockageDisposition, JSON.stringify(suivante)); } catch {}
  }

  if (!charge || (lireDecisions && !decisions)) return null;
  const lignes = resumerVaccinsAccueil(actions, aujourdHui, decisions ?? {});
  if (!lignes.length) return null;
  const groupes = new Map<string, LigneVaccinAccueil[]>();
  for (const ligne of lignes) {
    const groupe = groupes.get(ligne.vaccin) ?? [];
    groupe.push(ligne);
    groupes.set(ligne.vaccin, groupe);
  }
  const vaccins = Array.from(groupes, ([nom, details]) => ({
    nom,
    court: nomsCourts[nom]?.trim() || nomCourtParDefaut(nom),
    groupe: disposition.groupes[nom] ?? groupeParDefaut(nom),
    details: details.sort((a, b) => rangAccueil(a) - rangAccueil(b) || a.jours - b.jours),
  })).sort((a, b) => {
    const ia = disposition.ordre.indexOf(a.nom), ib = disposition.ordre.indexOf(b.nom);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib);
    return ordreParDefaut(a.nom) - ordreParDefaut(b.nom) || a.court.localeCompare(b.court, "fr");
  });
  const visibles = vaccins.filter(({ nom }) => !masques.includes(nom));
  const caches = vaccins.length - visibles.length;
  const selection = visibles.find(({ nom }) => nom === ouvert);

  function deplacer(nom: string, groupe: GroupeVaccins, cible?: string, apres = false) {
    if (nom === cible) return;
    const ordre = Array.from(new Set([...disposition.ordre, ...vaccins.map(v => v.nom)])).filter(n => n !== nom);
    const membres = ordre.filter(n => (disposition.groupes[n] ?? groupeParDefaut(n)) === groupe);
    const dernier = membres.at(-1);
    const index = cible && ordre.includes(cible) ? ordre.indexOf(cible) + (apres ? 1 : 0) : dernier ? ordre.indexOf(dernier) + 1 : ordre.length;
    ordre.splice(index, 0, nom);
    sauverDisposition({ ordre, groupes: { ...disposition.groupes, [nom]: groupe } });
  }

  function debutGlisse(e: ReactPointerEvent<HTMLButtonElement>, nom: string) {
    if (!organiser || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    glisseRef.current = { nom, x: e.clientX, y: e.clientY, bouge: false };
  }

  function cibleGlisse(e: ReactPointerEvent<HTMLButtonElement>) {
    const element = document.elementFromPoint(e.clientX, e.clientY);
    const zone = element?.closest<HTMLElement>("[data-vaccin-groupe]")?.dataset.vaccinGroupe;
    const cible = element?.closest<HTMLElement>("[data-vaccin-position]")?.dataset.vaccinPosition;
    return { zone, cible };
  }

  function pendantGlisse(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = glisseRef.current;
    if (!d) return;
    if (!d.bouge && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    d.bouge = true;
    setGlisse(d.nom);
    const { zone, cible } = cibleGlisse(e);
    setSurvol(cible ?? zone ?? null);
  }

  function finGlisse(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = glisseRef.current;
    if (d?.bouge) {
      const { zone, cible } = cibleGlisse(e);
      if (estGroupe(zone)) {
        const membres = visibles.filter(v => v.groupe === zone);
        const source = membres.findIndex(v => v.nom === d.nom);
        const destination = membres.findIndex(v => v.nom === cible);
        deplacer(d.nom, zone, cible, source >= 0 && destination > source);
      }
    }
    annulerGlisse();
  }

  function annulerGlisse() {
    glisseRef.current = null;
    setGlisse(null);
    setSurvol(null);
  }

  return (
    <section aria-label="Vaccins à faire" className="px-3 pb-3 sm:px-4">
      <div className="flex min-h-12 items-center justify-between gap-2 text-[#193e33]">
        <h3 className="flex items-center gap-2 text-sm font-bold"><Syringe size={17} aria-hidden="true" /> Vaccins à faire</h3>
        <div className="flex items-center gap-1">
        <button type="button" onClick={() => { setOrganiser(!organiser); setPersonnaliser(false); setOuvert(null); }} aria-pressed={organiser} className={`inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold ${organiser ? "bg-[#275a43] text-white" : "hover:bg-[#eff3ef]"}`}>
          <Grip size={16} aria-hidden="true" /> {organiser ? "Terminé" : "Organiser"}
        </button>
        <button type="button" onClick={() => { setPersonnaliser(!personnaliser); setOrganiser(false); }} aria-expanded={personnaliser} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold hover:bg-[#eff3ef]">
          <Settings2 size={17} aria-hidden="true" /> Choisir{caches > 0 ? ` (${caches} masqué${caches > 1 ? "s" : ""})` : ""}
        </button>
        </div>
      </div>
      {personnaliser && (
        <div className="mb-3 rounded-2xl border border-[#d6e2d9] bg-[#f8faf7] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#193e33]">Afficher sur mon accueil</p>
            <button aria-label="Fermer la sélection" type="button" onClick={() => setPersonnaliser(false)} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[#eff3ef]"><X size={18} aria-hidden="true" /></button>
          </div>
          <div className="divide-y divide-[#e3ebe3]">
            {vaccins.map(({ nom, groupe }) => {
              const actif = !masques.includes(nom);
              return (
                <div key={nom} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,11rem)] sm:items-center sm:gap-3">
                  <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#193e33]">
                    <input type="checkbox" checked={actif} onChange={() => changer(nom)} className="size-4 shrink-0 accent-[#275a43]" />
                    <span className="min-w-0 break-words">{nom}</span>
                  </label>
                  <label className="flex min-w-0 items-center gap-2 text-xs text-[#52665a]">
                    <span className="shrink-0">Nom court</span>
                    <input
                      type="text"
                      aria-label={`Nom court pour ${nom}`}
                      value={nomsCourts[nom] ?? ""}
                      maxLength={longueurNomCourt}
                      placeholder={nomCourtParDefaut(nom)}
                      onChange={(event) => modifierNom(nom, event.target.value)}
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#d2dcd4] bg-white px-2 text-sm text-[#193e33]"
                    />
                  </label>
                  <label className="flex min-w-0 items-center gap-2 text-xs text-[#52665a] sm:col-span-2"><span>Groupe</span><select aria-label={`Groupe pour ${nom}`} value={groupe} onChange={event => { if (estGroupe(event.target.value)) deplacer(nom, event.target.value); }} className="min-h-9 rounded-lg border border-[#d2dcd4] bg-white px-2 text-xs text-[#193e33]">{categories.map(c => <option key={c}>{c}</option>)}</select></label>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[#52665a]">Choix, noms et groupes mémorisés sur cet appareil. Ce classement ne change pas les protocoles.</p>
          <button type="button" onClick={toutAfficher} className="min-h-11 text-xs font-semibold text-[#275a43] underline">Tout afficher</button>
        </div>
      )}
      {organiser && <p className="mb-2 rounded-lg bg-[#edf3ec] px-3 py-2 text-xs text-[#275a43]">Glisse les icônes ou utilise les flèches. Déplace-les aussi d’un groupe à l’autre.</p>}
      <div className="space-y-2">
      {categories.map(groupe => {
        const membres = visibles.filter(v => v.groupe === groupe);
        if (!membres.length && !organiser) return null;
        return <section key={groupe} data-vaccin-groupe={groupe} className={`rounded-xl ${organiser ? "border border-dashed p-2 " + (survol === groupe ? "border-[#275a43] bg-[#edf3ec]" : "border-[#c9d8cb]") : "border-t border-[#edf0eb] pt-2"}`}>
          <h4 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[.12em] text-[#52665a]">{groupe}</h4>
          <div className="grid gap-x-1 gap-y-1" style={{gridTemplateColumns:"repeat(auto-fill,minmax(74px,1fr))"}}>
            {membres.map(({ nom, court, details }, index) => {
          const prioritaire = details[0];
          const rang = rangAccueil(prioritaire);
          const critique = rang <= 2 || prioritaire.type === "FIN_PROCHE";
          const proche = rang >= 3 && rang <= 4;
          const active = ouvert === nom;
          const quantite = `${prioritaire.nombre} ${prioritaire.nombre === 1 ? "animal" : "animaux"}`;
          const statut = prioritaire.type === "FIN_PROCHE"
            ? `${prioritaire.proches} en fin de fenêtre d’ici 3 jours · première limite ${delai(prioritaire.jours)}`
            : etiquette(prioritaire);
          // La petite date concerne uniquement les animaux dont la fenêtre se termine ce jour-là.
          const finExacte = prioritaire.type === "FIN_PROCHE" ? new Set(actions.filter(a =>
            a.vaccin === nom && !a.sansDateLimite && !a.rappel && a.debut <= 0 && a.fin >= 0 &&
            a.fin === prioritaire.jours && echeanceVisible((decisions ?? {})[a.cle], aujourdHui)
          ).map(a => a.animalId)).size : 0;
          const courtStatut = prioritaire.type === "FIN_PROCHE"
            ? `${finExacte} fin ${delaiCourt(prioritaire.jours)}`
            : prioritaire.type === "RAPPEL_RETARD" ? "En retard · vérifier"
            : prioritaire.type === "RAPPEL" ? `Rappel ${delaiCourt(prioritaire.jours)}`
            : "Prêts";
          const badge = critique ? "bg-[#c51e2b] text-white" : proche ? "bg-[#ffb21a] text-[#3d2400]" : "bg-[#24845c] text-white";
          return (
            <div key={nom} data-vaccin-position={nom} className={`min-w-0 rounded-xl ${survol === nom && glisse !== nom ? "ring-2 ring-[#275a43] bg-[#edf3ec]" : ""} ${glisse === nom ? "opacity-50" : ""}`}>
            <button type="button" title={nom} aria-label={`${nom} · ${quantite} · ${statut}`}
              aria-expanded={lienDirect ? undefined : active} aria-controls={active ? detailsId : undefined}
              onClick={() => { if (!organiser) { if (lienDirect) router.push(lienFocusVaccin({type:prioritaire.type==="FIN_PROCHE"?"PRETS":prioritaire.type,vaccin:nom,jour:prioritaire.jours})); else setOuvert(active ? null : nom); } }}
              onPointerDown={e => debutGlisse(e, nom)} onPointerMove={pendantGlisse} onPointerUp={finGlisse} onPointerCancel={annulerGlisse}
              className={`group flex w-full min-w-0 flex-col items-center rounded-2xl px-1 pb-1.5 pt-1 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${organiser ? "touch-none cursor-grab active:cursor-grabbing" : active ? "bg-[#f0f3ee]" : "hover:bg-[#f7f8f5]"}`}>
              <span className={`relative mb-1 grid size-12 shrink-0 place-items-center rounded-[0.85rem] border text-base font-black tracking-[-0.06em] shadow-[0_3px_8px_rgba(27,54,43,.07)] transition group-hover:-translate-y-0.5 ${critique ? "border-[#fac9ca] bg-[#fee2e2] text-[#a51e29]" : proche ? "border-[#f9dd85] bg-[#fff4cc] text-[#945500]" : "border-[#dbe4d9] bg-[#edf2e9] text-[#275a43]"}`}>
                <span className={monogramme(nom, court).length >= 4 ? "text-sm" : ""}>{monogramme(nom, court)}</span>
                <span className={`absolute -right-2 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tracking-normal tabular-nums ring-2 ring-white ${badge}`}>{prioritaire.nombre}</span>
              </span>
              <span className="line-clamp-2 max-w-full break-words text-xs font-bold leading-tight text-[#193e33]">{court}</span>
              <span className={`mt-1 text-[10px] leading-tight ${critique ? "font-bold text-[#b91c2c]" : proche ? "font-semibold text-[#995500]" : "font-medium text-[#52665a]"}`}>{courtStatut}</span>
            </button>
            {lienDirect && !organiser && (details.length>1 || prioritaire.type==="FIN_PROCHE") && <button type="button" aria-expanded={active} aria-controls={active ? detailsId : undefined} onClick={()=>setOuvert(active?null:nom)} className="mx-auto block min-h-9 px-1 text-[10px] font-semibold text-[#275a43] underline">Détails</button>}
            {organiser && <div className="flex justify-center gap-2">
              <button type="button" aria-label={`Déplacer ${court} à gauche`} disabled={index === 0} onClick={() => deplacer(nom, groupe, membres[index - 1]?.nom)} className="grid size-9 place-items-center rounded-lg border border-[#dce4d9] text-[#275a43] disabled:opacity-30"><ChevronLeft size={16}/></button>
              <button type="button" aria-label={`Déplacer ${court} à droite`} disabled={index === membres.length - 1} onClick={() => deplacer(nom, groupe, membres[index + 1]?.nom, true)} className="grid size-9 place-items-center rounded-lg border border-[#dce4d9] text-[#275a43] disabled:opacity-30"><ChevronRight size={16}/></button>
            </div>}
            </div>
          );
        })}
        {organiser && !membres.length && <p className="col-span-full self-center text-center text-xs text-[#52665a]">Dépose un vaccin ici</p>}
        </div></section>;
      })}
      </div>
      {visibles.length === 0 && <p className="p-3 text-center text-xs text-[#52665a]">Aucun vaccin sélectionné. Choisis ceux que tu souhaites suivre ici.</p>}
      {selection && <div id={detailsId} ref={detailsRef} className="mt-3 rounded-2xl border border-[#d6e2d9] bg-white p-3 text-[#193e33]">
        <div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-sm font-bold">{selection.nom}</h4><button type="button" aria-label="Fermer les échéances" onClick={() => setOuvert(null)} className="p-2"><X size={16}/></button></div>
        <div className="flex flex-wrap gap-2">
          {selection.details.map((l) => {const contenu=<><b className="block text-lg tabular-nums">{nombreDetail(l)} <span className="text-xs font-medium">{nombreDetail(l) === 1 ? "animal" : "animaux"}</span></b>{etiquette(l)}{l.type === "FIN_PROCHE" && <span className="block">{l.nombre} prêts au total · 1re limite {delai(l.jours)}</span>}</>;const classe=`flex-1 rounded-xl border p-2 text-xs ${styles[urgence(l)]}`;return lienDirect?<Link key={l.cle} className={classe} href={lienFocusVaccin({type:l.type,vaccin:selection.nom,jour:l.jours})}>{contenu}<span className="block font-semibold underline">Voir les animaux ›</span></Link>:<div key={l.cle} className={classe}>{contenu}</div>})}
        </div>
      </div>}
      <Link href="/sanitaire/vaccins" className="mt-2 flex min-h-10 items-center justify-end gap-1 text-xs font-semibold text-[#275a43] hover:underline">Tableau vaccinal <ChevronRight size={15} aria-hidden="true" /></Link>
    </section>
  );
}
