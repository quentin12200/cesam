"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Baby, Check, ChevronRight, ClipboardList, Clock, RefreshCw, Stethoscope, Syringe, Tag, X } from "lucide-react";

type Kind = "velage" | "vaccin" | "soin" | "echo" | "identification" | "pesee";
type Task = {id:string; kind:Kind; title:string; subtitle:string; count:number; day:number|null; unit:string; detail:string; animals:string[]; group?:string; late?:boolean};
const tasks:Task[] = [
 {id:"v1",kind:"velage",title:"Alizée",subtitle:"7012 · Terme dépassé de 2 j",count:1,day:0,unit:"vache",detail:"Capteur posé · Vêlage à surveiller",animals:["7012 · Alizée"],late:true},
 {id:"v2",kind:"velage",title:"Brume",subtitle:"7038 · Terme aujourd’hui",count:1,day:0,unit:"vache",detail:"Surveillance du vêlage",animals:["7038 · Brume"]},
 {id:"crypto",kind:"vaccin",title:"Cryptium",subtitle:"Rappel · Adultes",count:6,day:0,unit:"animaux",group:"Adultes",detail:"Rappel prévu aujourd’hui",animals:["7011","7016","7023","7042","7057","7080"]},
 {id:"s1",kind:"soin",title:"Soin prévu",subtitle:"7024 · Ambre",count:1,day:0,unit:"animal",detail:"Action planifiée après une échographie",animals:["7024 · Ambre"]},
 {id:"id",kind:"identification",title:"Bouclage",subtitle:"Identification",count:3,day:0,unit:"veaux",detail:"Identifier les veaux concernés",animals:["8001","8002","8003"]},
 {id:"v3",kind:"velage",title:"Céleste",subtitle:"7055 · Terme prévu",count:1,day:2,unit:"vache",detail:"Préparer la surveillance",animals:["7055 · Céleste"]},
 {id:"bg",kind:"vaccin",title:"Bovigrip",subtitle:"Fin de fenêtre · Veaux",count:3,day:2,unit:"animaux",group:"Veaux",detail:"3 parmi 8 animaux prêts à vacciner",animals:["8005","8009","8014"]},
 {id:"rota",kind:"vaccin",title:"Rotavec",subtitle:"Fin de fenêtre · Adultes",count:2,day:3,unit:"animaux",group:"Adultes",detail:"2 parmi 9 animaux prêts à vacciner",animals:["7030","7034"]},
 {id:"s2",kind:"soin",title:"Contrôle",subtitle:"7081 · Nina",count:1,day:4,unit:"animal",detail:"Contrôle programmé",animals:["7081 · Nina"]},
 {id:"echo",kind:"echo",title:"Échographies",subtitle:"Séance à organiser",count:5,day:null,unit:"vaches",detail:"5 échographies à faire cette semaine, date à choisir",animals:["7010","7033","7040","7061","7072"]},
 {id:"pesee",kind:"pesee",title:"Pesée en cours",subtitle:"15 / 24 déjà pesés",count:9,day:null,unit:"restants",detail:"Reprendre la séance de pesée",animals:[]},
 {id:"mhe",kind:"vaccin",title:"MHE",subtitle:"Prêts · Veaux",count:12,day:null,unit:"animaux",group:"Veaux",detail:"Animaux dans la fenêtre de vaccination, sans échéance affichée dans cette simulation",animals:[]},
 {id:"nasal",kind:"vaccin",title:"Nasalgen",subtitle:"Prêts · Veaux",count:4,day:null,unit:"animaux",group:"Veaux",detail:"Animaux prêts à vacciner",animals:[]}
];
const meta = {
 velage:{label:"Vêlages",icon:Baby,color:"#E6A66C"},
 vaccin:{label:"Vaccins",icon:Syringe,color:"#D5E7BA"},
 soin:{label:"Soins",icon:Stethoscope,color:"#B6D7EF"},
 echo:{label:"Échos",icon:ClipboardList,color:"#C9DBCE"},
 identification:{label:"Identification",icon:Tag,color:"#E6D8F3"},
 pesee:{label:"Pesée",icon:ClipboardList,color:"#E1D9B6"},
};
const dates=["Aujourd’hui","Jeu. 24","Ven. 25","Sam. 26","Dim. 27","Lun. 28","Mar. 29"];
const dateText=(day:number|null)=>day===null?"À organiser":day===0?"Aujourd’hui":day===1?"Demain":"Dans "+day+" j";
export default function AccueilV4(){
 const [day,setDay]=useState(0);
 const [done,setDone]=useState<string[]>([]);
 const [active,setActive]=useState<Task|null>(null);
 const [group,setGroup]=useState<"Tous"|"Adultes"|"Veaux">("Tous");
 const pending=tasks.filter(t=>!done.includes(t.id));
 const daily=pending.filter(t=>t.day===day);
 const today=pending.filter(t=>t.day===0);
 const due=today.filter(t=>t.kind!=="identification");
 const upcoming=pending.filter(t=>t.day!==null && t.day>day).sort((a,b)=>(a.day??0)-(b.day??0));
 const ready=pending.filter(t=>t.day===null&&t.kind==="vaccin"&&(group==="Tous"||t.group===group));
 const work=pending.filter(t=>t.day===null&&t.kind!=="vaccin");
 const priority=daily.filter(t=>t.kind!=="identification");
 const extra=daily.filter(t=>t.kind==="identification");
 const progress=tasks.filter(t=>t.day===0).length-today.length;
 const total=tasks.filter(t=>t.day===0).length;
 function card(t:Task){
  const Icon=meta[t.kind].icon;
  return <button key={t.id} className={"task "+(t.late?"late":"")} onClick={()=>setActive(t)}><span className="glyph" style={{background:meta[t.kind].color}}><Icon size={20} strokeWidth={1.8}/></span><span className="task-main"><span className="eyebrow">{meta[t.kind].label}</span><strong>{t.title}</strong><small>{t.subtitle}</small></span><span className="task-count"><b>{t.count}</b><small>{t.unit}</small></span><ChevronRight size={17} className="chev"/></button>
 }
 return <main className="v4">
 <div className="wrap">
 <section className="hero">
  <div className="herotop"><div className="date"><span className="live"/> MERCREDI 23 DÉCEMBRE <span className="demo">V4 · DÉMO</span></div><button className="reset" onClick={()=>{setDone([]);setDay(0);setActive(null);setGroup("Tous")}} aria-label="Réinitialiser la simulation"><RefreshCw size={15}/></button></div>
  <div className="headline">
   <div className="caption-group"><h1><span className="priority-number">{due.length}</span> <span className="priority-label">{due.length===1?"priorité":"priorités"}<small>aujourd’hui</small></span></h1><div className="hero-upcoming"><span className="dot amber"/> {pending.filter(t=>t.day!==null&&t.day>0).length} à venir cette semaine</div></div>
   <div className="ring" style={{background:"conic-gradient(#d3ed9c "+progress/total*100+"%, #ffffff19 0)"}}><div><b>{progress}<i>/{total}</i></b><small>traitées</small></div></div>
  </div>
 </section>
 <section className="timeline" aria-label="Échéances sur sept jours"><div className="sectiontop timeline-title"><h2>7 jours</h2><span>Choisis un jour <ArrowDownRight size={13}/></span></div>
 <div className="days">{dates.map((d,i)=>{const a=pending.filter(t=>t.day===i);return <button key={i} aria-pressed={i===day} className={"day "+(i===day?"selected":"")} onClick={()=>setDay(i)}><span>{i===0?"Auj.":d.split(" ")[0]}</span><b>{23+i}</b><div className="daybars" aria-hidden="true">{a.length?Array.from({length:Math.min(a.length,5)},(_,n)=><i key={n} style={{background:i===0?"#fa8673":"#eab16d"}}/>):<i className="emptybar"/>}</div><small className="daycount">{a.length||"–"}</small></button>})}</div>
 </section>
 <div className="dashboard">
 <section className="focus"><div className="sectiontop"><h2>{day===0?"À faire aujourd’hui":dates[day]}</h2><span className="pill">{daily.length} échéances</span></div>
 {priority.length?<div className="focuscards">{priority.map(card)}</div>:<div className="quiet"><Check size={23}/> Aucune échéance prioritaire ce jour.</div>}
 {extra.length>0&&<div className="extra">{extra.map(card)}</div>}
 </section>
 <aside className="aside"><div className="sectiontop"><h2>Dans la semaine</h2><Clock size={17}/></div>
 <div className="weeklist">{upcoming.length?upcoming.slice(0,5).map(t=>{const Icon=meta[t.kind].icon;return <button key={t.id} onClick={()=>setActive(t)}><span className="mini-icon" style={{background:meta[t.kind].color}}><Icon size={17}/></span><span><b>{t.title}</b><small>{dateText(t.day)} · {t.count} {t.unit}</small></span><ArrowUpRight size={16}/></button>}):<p>Plus d’échéance datée après ce jour.</p>}</div>
 </aside>
 </div>
 <section className="work"><div className="sectiontop"><h2>À organiser</h2><span>Sans date imposée</span></div><div className="workgrid">{work.map(t=>{const Icon=meta[t.kind].icon;return <button key={t.id} onClick={()=>setActive(t)} className="workcard"><Icon size={23}/><ArrowUpRight size={19} className="corner"/><b>{t.count}</b><strong>{t.title}</strong><span>{t.subtitle}</span>{t.kind==="pesee"&&<div className="progress"><i style={{width:"62.5%"}}/></div>}</button>})}</div></section>
 <section className="vaccines"><div className="sectiontop"><h2>Prêts à vacciner</h2><span>Sans urgence datée</span></div><div className="seg">{(["Tous","Adultes","Veaux"] as const).map(g=><button key={g} aria-pressed={group===g} onClick={()=>setGroup(g)}>{g}</button>)}</div><div className="readygrid">{ready.length?ready.map(t=><button key={t.id} className="readycard" onClick={()=>setActive(t)}><Syringe size={18}/><b>{t.count}</b><strong>{t.title}</strong><small>{t.group}</small><ArrowUpRight size={16} className="corner"/></button>):<p>Aucun vaccin sans échéance affichée dans ce groupe.</p>}</div></section>
 <footer><span>Simulation · Aucune donnée réelle ni enregistrement</span><nav><Link href="/">Accueil actuel</Link><Link href="/accueil-v2">Comparer V2</Link><Link href="/accueil-v3">Comparer V3</Link></nav></footer>
 </div>
 {active&&<div className="overlay" onClick={()=>setActive(null)}><section role="dialog" aria-modal="true" aria-label={active.title} className="sheet" onClick={e=>e.stopPropagation()}><div className="sheet-head"><span className="pill">{meta[active.kind].label} · {dateText(active.day)}</span><button aria-label="Fermer" onClick={()=>setActive(null)}><X/></button></div><h2>{active.title}</h2><p>{active.subtitle}</p><div className="sheet-stat"><b>{active.count}</b> {active.unit}</div><p>{active.detail}</p>{active.animals.length>0&&<div className="animals">{active.animals.map(a=><span key={a}>{a}</span>)}</div>}<button className="primary" onClick={()=>{setDone(d=>d.includes(active.id)?d:[...d,active.id]);setActive(null)}}><Check size={20}/> Marquer traité (simulation)</button><small>Aucune opération réelle ne sera enregistrée.</small></section></div>}
 <style jsx>{`
 .v4{min-height:100vh;background:#f2f4ee;color:#192e28;font-family:inherit;padding:18px 16px 55px;box-sizing:border-box}.wrap{max-width:1080px;margin:auto}.top,.brand,.back,.herotop,.hero-foot,.sectiontop,.sheet-head{display:flex;align-items:center;justify-content:space-between}.top{margin:0 0 16px}.brand{gap:9px;font-weight:850;font-size:13px;letter-spacing:1.8px}.brandmark{background:#1b3d34;color:#d4efa3;border-radius:11px;width:34px;height:34px;display:grid;place-items:center;font-size:22px;letter-spacing:0;font-weight:700}.brand small{display:block;font-size:9px;letter-spacing:1.2px;font-weight:600;color:#687c70}.back{gap:5px;font-size:12px;color:#49635a;text-decoration:none}.hero{background:radial-gradient(ellipse at 92% 18%,#38634b 0,transparent 58%),linear-gradient(130deg,#142c26,#1b3e31);color:#f4f6ed;border-radius:26px;padding:22px;overflow:hidden}.date{display:flex;align-items:center;gap:7px;font-size:10px;font-weight:750;letter-spacing:1.1px}.live{height:8px;width:8px;background:#d3ed9c;border-radius:50%;box-shadow:0 0 12px #d3ed9c}.demo{border:1px solid #ffffff44;border-radius:20px;padding:4px 7px;font-size:9px}.reset{background:#ffffff13;border:1px solid #ffffff30;color:white;border-radius:50%;width:35px;height:35px;display:grid;place-items:center}.headline{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:30px 0 26px}.headline p{font-size:13px;color:#d4e5cf;margin:0 0 9px}.headline h1{font-size:clamp(47px,7vw,80px);letter-spacing:-.075em;line-height:.91;margin:0;font-weight:800}.headline h1 span{color:#d3ed9c}.headline .hero-caption{margin-top:15px;margin-bottom:0;color:#e3edd8}.ring{flex:0 0 auto;width:clamp(90px,18vw,148px);aspect-ratio:1;border-radius:50%;padding:7px;display:grid;place-items:center}.ring div{border-radius:50%;background:#244637;display:flex;width:100%;height:100%;flex-direction:column;justify-content:center;align-items:center}.ring b{font-size:clamp(25px,4vw,47px);letter-spacing:-.07em}.ring i{font-size:.5em;font-style:normal;color:#a8c0ab}.ring small{color:#d3e2d4;font-size:10px}.hero-foot{justify-content:flex-start;gap:18px;border-top:1px solid #ffffff24;padding-top:16px;flex-wrap:wrap;font-size:12px}.hero-foot span{display:flex;align-items:center;gap:7px}.dot{width:8px;height:8px;border-radius:50%}.red{background:#fa8673}.amber{background:#eab16d}.sectiontop{gap:8px;margin:0 0 12px}.sectiontop h2{font-size:18px;letter-spacing:-.035em;margin:0;font-weight:760}.sectiontop>span:not(.pill){font-size:11px;color:#65796e;display:flex;align-items:center;gap:3px}.timeline{margin:24px 0}.days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}.day{background:#fff;border:1px solid #e4e9e1;border-radius:15px;display:flex;align-items:center;flex-direction:column;gap:5px;padding:10px 0;min-width:0;color:#374d43;cursor:pointer}.day.selected{background:#1d4436;color:white;border-color:#1d4436;box-shadow:0 4px 12px #183e3425}.day>span{font-size:11px;font-weight:650}.day>b{font-size:23px;line-height:1}.day small{font-size:10px;opacity:.8}.daybars{height:6px;display:flex;gap:2px;max-width:90%}.daybars i{width:5px;border-radius:4px}.daybars .emptybar{width:12px;height:2px;background:#b7c8b7;align-self:center}.dashboard{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:22px}.pill{font-size:11px;background:#e0e9dc;border-radius:50px;padding:6px 10px;white-space:nowrap;color:#42634e;font-weight:650}.focuscards{display:grid;gap:8px}.task{width:100%;display:flex;align-items:center;text-align:left;gap:12px;background:#fff;border:1px solid #e1e8df;border-radius:17px;padding:13px;color:inherit;min-height:83px;cursor:pointer}.task.late{border-left:4px solid #c65a46}.glyph{width:42px;height:42px;flex-shrink:0;border-radius:13px;display:grid;place-items:center;color:#233c31}.task-main{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px}.eyebrow{font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:.8px;color:#637c6c}.task-main strong{font-size:20px;letter-spacing:-.04em;line-height:1.12}.task-main small{font-size:12px;color:#65776b}.task-count{flex-shrink:0;display:flex;flex-direction:column;align-items:center}.task-count b{font-size:27px;line-height:1;letter-spacing:-.05em}.task-count small{font-size:10px;color:#63766a}.chev{color:#60796c;flex-shrink:0}.extra{margin-top:8px}.extra .task{background:#f9faf7;min-height:65px}.quiet{display:flex;align-items:center;gap:10px;color:#536d5b;background:#fff;border-radius:16px;padding:22px}.aside .weeklist{border-radius:18px;background:#e5ebe1;padding:7px 10px}.weeklist button{display:flex;align-items:center;gap:9px;background:transparent;border:0;border-bottom:1px solid #d5ded2;width:100%;text-align:left;color:#294536;padding:12px 3px;cursor:pointer}.weeklist button:last-child{border-bottom:0}.mini-icon{height:32px;width:32px;border-radius:10px;display:grid;place-items:center;flex-shrink:0}.weeklist button>span:nth-child(2){flex:1;display:flex;flex-direction:column;gap:4px}.weeklist b{font-size:14px}.weeklist small{color:#65776b;font-size:11px}.weeklist p{padding:10px;font-size:13px}.work,.vaccines{margin-top:24px}.workgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.workcard{min-height:155px;border:0;border-radius:20px;background:#dbe7d6;position:relative;text-align:left;padding:16px;display:flex;flex-direction:column;align-items:flex-start;color:#244636;cursor:pointer}.workcard:nth-child(2){background:#e7e4d7;color:#504932}.workcard>b,.readycard>b{font-size:43px;letter-spacing:-.07em;font-weight:800;line-height:1.1;margin-top:8px}.workcard strong,.readycard strong{font-size:15px;letter-spacing:-.03em}.workcard span,.readycard small{font-size:11px;opacity:.8;margin-top:3px}.corner{position:absolute;right:13px;top:15px}.progress{height:5px;background:#625d4226;border-radius:10px;margin-top:12px;width:100%}.progress i{background:#776e42;height:100%;display:block;border-radius:10px}.seg{display:flex;gap:5px;margin-bottom:11px}.seg button{background:#e4eae0;color:#516b59;padding:7px 13px;border:0;border-radius:30px;font-size:12px;cursor:pointer}.seg button[aria-pressed=true]{background:#244637;color:#fff}.readygrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:9px}.readycard{background:white;border:1px solid #e1e8df;border-radius:17px;padding:13px;position:relative;text-align:left;display:flex;flex-direction:column;color:#365b45;cursor:pointer}.readygrid p{font-size:13px;color:#61776a}.v4 footer{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:10px;color:#627567;margin-top:26px}.v4 nav{display:flex;gap:12px}.v4 nav a{color:#315f46}.overlay{position:fixed;inset:0;z-index:9999;background:#11251f83;display:flex;align-items:center;justify-content:center;padding:16px}.sheet{background:#f7f9f4;width:min(100%,480px);max-height:85dvh;overflow:auto;border-radius:24px;padding:22px;box-shadow:0 15px 65px #12281f33}.sheet-head button{border:0;background:#e1e9de;color:#234637;border-radius:50%;height:37px;width:37px;display:grid;place-items:center}.sheet h2{font-size:36px;margin:16px 0 0;letter-spacing:-.05em}.sheet p{color:#5d7464;font-size:14px;margin:7px 0 12px}.sheet-stat{font-size:17px;background:#e5ede0;border-radius:16px;padding:14px;color:#284f38}.sheet-stat b{font-size:45px;letter-spacing:-.06em}.animals{display:flex;gap:6px;flex-wrap:wrap;margin:15px 0}.animals span{background:white;border:1px solid #dce5d8;border-radius:10px;padding:8px 10px;font-weight:650;font-size:13px}.primary{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;background:#214936;color:white;border:0;border-radius:14px;font-weight:700;font-size:15px;margin:14px 0 8px;cursor:pointer}.sheet>small{font-size:10px;color:#65776a}.v4 button:focus-visible,.v4 a:focus-visible{outline:3px solid #8e9e55;outline-offset:3px}.task:hover,.readycard:hover,.workcard:hover{filter:brightness(.98)}@media(max-width:680px){.dashboard{grid-template-columns:1fr;gap:21px}.hero{padding:18px}.headline{padding:26px 0 22px}.date{font-size:9px;letter-spacing:.6px}.v4{padding:12px 12px 45px}.task-main strong{font-size:19px}.overlay{align-items:flex-end;padding:0}.sheet{border-radius:25px 25px 0 0;padding:20px 20px max(21px,env(safe-area-inset-bottom))}.ring{width:105px}.hero-foot{gap:12px}.sectiontop h2{font-size:17px}}

 /* V4 dense : la place revient aux échéances, pas au titre. */
 .v4{padding-top:12px}
 .hero{border-radius:20px;padding:13px 17px}
 .herotop{min-height:26px}
 .date{font-size:10px;letter-spacing:.65px;white-space:nowrap;gap:6px}
 .demo{font-size:9px;padding:3px 6px}
 .reset{width:28px;height:28px;flex-shrink:0}
 .headline{padding:10px 0 2px;gap:12px;align-items:center}
 .headline h1{display:flex;align-items:center;gap:9px;font-size:inherit;line-height:1;letter-spacing:normal}
 .headline h1 .priority-number{color:#d3ed9c;font-size:44px;font-weight:800;letter-spacing:-.07em}
 .headline h1 .priority-label{color:#f4f6ed;font-size:20px;font-weight:730;letter-spacing:-.035em;display:flex;flex-direction:column;gap:3px}
 .priority-label small{font-size:12px;font-weight:550;letter-spacing:0;color:#d2e3cf}
 .hero-upcoming{font-size:11px;color:#d9e7d4;display:flex;align-items:center;gap:5px;margin:6px 0 0 2px}
 .ring{width:68px;padding:4px;box-sizing:border-box}
 .ring b{font-size:25px;line-height:1.05}
 .ring small{font-size:9px}
 .timeline{margin:12px 0 16px}
 .timeline-title{margin-bottom:6px}
 .timeline-title h2{font-size:13px}
 .days{gap:5px}
 .day{padding:6px 0;gap:2px;border-radius:11px;min-height:53px;box-sizing:border-box}
 .day>span{font-size:10px}
 .day>b{font-size:19px}
 .daybars{height:4px;margin:2px 0 0}
 .daybars i{width:4px}
 .daycount{display:none}
 .day::after{content:none}
 .focus .sectiontop{margin-bottom:7px}
 .task{padding:8px 11px;min-height:62px;border-radius:14px;gap:9px}
 .glyph{width:35px;height:35px;border-radius:10px}
 .task-main{gap:2px}
 .eyebrow{font-size:9px;letter-spacing:.55px}
 .task-main strong{font-size:17px}
 .task-main small{font-size:11px}
 .task-count b{font-size:23px}
 .task-count small{font-size:9px}
 .focuscards{gap:6px}
 .extra{margin-top:6px}
 .extra .task{min-height:54px}
 @media(max-width:680px){
  .v4{padding:8px 10px 60px}
  .hero{border-radius:17px;padding:10px 12px}
  .headline{padding:7px 0 0}
  .headline h1 .priority-number{font-size:39px}
  .headline h1 .priority-label{font-size:19px}
  .ring{width:61px}
  .ring b{font-size:23px}
  .ring small{font-size:8px}
  .timeline{margin:10px 0 13px}
  .day{border-radius:10px;min-height:48px}
  .day>b{font-size:17px}
  .day>span{font-size:9px}
  .focus .sectiontop h2{font-size:16px}
  .task{padding:7px 9px;min-height:57px;gap:8px}
  .task-main strong{font-size:16px}
  .glyph{width:32px;height:32px;border-radius:9px}
  .task-count b{font-size:22px}
 }
 @media(max-width:350px){.date{font-size:8px;gap:4px}.headline h1 .priority-label{font-size:17px}.demo{font-size:8px}}

 `}</style>
 </main>
}
