import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction } from "@/lib/action-log";
import { getAuthorizedEmail } from "@/lib/cesam-auth";
import { getAttenteInfoForTraitement, delaisInconnus } from "@/lib/withdrawal";
import { uniqueAnimalIds, claimAnimalForExit } from "@/lib/grouped-sale";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    // Export privé en lecture seule pour rapprocher les ventes historiques.
    if (searchParams.get("export") === "rapprochement") {
      if (!await getAuthorizedEmail(request.headers.get("cookie"))) return NextResponse.json({error:"Non autorisé"}, {status:401});
      const animaux = await prisma.animal.findMany({
        select:{id:true,nutrav:true,nunati:true,numeroNational:true,sexbov:true,statut:true,danais:true,
          mere:{select:{nunati:true,numeroNational:true}},
          sortie:{select:{type:true,date:true,modeVente:true,poids:true,poidsVif:true,poidsVifVente:true,poidsCarcasse:true,prixKilo:true,prixKgVif:true,prixKgCarcasse:true,prixDefinitifHT:true,dateDebutEngr:true,acheteur:true}}
        },
        orderBy:{nutrav:"asc"},
      });
      const day=new Date().toISOString().slice(0,10);
      return new NextResponse(JSON.stringify({animaux}), {headers:{
        "Content-Type":"application/json; charset=utf-8",
        "Content-Disposition":`attachment; filename="cesam-rapprochement-ventes-${day}.json"`,
        "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"
      }});
    }
    const annee = searchParams.get("annee");
    const type = searchParams.get("type");

    const where: Record<string, unknown> = {};
    if (type) where.type = type;
    if (annee) {
      const year = parseInt(annee);
      where.date = {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      };
    }

    const sorties = await prisma.sortie.findMany({
      where,
      include: {
        animal: {
          select: { nutrav: true, nobovi: true, sexbov: true, danais: true },
        },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(sorties);
  } catch (err) {
    console.error("GET /api/sorties error:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      animalId,
      date,
      type,
      acheteur,
      prixKilo,
      poids,
      poidsVif,
      rendementCarcasse,
      prixDefinitifHT,
      dateDebutEngr,
      notes,
      causeMortalite,
      confirmeAttente,
      categorieSortie,
      sexeSortie,
      modeVente,
      poidsVifVente,
      prixKgVif,
      poidsCarcasse,
      prixKgCarcasse,
      animalIds,
      animalWeights,
      animalPrices,
      simulationId,
    } = body;

    const groupedAnimalIds = uniqueAnimalIds(animalIds);

    if (groupedAnimalIds.length > 0) {
      if (!date || !type || !["ELEVAGE", "BOUCHERIE"].includes(type)) {
        return NextResponse.json({ error: "Date et type de vente requis" }, { status: 400 });
      }

      const animals = await prisma.animal.findMany({
        where: { id: { in: groupedAnimalIds }, statut: "ACTIF" },
        select: { id: true, nutrav: true, nobovi: true, sexbov: true, categorie: true },
      });
      if (animals.length !== groupedAnimalIds.length) {
        return NextResponse.json({ error: "Un animal sélectionné est introuvable ou déjà sorti" }, { status: 409 });
      }

      if (type === "BOUCHERIE") {
        const traitementsRecents = await prisma.traitement.findMany({
          where: { animalId: { in: groupedAnimalIds } },
          include: { medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } } },
        });
        if (traitementsRecents.some(t=>getAttenteInfoForTraitement(t).viandeInterdite)) return NextResponse.json({error:"Restriction viande : vérifier avec le vétérinaire avant toute sortie boucherie."},{status:409});
      if (traitementsRecents.some(t=>delaisInconnus(t).viande)) return NextResponse.json({error:"Délai viande inconnu : régularise les traitements avant la sortie boucherie."},{status:409});
        if (!confirmeAttente && traitementsRecents.some((traitement) => getAttenteInfoForTraitement(traitement).enAttenteViande)) {
          return NextResponse.json(
            { error: "Au moins un animal est encore en délai d'attente viande." },
            { status: 409 },
          );
        }
      }

      const weightByAnimal = animalWeights && typeof animalWeights === "object"
        ? animalWeights as Record<string, unknown>
        : {};
      const priceByAnimal = animalPrices && typeof animalPrices === "object"
        ? animalPrices as Record<string, unknown>
        : {};
      const prixKiloCommun = prixKilo != null ? Number(prixKilo) : null;
      const { sorties, undoId, desc } = await prisma.$transaction(async (tx) => {
        const created = [];
        for (const animal of animals) {
          // Verrou logique dans la transaction : une vente concurrente ne peut pas
          // sortir deux fois le même animal, même après la vérification initiale.
          await claimAnimalForExit(animal.id, (args) => tx.animal.updateMany(args));
        const poidsAnimalValue = weightByAnimal[animal.id];
        const poidsAnimal = poidsAnimalValue !== null && poidsAnimalValue !== undefined && poidsAnimalValue !== ""
          ? Number(poidsAnimalValue)
          : null;
        if (poidsAnimal !== null && (!Number.isFinite(poidsAnimal) || poidsAnimal <= 0)) throw new Error("Poids invalide");
        const prixAnimalValue = priceByAnimal[animal.id];
        const prixAnimal = prixAnimalValue !== null && prixAnimalValue !== undefined && prixAnimalValue !== ""
          ? Number(prixAnimalValue)
          : prixKiloCommun;
        if (prixAnimal !== null && (!Number.isFinite(prixAnimal) || prixAnimal < 0)) throw new Error("Prix invalide");
        const prixPrevuAnimal = prixAnimal !== null && poidsAnimal !== null
          ? Math.round(prixAnimal * poidsAnimal * 100) / 100
          : null;
        const categorie = (animal.categorie ?? "").toUpperCase();
        const categorieAnimal = categorie.includes("GENISSE")
          ? "GENISSE"
          : categorie.includes("VELLE") || categorie.includes("VEAU")
            ? "VEAU"
            : categorie.includes("TAUREAU")
              ? "TAUREAU"
              : categorie.includes("VACHE")
                ? "VACHE"
                : animal.sexbov === "F" ? "VACHE" : "VEAU";
        const sortie = await tx.sortie.create({
          data: {
            animalId: animal.id,
            date: new Date(date),
            type,
            categorieSortie: categorieAnimal,
            sexeSortie: animal.sexbov === "M" ? "M" : "F",
            modeVente: modeVente ?? null,
            acheteur: acheteur ?? null,
            prixKilo: prixAnimal,
            poids: poidsAnimal,
            poidsVifVente: modeVente === "VIF" ? poidsAnimal : null,
            prixKgVif: modeVente === "VIF" ? prixAnimal : null,
            poidsCarcasse: modeVente === "CARCASSE" ? poidsAnimal : null,
            prixKgCarcasse: modeVente === "CARCASSE" ? prixAnimal : null,
            prixPrevuHT: prixPrevuAnimal,
            notes: notes ?? null,
            updatedAt: new Date(),
          },
        });
        created.push(sortie);
        }
        if (typeof simulationId === "string" && simulationId) {
          await tx.saleSimulation.update({ where: { id: simulationId }, data: { statut: "CONFIRMED" } });
        }
        const desc = `Vente groupée : ${created.length} animaux`;
        const log = await tx.actionLog.create({ data: {
          type: "CREATE_SORTIE", description: desc, revertData: JSON.stringify([
            ...created.map(sortie => ({ op: "delete", model: "sortie", id: sortie.id })),
            ...animals.map(animal => ({ op: "update", model: "animal", where: { id: animal.id }, data: { statut: "ACTIF" } })),
          ]),
        } });
        return { sorties: created, undoId: log.id, desc };
      });

      return NextResponse.json({ sorties, _undoId: undoId, _undoDesc: desc }, { status: 201 });
    }

    if (!animalId || !date || !type) {
      return NextResponse.json(
        { error: "Champs manquants: animalId, date, type requis" },
        { status: 400 }
      );
    }

    const animal = await prisma.animal.findUnique({
      where: { id: animalId },
      select: { nutrav: true, nobovi: true },
    });

    if (type === "BOUCHERIE") {
      const traitementsRecents = await prisma.traitement.findMany({
        where: { animalId },
        include: { medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } } },
      });
      if (traitementsRecents.some(t=>getAttenteInfoForTraitement(t).viandeInterdite)) return NextResponse.json({error:"Restriction viande : vérifier avec le vétérinaire avant toute sortie boucherie."},{status:409});
      if (traitementsRecents.some(t=>delaisInconnus(t).viande)) return NextResponse.json({error:"Délai viande inconnu : régularise les traitements avant la sortie boucherie."},{status:409});
      const enAttente = traitementsRecents.some((t) => getAttenteInfoForTraitement(t).enAttenteViande);
      if (enAttente && !confirmeAttente) {
        return NextResponse.json(
          { error: "Cet animal est encore en délai d'attente viande. Confirme la sortie depuis le formulaire pour valider quand même." },
          { status: 409 }
        );
      }
    }

    const prixPrevuHT =
      prixKilo && poids ? Math.round(prixKilo * poids * 100) / 100 : null;

    const sortie = await prisma.sortie.create({
      data: {
        animalId,
        date: new Date(date),
        type,
        categorieSortie: categorieSortie ?? null,
        sexeSortie: sexeSortie ?? null,
        modeVente: modeVente ?? null,
        acheteur: acheteur ?? null,
        prixKilo: prixKilo ? parseFloat(prixKilo) : null,
        poids: poids ? parseFloat(poids) : null,
        poidsVif: poidsVif ? parseFloat(poidsVif) : null,
        rendementCarcasse: rendementCarcasse ? parseFloat(rendementCarcasse) : null,
        poidsVifVente: poidsVifVente != null ? parseFloat(poidsVifVente) : null,
        prixKgVif: prixKgVif != null ? parseFloat(prixKgVif) : null,
        poidsCarcasse: poidsCarcasse != null ? parseFloat(poidsCarcasse) : null,
        prixKgCarcasse: prixKgCarcasse != null ? parseFloat(prixKgCarcasse) : null,
        prixPrevuHT,
        prixDefinitifHT: prixDefinitifHT ? parseFloat(prixDefinitifHT) : null,
        dateDebutEngr: dateDebutEngr ? new Date(dateDebutEngr) : null,
        notes: notes ?? null,
        causeMortalite: type === "MORT" ? (causeMortalite ?? null) : null,
        updatedAt: new Date(),
      },
    });

    await prisma.animal.update({
      where: { id: animalId },
      data: { statut: "SORTI", updatedAt: new Date() },
    });

    const desc = `Sortie ${type.toLowerCase()} : ${animal?.nobovi ?? animal?.nutrav ?? animalId}`;
    let undoId = "";
    try {
      undoId = await logAction("CREATE_SORTIE", desc, [
        { op: "delete", model: "sortie", id: sortie.id },
        { op: "update", model: "animal", where: { id: animalId }, data: { statut: "ACTIF" } },
      ]);
    } catch {}

    return NextResponse.json({ ...sortie, _undoId: undoId, _undoDesc: desc }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "ANIMAL_DEJA_SORTI") {
      return NextResponse.json({ error: "Un animal vient déjà d’être sorti. Actualise la sélection." }, { status: 409 });
    }
    console.error("POST /api/sorties error:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
