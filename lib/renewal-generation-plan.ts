export type GenerationDraft={campaign:number;assignments:Record<string,number>;revision:string|null};
export type GenerationBand="a_terminer"|"grande"|"moyenne"|"petite"|"future"|"non_affectee";
const year=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=2000&&v<=2100;
export function generationBand(target:number|undefined|null,campaign:number):GenerationBand{
 if(!year(target))return "non_affectee";
 if(target<campaign)return "a_terminer";
 if(target===campaign)return "grande";
 if(target===campaign+1)return "moyenne";
 if(target===campaign+2)return "petite";
 return "future";
}
export function readGenerationDraft(raw:string|null|undefined,fallback:number):GenerationDraft{
 try{const source=JSON.parse(raw||"{}").renewalGenerationDraft;
 if(!source||!year(source.campaign)||typeof source.assignments!=="object"||source.assignments===null||Array.isArray(source.assignments))return {campaign:fallback,assignments:{},revision:null};
 return {campaign:source.campaign,assignments:Object.fromEntries(Object.entries(source.assignments).filter(([,v])=>year(v))) as Record<string,number>,revision:typeof source.revision==="string"?source.revision:null};
 }catch{return {campaign:fallback,assignments:{},revision:null};}
}
export function validateGenerationDraft(body:unknown):GenerationDraft|null{
 if(!body||typeof body!=="object")return null;
 const x=body as Partial<GenerationDraft>;
 if(!year(x.campaign)||!x.assignments||typeof x.assignments!=="object"||Array.isArray(x.assignments)||!(x.revision===null||typeof x.revision==="string"))return null;
 const entries=Object.entries(x.assignments);
 if(entries.length>500||entries.some(([k,v])=>!k||k.length>120||!year(v)))return null;
 return {campaign:x.campaign,assignments:Object.fromEntries(entries),revision:x.revision};
}
export function mergeGenerationDraft(raw:string|null|undefined,draft:GenerationDraft):string{
 const config=JSON.parse(raw||"{}");
 return JSON.stringify({...config,renewalGenerationDraft:draft});
}
