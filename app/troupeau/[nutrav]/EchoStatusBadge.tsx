"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import EchoModal from "./EchoModal";
import ModalLayer from "@/components/ModalLayer";

interface Props {
  nutrav: string;
  canCancel: boolean;
  saillieId?: string | null;
  saillieDate?: string | null;
}

export default function EchoStatusBadge({ nutrav, canCancel, saillieId, saillieDate }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [echoOpen, setEchoOpen] = useState(false);

  async function cancelEchoPlanning(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    setLoading(true);
    try {
      const response = await fetch(`/api/animaux/${nutrav}/echo-request`, { method: "DELETE" });

      if (!response.ok) {
        window.alert("Impossible de retirer cette vache de la liste des vaches à échographier.");
        return;
      }

      router.refresh();
      setConfirmOpen(false);
    } finally {
      setLoading(false);
    }
  }

  return (<>
    <span className="inline-flex items-center rounded-full bg-yellow-400 text-xs font-semibold text-black">
      <button type="button" onClick={() => setEchoOpen(true)} className="min-h-8 rounded-full py-1 pl-2 pr-1 font-semibold">
        Écho à faire
      </button>
      {canCancel && (
        <button
          type="button"
          onClick={(event) => { event.preventDefault(); event.stopPropagation(); setConfirmOpen(true); }}
          disabled={loading}
          aria-label="Retirer cette vache de la liste des vaches à échographier"
          title="Retirer cette vache de la liste des vaches à échographier"
          className="ml-0.5 inline-flex size-8 items-center justify-center rounded-full text-yellow-950 transition-colors hover:bg-yellow-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-700 disabled:opacity-50"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </span>
    {confirmOpen && (
      <ModalLayer
        labelledBy="remove-echo-title"
        className="items-end justify-center p-3 backdrop:bg-black/35 sm:items-center"
        closeOnBackdrop={false}
        onDismiss={() => { if (!loading) setConfirmOpen(false); }}
      >
        <span className="block w-full max-w-sm rounded-2xl bg-white p-4 text-left shadow-xl">
          <strong id="remove-echo-title" className="block text-base text-gray-900">
            Retirer cette vache de la liste des vaches à échographier ?
          </strong>
          <span className="mt-2 block text-sm font-normal leading-5 text-gray-600">
            Elle ne sera plus proposée pour cette tentative, sauf si vous l’ajoutez de nouveau manuellement.
          </span>
          <span className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className="min-h-11 rounded-xl border border-gray-300 px-3 text-sm font-bold text-gray-700">
              Garder dans la liste
            </button>
            <button type="button" onClick={cancelEchoPlanning} disabled={loading} className="min-h-11 rounded-xl bg-red-600 px-3 text-sm font-bold text-white disabled:opacity-50">
              Retirer
            </button>
          </span>
        </span>
      </ModalLayer>
    )}
    {echoOpen && (
      <EchoModal
        nutrav={nutrav}
        saillieId={saillieId}
        saillieDate={saillieDate}
        initialMode="ENREGISTRER"
        onClose={() => setEchoOpen(false)}
        onDone={() => { setEchoOpen(false); router.refresh(); }}
      />
    )}
  </>);
}
