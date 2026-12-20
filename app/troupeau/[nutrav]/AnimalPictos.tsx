import { Flame, Dna, Weight, ClipboardPlus } from "lucide-react";

export const pictos = {
  chaleur: <Flame />,
  saillie: <Dna />,
  echo: <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M12 17v4m-4 0h8M6 10h3l2-4 2.5 8 2-4H18"/></svg>,
  velage: <svg viewBox="0 0 24 24"><path d="M6 8C1 4 0 10 6 11m12-3c5-4 6 2 0 3M6 16V9c0-6 12-6 12 0v7M9 10v1m6-1v1"/><rect x="5" y="14" width="14" height="7" rx="3.5"/><path d="M9 17v1m6-1v1"/></svg>,
  evenement: <ClipboardPlus />,
  parage: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor" fillOpacity=".22">
        <path d="M10.5 3.2C10.5 1.9 9.5 1.6 8.5 2.5 5 5.6 2 11.5 2 16.4 2 20 4.1 21.7 7.3 21.2 9.3 20.9 10 19.6 10 17Z"/>
        <path d="M13.5 3.2C13.5 1.9 14.5 1.6 15.5 2.5 19 5.6 22 11.5 22 16.4 22 20 19.9 21.7 16.7 21.2 14.7 20.9 14 19.6 14 17Z"/>
      </g>
    </svg>
  ),
  pesee: <Weight />,
};

