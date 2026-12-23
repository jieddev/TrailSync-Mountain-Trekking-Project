import { readFile } from "node:fs/promises";

// Philippine barangays, cities, municipalities and provinces for address
// suggestions, from the PSGC. Rebuild the file with src/scripts/build-psgc.ts.
const AREAS_FILE = new URL("../../assets/psgc/areas.json", import.meta.url);

export type PsgcArea = { region: string; city: string; within: string; barangays: string[] };
export type PsgcData = { source: string; release: string; areas: PsgcArea[] };

export type Place = { name: string; within: string };

export const MIN_QUERY_LENGTH = 3;
const MAX_QUERY_LENGTH = 100;
const MAX_RESULTS = 6;
// Most hikers live near the trails, so Eastern Visayas wins between equal matches.
const HOME_REGION = "08";

type Entry = Place & {
  // Normalized with a leading space, so " orm" finds a word starting with "orm".
  nameKey: string;
  fullKey: string;
  // 0 city or municipality, 1 province, 2 barangay: bigger places first.
  level: number;
  isHome: boolean;
};

const ABBREVIATIONS: Record<string, string> = { brgy: "barangay", bgy: "barangay", pob: "poblacion", sto: "santo", sta: "santa" };
// Words people add or leave out, such as "Brgy. Cabintan" or "City of Ormoc".
const OPTIONAL_WORDS = new Set(["barangay", "city", "of", "province", "philippines"]);

// Lowercase words without accents or punctuation: "Las Piñas" becomes las, pinas.
function wordsOf(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => ABBREVIATIONS[word] ?? word);
}

const keyOf = (text: string) => ` ${wordsOf(text).join(" ")}`;

function entriesFrom({ areas }: PsgcData): Entry[] {
  const entry = (name: string, within: string, level: number, region: string): Entry => ({
    name, within, level, isHome: region === HOME_REGION, nameKey: keyOf(name), fullKey: keyOf(`${name} ${within}`),
  });
  const provinces = new Map(areas.filter((area) => area.within && !area.within.includes(",")).map((area) => [area.within, area.region]));
  return [
    ...[...provinces].map(([name, region]) => entry(name, "", 1, region)),
    ...areas.flatMap((area) => {
      const city = area.within ? `${area.city}, ${area.within}` : area.city;
      return [
        entry(area.city, area.within, 0, area.region),
        ...area.barangays.map((barangay) => entry(barangay, city, 2, area.region)),
      ];
    }),
  ];
}

let loading: Promise<Entry[]> | null = null;

function loadEntries() {
  loading ??= readFile(AREAS_FILE, "utf8")
    .then((text) => entriesFrom(JSON.parse(text) as PsgcData))
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}

// Numbers must match in full: "Barangay 1" is not Barangay 100.
const matches = (entry: Entry, word: string) =>
  /^\d+$/.test(word) ? `${entry.fullKey} `.includes(` ${word} `) : entry.fullKey.includes(` ${word}`);

// How well the name itself matches: 0 whole name, 1 its start,
// 2 a later word, 3 only the city or province matches.
function nameRank(entry: Entry, words: string[]) {
  const nameWords = entry.nameKey.trim().split(" ").filter((word) => !OPTIONAL_WORDS.has(word));
  // The typed words may go on to the city: "cabintan ormoc".
  if (nameWords.length > 0 && nameWords.length <= words.length && nameWords.every((word, index) => word === words[index])) return 0;
  if (entry.nameKey.startsWith(` ${words[0]}`)) return 1;
  return entry.nameKey.includes(` ${words[0]}`) ? 2 : 3;
}

// Places where every typed word starts a word of the address, best first.
export async function searchPlaces(query: string): Promise<Place[]> {
  const text = query.trim().slice(0, MAX_QUERY_LENGTH);
  if (text.length < MIN_QUERY_LENGTH) return [];
  const allWords = wordsOf(text);
  const required = allWords.filter((word) => !OPTIONAL_WORDS.has(word));
  const words = required.length > 0 ? required : allWords;
  if (words.length === 0) return [];

  const typed = ` ${allWords.join(" ")}`;
  return (await loadEntries())
    .filter((entry) => words.every((word) => matches(entry, word)))
    .map((entry) => ({ entry, rank: nameRank(entry, words) }))
    .sort((a, b) =>
      a.rank - b.rank ||
      a.entry.level - b.entry.level ||
      // "quezon city": Quezon City before the towns called Quezon.
      Number(b.entry.nameKey === typed) - Number(a.entry.nameKey === typed) ||
      Number(b.entry.isHome) - Number(a.entry.isHome) ||
      a.entry.fullKey.localeCompare(b.entry.fullKey))
    .slice(0, MAX_RESULTS)
    .map(({ entry: { name, within } }) => ({ name, within }));
}
