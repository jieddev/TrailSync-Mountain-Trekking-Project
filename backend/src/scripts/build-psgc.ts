// Rebuilds backend/assets/psgc/areas.json, the list behind address suggestions,
// from the PSGC data in the @jobuntux/psgc package (MIT; source: Philippine
// Statistics Authority). To update it, download and unpack a newer package:
//   npm pack @jobuntux/psgc && tar xzf jobuntux-psgc-*.tgz
//   npx tsx src/scripts/build-psgc.ts package/data/<release>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

import type { PsgcArea, PsgcData } from "../lib/places.js";

type Province = { provCode: string; regCode: string; provName: string };
type City = { munCityCode: string; provCode: string; regCode: string; munCityName: string };
type Barangay = { munCityCode: string; brgyName: string };

const NCR = "13";
const BARMM = "19";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: tsx src/scripts/build-psgc.ts <data folder>");
const read = <T>(name: string) => JSON.parse(readFileSync(resolve(folder, `${name}.json`), "utf8")) as T[];

const clean = (name: string) => name.replace(/\s+/g, " ").trim();
// "City of Tacloban" is written "Tacloban City" in everyday addresses.
const cityName = (name: string) => clean(name).replace(/^City of (.+)$/, (_, rest: string) => (rest === "Manila" ? rest : `${rest} City`));

const provinces = new Map(read<Province>("provinces").map((province) => [province.provCode, province]));
const cities = read<City>("muncities");
const barangays = new Map<string, Set<string>>();
for (const { munCityCode, brgyName } of read<Barangay>("barangays")) {
  if (!barangays.has(munCityCode)) barangays.set(munCityCode, new Set());
  barangays.get(munCityCode)!.add(clean(brgyName));
}
const cityNames = new Set(cities.map((city) => clean(city.munCityName)));

// What follows the city in an address. Independent cities are listed as their
// own province, so they have none.
function withinOf(city: City) {
  if (city.regCode === NCR) {
    // Tondo, Sampaloc and the other districts of Manila.
    const isManilaDistrict = city.provCode === "806" && clean(city.munCityName) !== "City of Manila";
    return isManilaDistrict ? "Manila, Metro Manila" : "Metro Manila";
  }
  if (clean(city.munCityName) === "City of Isabela") return "Basilan";
  const province = provinces.get(city.provCode);
  if (province) return cityNames.has(clean(province.provName)) && /city/i.test(province.provName) ? "" : clean(province.provName);
  // The special geographic area's towns belong to no province.
  if (city.regCode === BARMM) return "BARMM";
  throw new Error(`No province for ${city.munCityName}`);
}

const areas: PsgcArea[] = cities.map((city) => ({
  region: city.regCode,
  city: cityName(city.munCityName),
  within: withinOf(city),
  barangays: [...(barangays.get(city.munCityCode) ?? [])].sort(),
}));
const data: PsgcData = { source: "Philippine Statistics Authority, PSGC", release: basename(resolve(folder)), areas };

const output = new URL("../../assets/psgc/", import.meta.url);
mkdirSync(output, { recursive: true });
writeFileSync(new URL("areas.json", output), `${JSON.stringify(data)}\n`);
console.log(`${data.release}: ${areas.length} cities, ${areas.reduce((total, area) => total + area.barangays.length, 0)} barangays`);
