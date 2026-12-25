"use client";

import { momentDuJour } from "@/lib/moments-cesam";

/** A purely decorative, noninteractive miniature: never covers a farm task. */
export default function MomentCesam({ todayIso }: { todayIso: string }) {
  const moment = momentDuJour(todayIso);
  if (!moment) return null;
  const name = moment === "noel" ? "Joyeux Noël !" : moment === "nouvel-an" ? "Bonne année !" : "Un petit clin d’œil";
  const spark = (x: number, y: number) => <path d={`M${x-3} ${y}h6 M${x} ${y-3}v6`} />;
  return (
    <span className="cesam-moment" title={name} aria-hidden="true">
      <svg key={todayIso} viewBox="0 0 48 30" fill="none" stroke="#f2e7c7" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className="cesam-moment-art">
        {moment === "noel" && <>
          <path d="M24 4 15 14h5l-8 9h24l-8-9h5L24 4Z" fill="#9bbba4" stroke="#bdd5ad"/>
          <path d="M24 24v4" stroke="#dfc08a"/><circle cx="24" cy="3" r="1.6" fill="#ffdd91" stroke="none"/>
          <g className="moment-glint" stroke="#f7e4b7">{spark(8,7)}{spark(40,13)}<circle cx="13" cy="27" r=".7"/><circle cx="37" cy="4" r=".7"/></g>
          <circle cx="20" cy="18" r="1" fill="#eacb8f" stroke="none"/><circle cx="27" cy="21" r="1" fill="#eacb8f" stroke="none"/>
        </>}
        {moment === "nouvel-an" && <g className="moment-glint" stroke="#f4d18e">
          <path d="M24 3v6m0 12v6M12 15h6m12 0h6M16 7l4 4m8 8 4 4m0-16-4 4m-8 8-4 4"/>
          <circle cx="24" cy="15" r="2" fill="#f4d18e"/>{spark(7,7)}{spark(41,23)}
        </g>}
        {moment === "flocon" && <g className="moment-drift"><path d="M24 3v24M14 9l20 12m0-12L14 21M20 6l4 4 4-4M20 24l4-4 4 4M13 14l5-1-1-5m18 8-5 1 1 5m4-8-5-1 1-5M13 16l5 1-1 5" stroke="#e1eee9"/>{spark(7,8)}{spark(41,23)}</g>}
        {moment === "fleur" && <g className="moment-sway"><path d="M24 26V15m0 8c-5-6-10-4-10-4 2 5 6 6 10 5m0-3c4-5 9-5 9-5-1 5-5 7-9 7" stroke="#a9c7a6"/><path d="M24 8c-9-9-14 3-6 5-7 7 3 12 6 4 3 8 13 3 6-4 8-2 3-14-6-5Z" fill="#e5c4aa" stroke="none"/><circle cx="24" cy="12.5" r="2.5" fill="#eacb8f" stroke="none"/>{spark(39,7)}</g>}
        {moment === "hirondelle" && <g className="moment-flight"><path d="M5 10c6-1 11 1 17 7C22 7 27 3 34 3c-3 4-5 8-5 12 6-3 10-1 13 2l-8 1 7 6-12-3c-7 3-13 1-24-11Z" fill="#d7e6d3" stroke="none"/><path d="M7 25h10" stroke="#a9c7a6"/></g>}
        {moment === "feuille" && <g className="moment-sway"><path d="M12 25C8 8 25 6 39 5c-2 13-9 23-22 19Z" fill="#c6a575" stroke="none"/><path d="M10 28 33 10m-13 8 1-8m3 5 8 1" stroke="#f5e1b4"/></g>}
        {moment === "vache" && <g className="moment-peek" stroke="#e9ddbd"><path d="M17 8 12 4c0 4 1 6 3 7m16-3 5-4c0 4-1 6-3 7M15 12c-8-4-10 3-3 5l4-1m17-4c8-4 10 3 3 5l-4-1" fill="#cbb89a"/><path d="M16 11c0-5 16-5 16 0l1 11c0 7-18 7-18 0Z" fill="#cbb89a"/><rect x="17" y="19" width="14" height="8" rx="4" fill="#ebd5b9"/><path d="M20 23h1m6 0h1" stroke="#795d48"/><g className="moment-blink" stroke="#26463b"><path d="M20 15h.8m6.4 0h.8" strokeWidth="2.4"/></g></g>}
        {moment === "etoiles" && <g className="moment-glint" stroke="#f4d18e"><path d="M24 4c0 7-5 11-11 11 6 0 11 4 11 11 0-7 5-11 11-11-6 0-11-4-11-11Z" fill="#f4d18e" stroke="none"/>{spark(8,7)}{spark(40,24)}<circle cx="37" cy="5" r=".8"/></g>}
      </svg>
      <style jsx>{`
        .cesam-moment{display:inline-flex;align-items:center;justify-content:center;height:26px;width:42px;flex:0 1 42px;min-width:24px;margin-left:auto;margin-right:5px;pointer-events:none}
        .cesam-moment-art{width:100%;height:100%;overflow:visible}
        .moment-glint{transform-origin:24px 15px;animation:momentGlint 2.4s ease-in-out 1}
        .moment-drift,.moment-flight{animation:momentDrift 2s ease-out 1}
        .moment-sway{transform-origin:24px 27px;animation:momentSway 2.2s ease-in-out 1}
        .moment-peek{animation:momentPeek 1.1s ease-out 1}
        .moment-blink{transform-origin:24px 15px;animation:momentBlink 2.4s ease-in-out 1}
        @keyframes momentGlint{0%,100%{opacity:1;transform:scale(1)}45%{opacity:.55;transform:scale(.88)}65%{opacity:1;transform:scale(1.12)}}
        @keyframes momentDrift{from{transform:translate(-5px,3px);opacity:.2}to{transform:translate(0,0);opacity:1}}
        @keyframes momentSway{0%,100%{transform:rotate(0)}40%{transform:rotate(-9deg)}70%{transform:rotate(5deg)}}
        @keyframes momentPeek{from{transform:translateY(4px);opacity:.3}to{transform:translateY(0);opacity:1}}
        @keyframes momentBlink{0%,60%,77%,100%{transform:scaleY(1)}68%{transform:scaleY(.15)}}
        @media(max-width:350px){.cesam-moment{width:26px;flex-basis:26px;margin-right:3px}}
        @media(prefers-reduced-motion:reduce){.cesam-moment-art g{animation:none!important}}
        @media print{.cesam-moment{display:none}}
      `}</style>
    </span>
  );
}
