"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { readSnapshot, type SharedPlan } from "./shared-plan";

type Remote = { revision: string | null; data: SharedPlan | null };
type Link = { revision: string; fingerprint: string };
const linkKey = "cesam-stabulation-sync-link-v1";
const backupKey = "cesam-stabulation-sync-backup-v1";
const endpoint = "/api/stabulation-plan";
const btn = "rounded border border-slate-400 bg-white px-2 py-1 text-sm font-medium disabled:opacity-50";
const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");
function download(raw: string, name: string) {
  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function getLink(): Link | null {
  try {
    const row = JSON.parse(localStorage.getItem(linkKey) ?? "null");
    return typeof row?.revision === "string" && typeof row?.fingerprint === "string" ? row : null;
  } catch { return null; }
}
async function getRemote(): Promise<Remote> {
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) throw new Error("Plan partagé indisponible.");
  const row = await response.json();
  if (row.revision === null && row.data === null) return { revision: null, data: null };
  const data = readSnapshot(row.data);
  if (!data || typeof row.revision !== "string") throw new Error("Plan partagé illisible.");
  return { revision: row.revision, data };
}

export default function PlanSync({ data, ready, blocked, normalize, onRestore }: {
  data: SharedPlan; ready: boolean; blocked: boolean; normalize: (data: SharedPlan) => SharedPlan; onRestore: (data: SharedPlan) => void;
}) {
  const local = JSON.stringify(data);
  const latest = useRef({ local, ready, blocked, normalize, onRestore });
  latest.current = { local, ready, blocked, normalize, onRestore };
  const running = useRef(false);
  const conflict = useRef(false);
  const [linked, setLinked] = useState(false);
  const [working, setWorking] = useState(false);
  const [choice, setChoice] = useState<Remote | null>(null);
  const [imported, setImported] = useState<SharedPlan | null>(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setLinked(!!getLink());
    try { setHasBackup(!!localStorage.getItem(backupKey)); } catch {}
  }, []);

  const setLink = useCallback((link: Link) => {
    // At worst the browser stops syncing: never pretend a pending change was saved.
    localStorage.setItem(linkKey, JSON.stringify(link));
    setLinked(true);
  }, []);
  const saveBackup = useCallback((raw: string) => {
    localStorage.setItem(backupKey, raw);
    setHasBackup(true);
  }, []);
  const restore = useCallback(async (remote: Remote, before: string) => {
    if (!remote.data || !remote.revision) return;
    const raw = JSON.stringify(latest.current.normalize(remote.data));
    const fingerprint = await digest(raw);
    if (latest.current.local !== before || latest.current.blocked) throw new Error("Le plan local a changé. Réessaie.");
    if (raw !== before) {
      saveBackup(before);
      latest.current.onRestore(remote.data);
    }
    setLink({ revision: remote.revision, fingerprint });
    conflict.current = false; setChoice(null);
    setNotice("Plan partagé chargé. La version locale précédente est sauvegardée si elle était différente.");
  }, [saveBackup, setLink]);
  const publish = useCallback(async (raw: string, expected: string | null) => {
    const fingerprint = await digest(raw);
    const res = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected, data: JSON.parse(raw) }) });
    if (res.status === 409) {
      conflict.current = true;
      setChoice(await getRemote());
      setNotice("Deux versions existent. Choisis celle à garder ; rien n’a été écrasé.");
      return;
    }
    if (!res.ok) throw new Error("Plan non synchronisé. Ton rangement reste sur cet appareil.");
    const { revision } = await res.json();
    if (typeof revision !== "string") throw new Error("Synchronisation non confirmée.");
    setLink({ revision, fingerprint });
    conflict.current = false; setChoice(null);
    setNotice("Plan et projets synchronisés.");
  }, [setLink]);
  const run = useCallback(async (work: () => Promise<void>, quiet = false) => {
    if (running.current || !latest.current.ready || latest.current.blocked) return;
    running.current = true;
    if (!quiet) setWorking(true);
    try { await work(); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Synchronisation indisponible."); }
    finally { running.current = false; setWorking(false); }
  }, []);
  const sync = useCallback(() => run(async () => {
    const link = getLink();
    if (!link || conflict.current) return;
    const raw = latest.current.local;
    const fingerprint = await digest(raw);
    if (fingerprint !== link.fingerprint) { await publish(raw, link.revision); return; }
    const remote = await getRemote();
    if (latest.current.local !== raw || latest.current.blocked || remote.revision === link.revision) return;
    if (!remote.revision) {
      conflict.current = true; setChoice(remote);
      setNotice("Aucun plan partagé disponible. Ton plan local reste intact.");
    } else await restore(remote, raw);
  }, true), [publish, restore, run]);
  useEffect(() => {
    if (!linked || !ready || blocked) return;
    const runVisible = () => { if (document.visibilityState === "visible") void sync(); };
    const afterEdit = window.setTimeout(runVisible, 650);
    const timer = window.setInterval(runVisible, 8000);
    window.addEventListener("online", runVisible);
    document.addEventListener("visibilitychange", runVisible);
    return () => {
      clearTimeout(afterEdit); clearInterval(timer);
      window.removeEventListener("online", runVisible);
      document.removeEventListener("visibilitychange", runVisible);
    };
  }, [local, linked, ready, blocked, sync]);

  function check() {
    void run(async () => {
      const remote = await getRemote();
      conflict.current = true; setChoice(remote);
      setNotice(remote.data ? "Vérifie quelle version tu veux utiliser." : "Aucun plan partagé. Tu peux publier la copie de cet appareil.");
    });
  }
  async function keepLocal() {
    await run(async () => {
      if (!choice) return;
      const raw = latest.current.local;
      if (choice.data) saveBackup(JSON.stringify(choice.data));
      await publish(raw, choice.revision);
    });
  }
  function keepShared() {
    void run(async () => {
      if (!choice) return;
      const before = latest.current.local;
      const current = await getRemote();
      if (current.revision !== choice.revision) { setChoice(current); setNotice("Le plan partagé a changé. Confirme à nouveau."); return; }
      await restore(current, before);
    });
  }
  const enabled = ready && !blocked && !working;
  return <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-2 text-sm" aria-label="Synchronisation du plan">
    <div className="flex flex-wrap items-center gap-2">
      <strong>Plan partagé · Bêta</strong>
      <button type="button" className={btn} disabled={!enabled} onClick={linked ? () => void sync() : check}>{linked ? "Synchroniser maintenant" : "Connecter cet appareil"}</button>
      <button type="button" className={btn} disabled={!ready} onClick={() => download(local, "cesam-plan-et-projets.json")}>Enregistrer une sauvegarde</button>
      {hasBackup && <button type="button" className={btn} onClick={() => {
        const raw = localStorage.getItem(backupKey); if (raw) download(raw, "cesam-plan-avant-remplacement.json");
      }}>Télécharger la version précédente</button>}
      <label className={btn}>Choisir une sauvegarde<input type="file" accept=".json,application/json" className="block max-w-[190px] text-xs" disabled={!enabled}
        onChange={async event => {
          const input = event.currentTarget;
          const file = input.files?.[0]; input.value = "";
          if (!file) return;
          try {
            if (file.size > 1_000_000) throw Error();
            const result = readSnapshot(JSON.parse(await file.text()));
            if (!result) throw Error();
            setImported(result);
          } catch { setNotice("Cette sauvegarde n’est pas lisible. Rien n’a été changé."); }
        }} /></label>
    </div>
    {notice && <p role="status">{notice}</p>}
    {choice && <div className="flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 p-2">
      {choice.data && <span>Plan partagé : {choice.data.plan.animals.length} placements et {choice.data.projects.length} projets. Sur cet appareil : {data.plan.animals.length} placements et {data.projects.length} projets.</span>}
      <button type="button" className={btn} disabled={!enabled} onClick={() => void keepLocal()}>{choice.data ? "Garder le plan de cet appareil" : "Partager le plan de cet appareil"}</button>
      {choice.data && <button type="button" className={btn} disabled={!enabled} onClick={keepShared}>Charger le plan partagé</button>}
      <button type="button" className={btn} onClick={() => { setChoice(null); setNotice("Aucun remplacement effectué."); }}>Annuler</button>
      </div>}
    {!choice && conflict.current && <button type="button" className={btn} disabled={!enabled} onClick={check}>Comparer à nouveau les deux plans</button>}
    {imported && <div className="flex flex-wrap items-center gap-2 rounded border border-amber-300 p-2">
      <span>Ouvrir cette sauvegarde ({imported.plan.animals.length} placements, {imported.projects.length} projets) sur cet appareil ? Elle ne sera pas publiée automatiquement.</span>
      <button type="button" className={btn} disabled={!enabled} onClick={() => void run(async () => {
        saveBackup(latest.current.local);
        localStorage.removeItem(linkKey);
        conflict.current = false; setLinked(false); setChoice(null);
        latest.current.onRestore(imported); setImported(null);
        setNotice("Sauvegarde ouverte sur cet appareil, sans modifier le plan partagé.");
      })}>Ouvrir la sauvegarde</button>
      <button type="button" className={btn} onClick={() => setImported(null)}>Annuler</button>
    </div>}
  </section>;
}
