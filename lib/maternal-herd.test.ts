import test from "node:test";
import assert from "node:assert/strict";
import { herdMaternalRows, rankRows, selectHerdRows } from "./maternal-herd.ts";
import type { Mother, Product } from "./maternal-career.ts";
import type { SaleWeightQuality } from "./sale-weight-quality.ts";
const date=(n:number)=>new Date(Date.UTC(2020,0,1+n));
function mother(n:number,kg:number,ivv:number,active=true):Mother{
  const products:Product[]=[0,1,2].map(j=>{
    const d=date(j*ivv),key="FR"+String(n*100+j).padStart(10,"0");
    return {id:"p"+n+"-"+j,mereId:"m"+n,nunati:key,numeroNational:key,nutrav:String(n*100+j),nobovi:null,danais:d,sexbov:"M",statut:"SORTI",categorie:"VEAU_M",estGenisse:false,sevreFait:true,dateSevrage:date(j*ivv+200),pesees:[],sortie:{date:date(j*ivv+300),type:"ELEVAGE",categorieSortie:"VEAU",modeVente:"VIF",poids:kg,poidsVifVente:kg,poidsVif:null,poidsCarcasse:null,acheteur:"Test",prixDefinitifHT:kg*4,notes:"Poids payable après réfaction"}};
  });
  return {id:"m"+n,nutrav:String(n).padStart(4,"0"),nobovi:"Test "+n,danais:date(-1200),statut:active?"ACTIF":"SORTI",race:"BLONDE_AQUITAINE",notes:null,sortie:active?null:{date:date(1400)},veaux:products,velagesVache:products.map((p,j)=>({id:"v"+n+"-"+j,date:p.danais,qualificatif:"NORMAL",sousType:null,nombreVeaux:1,jumeaux:false,notes:null,pereNom:null,veau:p,veauxDetails:[{id:"d"+n+"-"+j,nunati:p.nunati,nutrav:p.nutrav,nom:null,sexe:"M",statut:"VIVANT",animal:p}]}))};
}
const ms=[mother(1,450,360),mother(2,400,380),mother(3,350,400),mother(4,300,390,false)];
test("tri IVV : seulement deux intervalles minimum, archives filtrables et rangs explicites",()=>{
  const rows=herdMaternalRows(ms,date(2200),"career");
  const present=selectHerdRows(rows,"presentes","ivv");
  assert.deepEqual(present.map(r=>r.id),["m1","m2","m3"]);
  assert.equal(rankRows(present,"ivv").get("m1"),1);
  assert.deepEqual(selectHerdRows(rows,"archives","numero").map(r=>r.id),["m4"]);
  assert.equal(rankRows(present.slice(0,2),"ivv").size,0);
});
test("la croissance comparée utilise au moins deux produits et exclut le lot",()=>{
  const rows=herdMaternalRows(ms,date(2200),"career");
  const first=rows.find(r=>r.id==="m1")!;
  assert.ok(first.growth!==null&&first.growth>0);
  assert.equal(first.payableCount,3);
  const quality=new Map<string,SaleWeightQuality>([["p1-0","lot_possible"],["p1-1","lot_confirme"]]);
  const after=herdMaternalRows(ms,date(2200),"career",quality).find(r=>r.id==="m1")!;
  assert.equal(after.payableCount,1);assert.equal(after.lotCount,2);assert.equal(after.growth,null);
  assert.equal(after.revenueHT,5400);assert.equal(after.lotPriceCount,2);
  assert.equal(after.kgYear,null);
});
test("sans période comparable ou données, aucun classement artificiel",()=>{
  const rows=herdMaternalRows(ms,date(2200),"recent");
  const sorted=selectHerdRows(rows,"toutes","croissance");
  assert.equal(rankRows(sorted,"croissance").size,0);
  assert.ok(sorted.every(r=>r.revenueHT===null&&r.ivv===null));
});
