import test from "node:test";import assert from "node:assert/strict";import {candidateOwnPerformance,renewalAdvice,preselectionTarget,renewalMotherLink,isRenewalCandidate} from "./renewal-decision.ts";
const birth=new Date("2025-01-01");
test("Pas de poids de naissance inventé; GMQ uniquement entre deux vraies pesées",()=>{const p=candidateOwnPerformance(birth,[{date:new Date("2025-03-01"),poids:100},{date:new Date("2025-06-01"),poids:192}]);assert.equal(p.gmq,1000);assert.equal(p.ageDays,151);assert.equal(p.weight,192);});
test("Une seule pesée ou intervalle trop court ne donnent pas un GMQ",()=>{assert.equal(candidateOwnPerformance(birth,[{date:new Date("2025-03-01"),poids:100}]).gmq,null);assert.equal(candidateOwnPerformance(birth,[{date:new Date("2025-03-01"),poids:100},{date:new Date("2025-03-12"),poids:120}]).gmq,null);});
const excellent={ivv:380,ivvCount:3,knownBirths:4,loss:0,knownDifficult:4,difficult:0,growth:8,growthCount:3,uncertainLinks:0};
test("La proposition indique des atouts documentés, jamais une décision",()=>{const a=renewalAdvice(excellent);assert.equal(a.level,"priority");assert.ok(a.strengths.length>=2);});
test("Une difficulté reste visible même avec de bons atouts",()=>assert.equal(renewalAdvice({...excellent,difficult:1}).level,"review"));
test("Pas de données ou de lien sûr : aucune mauvaise note",()=>{assert.equal(renewalAdvice(null).level,"insufficient");assert.equal(renewalAdvice(excellent,true).level,"insufficient");assert.equal(renewalAdvice({...excellent,ivvCount:1,growthCount:1,knownBirths:0,knownDifficult:0}).level,"insufficient");});

test("Présélection réversible seulement pour une velle active sans vêlage",()=>{
 const v={sexbov:"F",statut:"ACTIF",effectiveCategory:"VELLE",hasCalving:false};
 assert.equal(preselectionTarget(v,"preselectionner"),"PRESELECTION_GENISSE");
 assert.equal(preselectionTarget({...v,effectiveCategory:"PRESELECTION_GENISSE"},"retirer"),"VELLE");
 for(const invalid of [{...v,sexbov:"M"},{...v,statut:"SORTI"},{...v,hasCalving:true},{...v,effectiveCategory:"PETITE_GENISSE"}])assert.equal(preselectionTarget(invalid,"preselectionner"),null);
 assert.equal(preselectionTarget(v,"retirer"),null);
});

test("Concordance mère par ID, y compris jumeaux, jamais un numéro approximatif",()=>{
 assert.deepEqual(renewalMotherLink(null,["m1","m1"]),{id:"m1",conflict:false});
 assert.deepEqual(renewalMotherLink("m1",["m2"]),{id:null,conflict:true});
 assert.deepEqual(renewalMotherLink(null,[]),{id:null,conflict:false});
});
test("Le bloc de renouvellement concerne seulement les femelles vivantes candidates",()=>{
 const a={sexbov:"F",statut:"ACTIF",effectiveCategory:"VELLE",hasCalving:false};
 for(const cat of ["VELLE","PRESELECTION_GENISSE","PETITE_GENISSE","MOYENNE_GENISSE","GRANDE_GENISSE"]) assert.equal(isRenewalCandidate({...a,effectiveCategory:cat}),true);
 for(const invalid of [{...a,sexbov:"M"},{...a,statut:"SORTI"},{...a,hasCalving:true},{...a,effectiveCategory:"ENGRAISSEMENT"},{...a,effectiveCategory:"VACHE"}])assert.equal(isRenewalCandidate(invalid),false);
});
