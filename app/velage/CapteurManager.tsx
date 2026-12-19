"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Wifi, X } from "lucide-react";

interface Capteur {
  id: string;
  numero: number;
  animalNutrav: string | null;
  animalNom: string | null;
  dateAttribution: string | null;
  actif: boolean;
}

export default function CapteurManager({ capteurs: initial }: { capteurs: Capteur[] }) {
  const router = useRouter();
  const [capteurs, setCapteurs] = useState(initial);
  useEffect(() => setCapteurs(initial), [initial]);
  const [gestionOuverte, setGestionOuverte] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [nutravInput, setNutravInput] = useState("");
  const [nomInput, setNomInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [numeroInput, setNumeroInput] = useState("");
  const [erreurAjout, setErreurAjout] = useState("");
  const [messageAjout, setMessageAjout] = useState("");
  const [erreurAttribution, setErreurAttribution] = useState("");

  async function ajouterCapteur() {
    setMessageAjout("");
    setErreurAjout("");
    const saisie = numeroInput.trim();
    const numero = Number(saisie);
    if (!/^\d+$/.test(saisie) || numero < 1 || numero > 2147483647) {
      setErreurAjout("Saisis un numéro de capteur entier et positif.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/capteurs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numero }),
      });
      const result = await res.json();
      if (!res.ok) {
        setErreurAjout(result.error || "Impossible d’ajouter le capteur.");
        return;
      }
      setCapteurs((current) =>
        [...current.filter((capteur) => capteur.id !== result.id), result].sort((a, b) => a.numero - b.numero)
      );
      setNumeroInput("");
      setMessageAjout(`Capteur ${numero} ajouté et disponible.`);
      router.refresh();
    } catch {
      setErreurAjout("Impossible d’ajouter le capteur. Vérifie ta connexion et réessaie.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAttribuer(id: string) {
    if (!nutravInput.trim()) return;
    setErreurAttribution("");
    setLoading(true);
    try {
      const res = await fetch(`/api/capteurs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "attribuer", nutrav: nutravInput.trim(), nom: nomInput.trim() || null }),
      });
      if (res.ok) {
        const updated = await res.json();
        setCapteurs((current) =>
          current.map((capteur) =>
            capteur.id === id ? { ...updated, dateAttribution: updated.dateAttribution ?? null } : capteur
          )
        );
        setAssigningId(null);
        setNutravInput("");
        setNomInput("");
        router.refresh();
      } else {
        const result = await res.json();
        setErreurAttribution(result.error || "Impossible d’attribuer le capteur.");
      }
    } catch {
      setErreurAttribution("Impossible d’attribuer le capteur. Vérifie ta connexion.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLiberer(id: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/capteurs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "liberer" }),
      });
      if (res.ok) {
        const updated = await res.json();
        setCapteurs((current) =>
          current.map((capteur) =>
            capteur.id === id ? { ...updated, dateAttribution: null } : capteur
          )
        );
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  function annulerAttribution() {
    setErreurAttribution("");
    setAssigningId(null);
    setNutravInput("");
    setNomInput("");
  }

  const capteursActifs = capteurs.filter((capteur) => capteur.actif);
  const capteursDisponibles = capteurs.filter((capteur) => !capteur.actif);

  return (
    <section className="bg-white rounded-xl shadow overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3">
        <Wifi size={16} className="text-green-700" />
        <h3 className="font-semibold text-gray-800">Capteurs vêlage</h3>
        <span className="ml-auto text-xs text-gray-500">
          {capteursActifs.length} actif{capteursActifs.length > 1 ? "s" : ""} · {capteursDisponibles.length} disponible{capteursDisponibles.length > 1 ? "s" : ""}
        </span>
      </div>

      {capteursActifs.length > 0 && (
        <>
          <div className="mx-4 mb-2 flex items-center gap-2 text-xs text-orange-700">
            <AlertTriangle size={14} className="shrink-0" />
            Retirer le capteur après le vêlage
          </div>
          <div className="border-t border-gray-100 divide-y divide-gray-100">
            {capteursActifs.map((capteur) => (
              <div key={capteur.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="h-2 w-2 rounded-full bg-green-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-gray-800">Capteur {capteur.numero}</span>
                    <span className="text-sm text-green-800 truncate">
                      {capteur.animalNutrav ?? "Animal inconnu"}
                      {capteur.animalNom ? ` · ${capteur.animalNom}` : ""}
                    </span>
                  </div>
                  {capteur.dateAttribution && (
                    <p className="text-xs text-gray-400">
                      Posé le {new Date(capteur.dateAttribution).toLocaleDateString("fr-FR")}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleLiberer(capteur.id)}
                  disabled={loading}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-50"
                  title="Retirer le capteur"
                  aria-label={`Retirer le capteur ${capteur.numero}`}
                >
                  <X size={17} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => setGestionOuverte((value) => !value)}
        className="w-full flex items-center justify-center gap-1.5 border-t border-gray-100 px-4 py-2.5 text-xs font-medium text-green-700 hover:bg-green-50"
        aria-expanded={gestionOuverte}
      >
        Gérer les capteurs
        {gestionOuverte ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {gestionOuverte && (
        <div className="border-t border-gray-100 divide-y divide-gray-100">
          <div className="px-4 py-3">
            {!ajoutOuvert ? (
              <button
                type="button"
                onClick={() => { setAjoutOuvert(true); annulerAttribution(); }}
                disabled={loading}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-green-200 px-3 text-sm font-medium text-green-800 hover:bg-green-50"
              >
                <Plus size={16} aria-hidden="true" />
                Ajouter un capteur
              </button>
            ) : (
              <form onSubmit={(event) => { event.preventDefault(); void ajouterCapteur(); }}>
                <label htmlFor="nouveau-capteur" className="block text-sm font-medium text-gray-800">N° du capteur</label>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    id="nouveau-capteur"
                    inputMode="numeric"
                    autoFocus
                    value={numeroInput}
                    onChange={(event) => { setNumeroInput(event.target.value); setErreurAjout(""); setMessageAjout(""); }}
                    disabled={loading}
                    className="min-h-11 min-w-0 flex-1 rounded-lg border px-3 text-base"
                    placeholder="Ex. 38"
                  />
                  <button type="submit" disabled={loading || !numeroInput.trim()} className="min-h-11 rounded-lg bg-green-700 px-3 text-sm font-semibold text-white disabled:opacity-50">
                    Ajouter
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => { setAjoutOuvert(false); setNumeroInput(""); setErreurAjout(""); setMessageAjout(""); }}
                    className="min-h-11 rounded-lg px-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    Fermer
                  </button>
                </div>
                {erreurAjout && <p role="alert" className="mt-2 text-sm text-red-700">{erreurAjout}</p>}
                {messageAjout && <p role="status" className="mt-2 text-sm text-green-800">{messageAjout}</p>}
              </form>
            )}
          </div>
          {capteursDisponibles.length === 0 ? (
            <p className="px-4 py-3 text-xs text-gray-500">Aucun capteur disponible.</p>
          ) : (
            capteursDisponibles.map((capteur) => (
              <div key={capteur.id} className="px-4 py-2.5">
                {assigningId === capteur.id ? (
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      value={nutravInput}
                      onChange={(event) => setNutravInput(event.target.value)}
                      placeholder="N° travail *"
                      className="w-full border rounded-lg px-3 py-2 text-sm bg-white text-gray-800 focus:outline-none focus:ring-1 focus:ring-green-500"
                      autoFocus
                    />
                    <input
                      value={nomInput}
                      onChange={(event) => setNomInput(event.target.value)}
                      placeholder="Nom (optionnel)"
                      className="w-full border rounded-lg px-3 py-2 text-sm bg-white text-gray-800 focus:outline-none focus:ring-1 focus:ring-green-500"
                    />
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => handleAttribuer(capteur.id)}
                        disabled={loading || !nutravInput.trim()}
                        className="px-3 py-2 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg disabled:opacity-50"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={annulerAttribution}
                        className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg"
                        title="Annuler"
                        aria-label="Annuler l’attribution"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    {erreurAttribution && <p role="alert" className="text-sm text-red-700 sm:col-span-3">{erreurAttribution}</p>}
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-700">Capteur {capteur.numero}</span>
                    <span className="text-xs text-gray-400">Disponible</span>
                    <button
                      type="button"
                      onClick={() => { setErreurAttribution(""); setAssigningId(capteur.id); }}
                      disabled={loading}
                      className="ml-auto p-2 text-green-700 hover:bg-green-50 rounded-lg"
                      title="Attribuer le capteur"
                      aria-label={`Attribuer le capteur ${capteur.numero}`}
                    >
                      <Plus size={17} />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
