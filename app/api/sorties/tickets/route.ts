import { billedKeys, billedRecordFits, type BilledGroup } from "@/lib/sale-ticket-summary";
import { randomUUID } from "node:crypto";
import { claimAnimalForExit } from "@/lib/grouped-sale";
import { delaisInconnus, getAttenteInfoForTraitement } from "@/lib/withdrawal";
import { cleNomMarchand, formaterNomMarchand } from "@/lib/marchands";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readSaleTicketBilled, readSaleTicketGroups } from "@/lib/sale-ticket-groups";
import { cleanBuyerName, parseTicketValue, saleTicketIdentity, saleTicketMode, ticketAmountsPatch } from "@/lib/sale-tickets";

const CONFLICT = "TICKET_MODIFIE";
type Change = { id: string; version: string; poids?: number; prix?: number };

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const invalid = () => NextResponse.json({ error: "Vérifie les poids, les prix et les lignes du ticket." }, { status: 400 });
  if (typeof body?.ticket !== "string" || !Array.isArray(body.lignes) || body.lignes.length < 1 || body.lignes.length > 200) return invalid();

  if (body.marchand !== undefined && (typeof body.marchand !== "string" || !body.marchand.trim() || body.marchand.length > 120)) return invalid();
  if (body.enregistrerMarchand !== undefined && (body.enregistrerMarchand !== true || body.marchand === undefined)) return invalid();
  const rawDate: unknown = body.date;
  if (rawDate !== undefined && (typeof rawDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate))) return invalid();
  const date = typeof rawDate === "string" ? new Date(rawDate) : undefined;
  if (date && (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== rawDate))
    return invalid();
  const nomMarchand = body.marchand === undefined ? undefined : cleanBuyerName(body.marchand);
  const removed: unknown = body.retires ?? [];
  const additions: unknown = body.ajoutes ?? [];
  if (!Array.isArray(removed) || !Array.isArray(additions) || removed.length > 200 || additions.length > 200 ||
      !removed.every(x => typeof x === "string" && x.length > 0) || new Set(removed).size !== removed.length) return invalid();
  const addedValues = new Map<string,{ poids: number | null; prix: number | null }>();
  for (const x of additions) {
    if (typeof x?.id !== "string" || !x.id || addedValues.has(x.id)) return invalid();
    const poids = x.poids === undefined ? null : parseTicketValue(x.poids, "poids");
    const prix = x.prix === undefined ? null : parseTicketValue(x.prix, "prix");
    if ((x.poids !== undefined && poids === null) || (x.prix !== undefined && prix === null)) return invalid();
    addedValues.set(x.id,{poids,prix});
  }
  const added = [...addedValues.keys()];
  const membershipChange = removed.length > 0 || added.length > 0;
  const billed: BilledGroup[] | undefined = body.facture === undefined ? undefined : [];
  if (billed) {
    if (!Array.isArray(body.facture) || body.facture.length > billedKeys.length || membershipChange) return invalid();
    for (const item of body.facture) {
      if (!item || !billedKeys.some(k=>k===item.key) || billed.some(r=>r.key===item.key)) return invalid();
      const poids = parseTicketValue(item.poids,"poids");
      const prix = item.prix == null || item.prix === "" ? null : parseTicketValue(item.prix,"prix");
      if (poids===null || (prix===null && item.prix!=null && item.prix!=="")) return invalid();
      billed.push({key:item.key,poids,prix});
    }
  }
  const changes = new Map<string, Change>();
  for (const line of body.lignes) {
    if (typeof line?.id !== "string" || !line.id || changes.has(line.id) || typeof line.version !== "string" ||
      (!membershipChange && !billed && date === undefined && nomMarchand === undefined && line.poids === undefined && line.prix === undefined)) return invalid();
    const poids = line.poids === undefined ? undefined : parseTicketValue(line.poids, "poids");
    const prix = line.prix === undefined ? undefined : parseTicketValue(line.prix, "prix");
    if (poids === null || prix === null) return invalid();
    changes.set(line.id, { id: line.id, version: line.version, poids, prix });
  }

  if (removed.some(id => !changes.has(id)) || changes.size - removed.length + added.length < 1 ||
      changes.size - removed.length + added.length > 200) return invalid();

  try {
    await prisma.$transaction(async tx => {
      const groups = await readSaleTicketGroups(tx);
      const sales = await tx.sortie.findMany({ where: { id: { in: [...changes.keys()] } } });
      if (sales.length !== changes.size) throw new Error(CONFLICT);
      if (membershipChange || billed || nomMarchand !== undefined || date !== undefined) {
        const first = sales[0];
        const from = new Date(saleTicketIdentity(first, groups).date);
        const to = new Date(from.getTime() + 86400000);
        const daySales = await tx.sortie.findMany({ where: { date: { gte: from, lt: to }, type: { in: ["ELEVAGE", "BOUCHERIE"] } } });
        const allLines = daySales.filter(s => saleTicketIdentity(s, groups).key === body.ticket);
        if (allLines.length !== changes.size || !allLines.every(s => changes.has(s.id))) throw new Error(CONFLICT);
      }
      let marchand = nomMarchand;
      if (body.enregistrerMarchand && marchand !== undefined) {
        const nom = formaterNomMarchand(marchand);
        const cle = cleNomMarchand(nom);
        const connus = await tx.marchand.findMany({ select: { nom: true }, orderBy: { nom: "asc" } });
        const existant = connus.find(item => item.nom === nom) ?? connus.find(item => cleNomMarchand(item.nom) === cle);
        marchand = existant?.nom ?? (await tx.marchand.upsert({
          where: { nom },
          create: { nom },
          update: {},
          select: { nom: true },
        })).nom;
      }
      const currentGroup = groups.get(sales[0].id);
      if (membershipChange && currentGroup && (await readSaleTicketBilled(tx)).get(currentGroup)?.rows.length)
        throw new Error("LOT_BORDEREAU_EXISTANT");
      if (billed) {
        const animals = await tx.animal.findMany({where:{id:{in:sales.map(s=>s.animalId)}},select:{id:true,sexbov:true}});
        const sexes = new Map(animals.map(a=>[a.id,a.sexbov]));
        if (!billedRecordFits(billed,sales.map(s=>({sexe:s.sexeSortie??sexes.get(s.animalId)??null,mode:saleTicketMode(s)})))) return Promise.reject(new Error("LOT_BORDEREAU"));
      }
      const idsRestants: string[] = [];
      const exemplar = sales[0];
      if (date) {
        const ids = sales.filter(s => !removed.includes(s.id)).map(s=>s.animalId);
        if (await tx.animal.count({where:{id:{in:ids},danais:{gt:date}}})) throw new Error("LOT_DATE_NAISSANCE");
      }
      if (added.length && (new Set(sales.map(s => saleTicketMode(s))).size !== 1 || (marchand === undefined && new Set(sales.map(s => s.acheteur)).size > 1)))
        throw new Error("LOT_AMBIGU");
      for (const sale of sales) {
        const change = changes.get(sale.id)!;
        if (sale.updatedAt.toISOString() !== change.version || saleTicketIdentity(sale, groups).key !== body.ticket) throw new Error(CONFLICT);
        if (removed.includes(sale.id)) {
          const deleted = await tx.sortie.deleteMany({ where: { id: sale.id, updatedAt: sale.updatedAt } });
          const restored = await tx.animal.updateMany({ where: { id: sale.animalId, statut: "SORTI" }, data: { statut: "ACTIF" } });
          if (deleted.count !== 1 || restored.count !== 1) throw new Error(CONFLICT);
          continue;
        }
        idsRestants.push(sale.id);
        const data = !saleTicketMode(sale) ? null : change.poids !== undefined || change.prix !== undefined ? ticketAmountsPatch(sale, change) : {};
        if (!data) throw new Error(CONFLICT);
        const saved = await tx.sortie.updateMany({ where: { id: sale.id, updatedAt: sale.updatedAt }, data: { ...data, ...(marchand !== undefined ? { acheteur: marchand } : {}), ...(date ? { date } : {}), updatedAt: new Date() } });
        if (saved.count !== 1) throw new Error(CONFLICT);
      }
      if (added.length || (date && sales.some(s => s.type === "BOUCHERIE"))) {
        const targets = [
          ...added,
          ...(date ? sales.filter(s => s.type === "BOUCHERIE" && !removed.includes(s.id)).map(s => s.animalId) : []),
        ];
        if (targets.length && (sales.some(s => s.type === "BOUCHERIE"))) {
          const traitements = await tx.traitement.findMany({
            where: { animalId: { in: targets } },
            include: { medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } } },
          });
          const when = date ?? exemplar.date;
          if (traitements.some(t => getAttenteInfoForTraitement(t, when).enAttenteViande || delaisInconnus(t).viande))
            throw new Error("LOT_DELAI_VIANDE");
        }
      }
      if (added.length) {
        const animals = await tx.animal.findMany({ where: { id: { in: added }, statut: "ACTIF" }, select: { id: true, sexbov: true, categorie: true, danais: true } });
        if (animals.length !== added.length || animals.some(a => a.danais > (date ?? exemplar.date)) ||
            added.some(id => sales.some(s => s.animalId === id))) throw new Error(CONFLICT);
        for (const a of animals) {
          await claimAnimalForExit(a.id, args => tx.animal.updateMany(args));
          const c = (a.categorie ?? "").toUpperCase();
          const categorieSortie = c.includes("GENISSE") ? "GENISSE" : /VEAU|VELLE/.test(c) ? "VEAU" :
            c.includes("TAUREAU") ? "TAUREAU" : c.includes("VACHE") ? "VACHE" : a.sexbov === "F" ? "VACHE" : "VEAU";
          const {poids, prix} = addedValues.get(a.id)!;
          const vif = saleTicketMode(exemplar) === "VIF";
          const sortie = await tx.sortie.create({ data: {
            animalId: a.id, type: exemplar.type, modeVente: saleTicketMode(exemplar),
            date: date ?? exemplar.date, acheteur: marchand ?? exemplar.acheteur, categorieSortie, sexeSortie: a.sexbov,
            poids, prixKilo: prix, ...(vif ? { poidsVifVente: poids, prixKgVif: prix } : { poidsCarcasse: poids, prixKgCarcasse: prix }),
            prixPrevuHT: poids === null || prix === null ? null : Math.round(poids * prix * 100) / 100,
          } });
          idsRestants.push(sortie.id);
        }
      }
      const group = currentGroup ?? randomUUID();
      if (billed) await tx.actionLog.create({data:{type:"SALE_TICKET_BILLED",description:"Poids et tarifs du bordereau de vente",
        revertData:JSON.stringify({group, ids:idsRestants, rows:billed})}});
      if (membershipChange || date !== undefined || (billed && !currentGroup)) {
        const previousGroups = [...new Set(sales.map(s=>groups.get(s.id)).filter((v): v is string=>!!v))];
        await tx.actionLog.create({ data: {
          type: "SALE_TICKET_MEMBERSHIP", description: "Composition ou date du ticket de vente corrigée",
          revertData: JSON.stringify({ group, ids: idsRestants, previousGroups, retires: removed }),
        } });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "LOT_BORDEREAU_EXISTANT") return NextResponse.json({error:"Retire d’abord les poids du bordereau avant de changer les animaux du lot."},{status:409});
    if (error instanceof Error && error.message === "LOT_BORDEREAU") return NextResponse.json({error:"Vérifie les groupes du bordereau : pas de poids global et par sexe pour la même pesée."},{status:400});
    if (error instanceof Error && error.message === "LOT_DATE_NAISSANCE") return NextResponse.json({ error: "La date de vente ne peut pas précéder la naissance d’un animal du lot." }, { status: 409 });
    if (error instanceof Error && error.message === "LOT_AMBIGU") return NextResponse.json({ error: "Renseigne un marchand unique avant d’ajouter un animal à ce lot." }, { status: 409 });
    if (error instanceof Error && error.message === "LOT_DELAI_VIANDE") return NextResponse.json({ error: "Un délai viande n’est pas terminé ou pas renseigné. Rien n’a été modifié." }, { status: 409 });
    if (error instanceof Error && (["ANIMAL_DEJA_SORTI", CONFLICT].includes(error.message) || ("code" in error && error.code === "P2034"))) {
      return NextResponse.json({ error: "Le ticket a changé depuis son ouverture. Rien n’a été modifié. Ferme-le et actualise la page." }, { status: 409 });
    }
    console.error("PATCH /api/sorties/tickets", error);
    return NextResponse.json({ error: "Impossible d’enregistrer le ticket pour le moment." }, { status: 500 });
  }
  return NextResponse.json({ count: changes.size });
}
