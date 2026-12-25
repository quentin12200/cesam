export type CorrectionLog = {id:string;type:string;createdAt:Date;revertData:string};
type Step={op?:string;model?:string;where?:{id?:string;nutrav?:string};data?:Record<string,unknown>};
export type CorrectionCalf={id:string;nutrav:string;statut:string;dateSevrage:Date};
export type CorrectionMother={id:string;nutrav:string;tarieFaite:boolean;dateTarie:Date|null;cycleId:string};
const exactWeaningTypes=["SEVRAGE","SEVRAGE_TARISSEMENT_AUTO","SEVRAGE_TARISSEMENT"];
const autoTypes=["SEVRAGE_TARISSEMENT_AUTO","SEVRAGE_TARISSEMENT"];
function steps(log:CorrectionLog):Step[]{
 try{const x=JSON.parse(log.revertData);return (Array.isArray(x)?x:[x]).filter(s=>s&&typeof s==="object");}catch{return [];}
}
function touches(s:Step,field:string,related:string){
 return s.op==="update"&&s.model==="animal"&&s.data!==undefined&&s.data!==null&&typeof s.data==="object"&&!Array.isArray(s.data)&&(field in s.data||related in s.data);
}
function sameAnimal(s:Step,id:string,nutrav:string){
 return s.where?.id===id||(!s.where?.id&&s.where?.nutrav===nutrav);
}
export function planWeaningCorrection(calf:CorrectionCalf,mother:CorrectionMother|null,logs:CorrectionLog[]){
 const sorted=[...logs].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||b.id.localeCompare(a.id));
 // The latest matching entry may itself be ambiguous: do not skip it to undo
 // an older action. An old short work number is not evidence of identity.
 const latestCalf=sorted.find(l=>steps(l).some(s=>sameAnimal(s,calf.id,calf.nutrav)&&touches(s,"sevreFait","dateSevrage")));
 const exact=latestCalf&&exactWeaningTypes.includes(latestCalf.type)&&Math.abs(latestCalf.createdAt.getTime()-calf.dateSevrage.getTime())<=24*60*60*1000
  ? steps(latestCalf):[];
 const calfStep=exact.find(s=>s.where?.id===calf.id&&touches(s,"sevreFait","dateSevrage")&&s.data?.sevreFait===false&&s.data.dateSevrage==null&&Object.keys(s.data).every(k=>["sevreFait","dateSevrage"].includes(k)));
 const other=exact.filter(s=>s!==calfStep);
 const motherStep=other.length===1&&mother&&other[0].where?.id===mother.id&&touches(other[0],"tarieFaite","dateTarie")&&other[0].data?.tarieFaite===false?other[0]:null;
 const exactOnly=Boolean(calfStep&&((other.length===0)||(other.length===1&&autoTypes.includes(latestCalf?.type??"")&&other[0].op==="update"&&other[0].model==="animal"&&other[0].where?.id&&other[0].data?.tarieFaite===false&&Object.keys(other[0].data).every(k=>["tarieFaite","dateTarie"].includes(k)))));
 const originalLogId=exactOnly?latestCalf!.id:null;
 const latestMother=mother?sorted.find(l=>steps(l).some(s=>sameAnimal(s,mother.id,mother.nutrav)&&touches(s,"tarieFaite","dateTarie"))):null;
 const restoreMother=Boolean(calf.statut==="ACTIF"&&mother?.tarieFaite&&mother.dateTarie?.getTime()===calf.dateSevrage.getTime()&&originalLogId&&latestMother?.id===originalLogId&&motherStep&&autoTypes.includes(latestCalf?.type??"")&&motherStep.data?.dateTarie==null);
 return {originalLogId,restoreMother,motherCurrentlyTarie:Boolean(mother?.tarieFaite),latestMotherLogId:latestMother?.id??null};
}
