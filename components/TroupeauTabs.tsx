"use client";

import CalvingIcon from "@/components/CalvingIcon";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/troupeau", label: "Animaux" },
  { href: "/reproduction", label: "Reproduction" },
  { href: "/velage", label: "Vêlages" },
  { href: "/stabulation", label: "Lieux de vie" },
];

export default function TroupeauTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Vues du troupeau" className="grid grid-cols-4 rounded-xl bg-gray-100 p-1">
      {tabs.map((tab) => {
        const active =
          pathname === tab.href ||
          (tab.href === "/troupeau" && pathname.startsWith("/troupeau/"));
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 min-w-0 items-center justify-center rounded-lg px-1 py-2 text-center text-[11px] font-semibold leading-tight transition sm:px-2 sm:text-sm ${
              active ? "bg-white text-green-800 shadow-sm" : "text-gray-500 hover:text-gray-800"
            } ${active && tab.href === "/velage" ? "flex-col gap-0.5 sm:flex-row sm:gap-1" : ""}`}
          >
            {active && tab.href === "/velage" && <CalvingIcon size={34} />}
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
