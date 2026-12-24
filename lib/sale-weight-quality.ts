// Les kilos vendus peuvent être des kilos moyens répartis entre les animaux d'un lot.
// Une égalité de poids ne prouve pas une moyenne : elle signale un résultat à vérifier.
export type SaleWeightQuality = "lot_confirme" | "lot_possible";
type Candidate = {
  animalId:string; date:Date; type:string; categorieSortie:string|null; sexeSortie:string|null;
  modeVente:string|null; poids:number|null; poidsVifVente:number|null; poidsVif:number|null;
  poidsCarcasse:number|null; acheteur:string|null; notes:string|null;
  animal:{sexbov:string;danais:Date};
};
const valid=(n:number|null):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>0;
const day=(d:Date)=>d.toISOString().slice(0,10);
const norm=(s:string|null)=>s?.trim().toUpperCase().replace(/\s+/g," ")??"";
export const lotWeightLabel=(q:SaleWeightQuality)=>q==="lot_confirme"?"Poids moyen de lot":"Poids de lot possible";
export function classifySaleWeights(sales:Candidate[]):Map<string,SaleWeightQuality>{
  const result=new Map<string,SaleWeightQuality>();
  const buckets=new Map<string,{id:string;buyer:string}[]>();
  for(const s of sales){
    if(!["ELEVAGE","BOUCHERIE"].includes(s.type)||!Number.isFinite(+s.date))continue;
    const age=Math.floor(+s.date/86400000)-Math.floor(+s.animal.danais/86400000);
    if(s.categorieSortie?s.categorieSortie!=="VEAU":age<0||age>456)continue;
    // Un contrôle explicite du poids individuel prime sur une simple similitude.
    if(/poids individuel confirm[ée]/i.test(s.notes??""))continue;
    if(/poids (?:vif )?moyen (?:de |du )?lot|moyenne (?:de |du )?lot/i.test(s.notes??"")){
      result.set(s.animalId,"lot_confirme");
    }
    const sex=s.sexeSortie??s.animal.sexbov;
    if(!["F","M"].includes(sex))continue;
    const carcasse=valid(s.poidsCarcasse)?s.poidsCarcasse:s.type==="BOUCHERIE"&&s.modeVente!=="VIF"&&valid(s.poids)?s.poids:null;
    const nature=s.modeVente==="CARCASSE"||(s.modeVente!=="VIF"&&s.type==="BOUCHERIE"&&carcasse!==null)?"carcasse":"vif";
    const vif=valid(s.poidsVifVente)?s.poidsVifVente:s.type==="ELEVAGE"&&s.modeVente!=="CARCASSE"&&valid(s.poids)?s.poids:s.modeVente==="VIF"&&valid(s.poidsVif)?s.poidsVif:null;
    const kg=nature==="vif"?vif:carcasse;
    if(kg===null)continue;
    const key=[day(s.date),sex,nature,kg].join("|");
    const list=buckets.get(key)??[];list.push({id:s.animalId,buyer:norm(s.acheteur)});buckets.set(key,list);
  }
  function mark(list:{id:string}[]){if(new Set(list.map(s=>s.id)).size<2)return;for(const s of list)if(!result.has(s.id))result.set(s.id,"lot_possible");}
  for(const list of buckets.values()){
    const buyers=[...new Set(list.map(x=>x.buyer).filter(Boolean))];
    if(buyers.length<=1){mark(list);continue;}
    // Des acheteurs connus différents ne constituent pas le même lot.
    for(const buyer of buyers)mark(list.filter(x=>x.buyer===buyer));
    mark(list.filter(x=>!x.buyer));
  }
  return result;
}
