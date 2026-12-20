export function stadeVaccinCarnet(label?: string | null, type?: string | null): string | null {
  const etape = label?.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim() ?? "";
  const code = type?.toUpperCase() ?? "";
  if (/\bentretien\b/.test(etape) || code === "ENTRETIEN") return "Entretien";
  // Un libellé de rappel documenté est plus précis que le code historique PRIMO_2.
  if (/\brappel\b/.test(etape) || code === "RAPPEL") return "Rappel";
  if (/\bprimo/.test(etape) || /^PRIMO(?:_[0-9]+)?$/.test(code)) return "Primo";
  return null;
}

