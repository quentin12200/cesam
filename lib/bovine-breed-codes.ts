// Ministère de l’Agriculture, Identification bovine, annexe v1.20, § 7.5.2.
// https://info.agriculture.gouv.fr/gedei/site/bo-agri/document_administratif-028e962d-5192-42fe-934b-84937c379c2e/telechargement#page=32
// Les codes supprimés et 00 (réservé à un cas spécifique) ne sont pas proposés.
export const BOVINE_BREED_CODES: Readonly<Record<string, string>> = Object.freeze({
  "10": "Bison",
  "11": "Pirenaica",
  "12": "Abondance",
  "13": "Wagyu",
  "14": "Aubrac",
  "15": "Jersiaise",
  "17": "Angus",
  "18": "Ayrshire",
  "19": "Pie rouge",
  "20": "Buffle",
  "21": "Brune",
  "23": "Salers",
  "24": "Bazadaise",
  "25": "Blanc bleu",
  "26": "Bordelaise",
  "29": "Bretonne pie noire",
  "30": "Aurochs reconstitue",
  "31": "Tarentaise",
  "32": "Chianina",
  "33": "Lourdaise",
  "34": "Limousine",
  "35": "Simmental française",
  "36": "Corse",
  "37": "Raço di biou",
  "38": "Charolaise",
  "39": "Croisé",
  "41": "Rouge des prés",
  "42": "Dairy shorthorn",
  "43": "Armoricaine",
  "44": "Autres races traites étrangères",
  "45": "South devon",
  "46": "Montbéliarde",
  "48": "Autres races allaitantes étrangères",
  "49": "Marchigiana",
  "51": "Brave",
  "52": "Bleue du nord",
  "53": "Villard-de-Lans",
  "54": "N'dama",
  "55": "Créole",
  "56": "Normande",
  "57": "Vosgienne",
  "58": "Maraîchine",
  "61": "Béarnaise",
  "63": "Rouge flamande",
  "65": "Ferrandaise",
  "66": "Prim’Holstein",
  "69": "Froment du Léon",
  "71": "Parthenaise",
  "72": "Gasconne",
  "73": "Galloway",
  "74": "Guernesey",
  "75": "Piémontaise",
  "76": "Nantaise",
  "77": "Mirandaise (Gasconne aréolée)",
  "78": "Gelbvieh",
  "79": "Blonde d’Aquitaine",
  "80": "Moka",
  "81": "Brahman",
  "82": "Hérens",
  "85": "Hereford",
  "86": "Highland cattle",
  "88": "Saosnoise",
  "92": "Canadienne",
  "95": "INRA 95",
  "97": "Casta (Aure et Saint-Girons)"
});

function normalizedBreed(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'").trim().toLowerCase();
}

export function bovineBreedMatches(query: string) {
  const term = normalizedBreed(query);
  if (!term) return [];
  return Object.entries(BOVINE_BREED_CODES)
    .filter(([code, name]) => code.startsWith(term) || normalizedBreed(name).startsWith(term));
}

export function exactBovineBreedCode(query: string) {
  const term = normalizedBreed(query);
  return bovineBreedMatches(query).find(([code, name]) => code === term || normalizedBreed(name) === term)?.[0] ?? null;
}
