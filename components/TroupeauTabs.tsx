"use client";

import CalvingIcon from "@/components/CalvingIcon";
import { CowHeadIcon, ReproductionIcon, StabulationIcon } from "@/components/TroupeauIcons";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/troupeau", label: "Animaux", icon: CowHeadIcon, iconSize: 27 },
  { href: "/reproduction", label: "Reproduction", icon: ReproductionIcon, iconSize: 29 },
  { href: "/velage", label: "Vêlages", icon: CalvingIcon, iconSize: 38 },
  { href: "/stabulation", label: "Lieux de vie", icon: StabulationIcon, iconSize: 36 },
];

export default function TroupeauTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Vues du troupeau" className="grid grid-cols-4 rounded-xl bg-gray-100 p-1">
      {tabs.map(({ href, label, icon: Icon, iconSize }) => {
        const active =
          pathname === href ||
          (href === "/troupeau" && pathname.startsWith("/troupeau/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={active ? label : undefined}
            className={`flex h-11 min-w-0 items-center justify-center rounded-lg px-1 text-center text-[11px] font-semibold leading-tight transition sm:px-2 sm:text-sm ${
              active ? "bg-white text-green-800 shadow-sm" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {active ? <Icon size={iconSize} className="shrink-0" /> : label}
          </Link>
        );
      })}
    </nav>
  );
}
