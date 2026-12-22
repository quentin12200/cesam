import Link from "next/link";
import BackButton from "@/app/components/BackButton";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-12 text-center">
      <h1 className="text-2xl font-bold text-green-950">Page introuvable</h1>
      <p className="text-sm text-gray-600">Cette page n’est pas disponible.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <BackButton label="Retour" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 font-semibold text-green-800"/>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-green-800 px-4 font-semibold text-white">Accueil</Link>
      </div>
    </main>
  );
}
