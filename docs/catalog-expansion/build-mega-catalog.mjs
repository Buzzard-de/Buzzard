/**
 * Builds the mega category catalog from the live tree plus proposed branches.
 * Does not read or write server/data/buzzard.db and does not edit data/buzzard_categories.json.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { branches } from "./product-branches.mjs";
import { newMains } from "./proposed-mains.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const livePath = path.join(root, "data/buzzard_categories.json");
const outDir = path.join(root, "docs/catalog-expansion");

const GENERIC = new Set([
  "standard",
  "premium",
  "sets",
  "zubehoer",
  "guenluek",
  "professionell",
  "set",
  "sets-sparpakete",
  "organizer",
  "pro",
]);

const L4 = {
  "cat-01": [["regular fit", "Normalgröße", "Normal kalıp", "regular-fit"], ["extended size", "Große Größe", "Büyük beden", "extended-size"], ["work-weight fabric", "Arbeitsstoff", "İş kumaşı", "work-weight-fabric"]],
  "cat-02": [["retail unit", "Einzelpackung", "Perakende ambalaj", "retail-unit"], ["salon size", "Salongröße", "Salon boyu", "salon-size"], ["refill", "Nachfüllpack", "Yedek dolum", "refill"]],
  "cat-03": [["ready to use", "Anwendungsfertig", "Kullanıma hazır", "ready-to-use"], ["concentrate", "Konzentrat", "Konsantre", "concentrate"], ["closed-loop canister", "Kanister", "Kapalı bidon", "canister"]],
  "cat-04": [["single item", "Einzelstück", "Tekil ürün", "single-item"], ["classroom pack", "Klassenpack", "Sınıf paketi", "classroom-pack"], ["bulk carton", "Umkarton", "Koli", "bulk-carton"]],
  "cat-05": [["service part", "Serviceteil", "Servis parçası", "service-part"], ["wear-part kit", "Verschleißteilsatz", "Aşınma parça seti", "wear-part-kit"], ["workshop pack", "Werkstattpack", "Atölye paketi", "workshop-pack"]],
  "cat-06": [["single unit", "Einzelstück", "Tekil ürün", "single-unit"], ["breed-size split", "Größenklasse", "Irk ölçü sınıfı", "size-class"], ["case pack", "Karton", "Koli", "case-pack"]],
  "cat-07": [["hand tool", "Handgerät", "El aleti", "hand-tool"], ["seasonal consumable", "Saisonverbrauch", "Sezonluk sarf", "seasonal-consumable"], ["professional set", "Profi-Set", "Profesyonel set", "professional-set"]],
  "cat-08": [["certified model", "Zertifiziertes Modell", "Sertifikalı model", "certified-model"], ["spare part", "Ersatzteil", "Yedek parça", "spare-part"], ["size run", "Größenlauf", "Beden serisi", "size-run"]],
  "cat-09": [["bare tool", "Gerät ohne Koffer", "Çantasız alet", "bare-tool"], ["kit with case", "Set mit Koffer", "Çantalı set", "kit-with-case"], ["consumable pack", "Verbrauchspack", "Sarf paketi", "consumable-pack"]],
  "cat-10": [["everyday", "Alltag", "Günlük", "everyday"], ["storage module", "Ordnungsmodul", "Düzenleme modülü", "storage-module"], ["spare component", "Ersatzteil", "Yedek parça", "spare-component"]],
  "cat-11": [["flat pack", "Mitnahme-Paket", "Demonte paket", "flat-pack"], ["cover or spare", "Bezug oder Ersatzteil", "Kılıf veya yedek", "cover-or-spare"], ["contract grade", "Objektqualität", "Ticari kalite", "contract-grade"]],
  "cat-12": [["device", "Gerät", "Cihaz", "device"], ["cable or mount", "Kabel oder Halter", "Kablo veya tutucu", "cable-or-mount"], ["spare accessory", "Ersatzzubehör", "Yedek aksesuar", "spare-accessory"]],
  "cat-13": [["countertop unit", "Tischgerät", "Tezgahüstü cihaz", "countertop-unit"], ["filter or spare", "Filter oder Ersatzteil", "Filtre veya yedek", "filter-or-spare"], ["commercial duty", "Gewerbliche Ausführung", "Ticari kullanım", "commercial-duty"]],
  "cat-14": [["beginner spec", "Einsteigerausführung", "Başlangıç özelliği", "beginner-spec"], ["performance spec", "Leistungsausführung", "Performans özelliği", "performance-spec"], ["spare or wear part", "Verschleißteil", "Aşınan parça", "wear-part"]],
  "cat-15": [["street sole", "Straßensohle", "Cadde tabanı", "street-sole"], ["wide fit", "Weite Passform", "Geniş kalıp", "wide-fit"], ["seasonal upper", "Saisonales Obermaterial", "Sezonluk saya", "seasonal-upper"]],
  "cat-16": [["everyday carry", "Alltag", "Günlük", "everyday-carry"], ["travel size", "Reiseformat", "Seyahat boyu", "travel-size"], ["hardware spare", "Beschlag-Ersatz", "Aksesuar yedeği", "hardware-spare"]],
  "cat-17": [["newborn", "Neugeborenes", "Yenidoğan", "newborn"], ["infant", "Kleinkind", "Bebek", "infant"], ["spare part", "Ersatzteil", "Yedek parça", "spare-part"]],
  "cat-18": [["age 0 to 3", "Alter 0–3", "0–3 yaş", "age-0-3"], ["age 3 to 6", "Alter 3–6", "3–6 yaş", "age-3-6"], ["age 6 and up", "Alter 6+", "6 yaş ve üzeri", "age-6-up"]],
  "cat-19": [["starter kit", "Einsteigerset", "Başlangıç seti", "starter-kit"], ["refill material", "Nachfüllmaterial", "Yedek malzeme", "refill-material"], ["tool for the hobby", "Werkzeug", "Hobi aleti", "hobby-tool"]],
  "cat-20": [["yard equipment", "Hofgerät", "Avlu ekipmanı", "yard-equipment"], ["spare part", "Ersatzteil", "Yedek parça", "spare-part"], ["consumable", "Verbrauchsmaterial", "Sarf malzeme", "consumable"]],
  "cat-21": [["trade pack", "Handwerkerpack", "Usta paketi", "trade-pack"], ["interior use", "Innenbereich", "İç mekân", "interior-use"], ["exterior use", "Außenbereich", "Dış mekân", "exterior-use"]],
  "cat-22": [["indoor", "Innenbereich", "İç mekân", "indoor"], ["outdoor rated", "Außenbereich", "Dış mekân", "outdoor-rated"], ["install spare", "Installationsersatz", "Montaj yedeği", "install-spare"]],
  "cat-23": [["domestic bore", "Hausinstallation", "Ev tesisatı", "domestic-bore"], ["spare seal kit", "Dichtungsset", "Conta seti", "seal-kit"], ["professional valve", "Profi-Armatur", "Profesyonel armatür", "professional-valve"]],
  "cat-24": [["home kitchen", "Haushaltsküche", "Ev mutfağı", "home-kitchen"], ["service kitchen", "Großküche", "Toplu mutfak", "service-kitchen"], ["spare part", "Ersatzteil", "Yedek parça", "spare-part"]],
  "cat-25": [["ambient grocery", "Trockenware", "Kuru gıda", "ambient-grocery"], ["case pack", "Karton", "Koli", "case-pack"], ["private-label unit", "Handelsmarke", "Market markası", "private-label-unit"]],
  "cat-26": [["adult maintenance", "Erhaltung", "Yetişkin bakım", "adult-maintenance"], ["life-stage recipe", "Lebensphase", "Yaşam evresi", "life-stage"], ["case pack", "Karton", "Koli", "case-pack"]],
  "cat-27": [["home use", "Hausgebrauch", "Ev kullanımı", "home-use"], ["clinic-adjacent non-invasive", "Nicht-invasiv", "Girişimsel olmayan", "non-invasive"], ["spare cover", "Ersatzbezug", "Yedek kılıf", "spare-cover"]],
  "cat-28": [["office consumable", "Büroverbrauch", "Ofis sarfı", "office-consumable"], ["case pack", "Karton", "Koli", "case-pack"], ["facility spare", "Gebäudeersatzteil", "Tesis yedeği", "facility-spare"]],
  "cat-29": [["single parcel", "Einzelversand", "Tek gönderi", "single-parcel"], ["case pack", "Karton", "Koli", "case-pack"], ["pallet quantity", "Palettenmenge", "Palet miktarı", "pallet-quantity"]],
  "cat-30": [["mobile equipment", "Mobiles Gerät", "Mobil ekipman", "mobile-equipment"], ["stationary equipment", "Stationäres Gerät", "Sabit ekipman", "stationary-equipment"], ["wear spare", "Verschleißteil", "Aşınan parça", "wear-spare"]],
  "cat-31": [["indoor device", "Innenbereich", "İç mekân", "indoor-device"], ["outdoor device", "Außenbereich", "Dış mekân", "outdoor-device"], ["mount or spare", "Halter oder Ersatz", "Montaj veya yedek", "mount-or-spare"]],
  "cat-32": [["cabin size", "Handgepäck", "Kabin boyu", "cabin-size"], ["checked size", "Aufgabegepäck", "Bagaj boyu", "checked-size"], ["spare component", "Ersatzteil", "Yedek parça", "spare-component"]],
  "cat-33": [["fair-weather", "Schönwetter", "Açık hava", "fair-weather"], ["three-season", "Dreijahreszeit", "Üç mevsim", "three-season"], ["spare or fuel", "Ersatz oder Brennstoff", "Yedek veya yakıt", "spare-or-fuel"]],
  "cat-34": [["tabletop", "Tischdekoration", "Masa süsü", "tabletop"], ["room decoration", "Raumdekoration", "Oda süsü", "room-decoration"], ["replacement set", "Nachkaufset", "Yenileme seti", "replacement-set"]],
  "cat-35": [["wall mounted", "Wandmontage", "Duvar montajı", "wall-mounted"], ["freestanding", "Freistehend", "Ayaklı", "freestanding"], ["spare shade or frame", "Ersatzschirm oder Rahmen", "Yedek başlık veya çerçeve", "spare-shade-or-frame"]],
  "cat-36": [["consumer device", "Verbrauchergerät", "Tüketici cihazı", "consumer-device"], ["rugged or work", "Robuste Ausführung", "Dayanıklı model", "rugged"], ["spare cable or strap", "Ersatzkabel oder Band", "Yedek kablo veya kayış", "spare-cable-or-strap"]],
  "cat-37": [["creator kit", "Creator-Set", "İçerik üretici seti", "creator-kit"], ["spare plate or cable", "Ersatzplatte oder Kabel", "Yedek plaka veya kablo", "spare-plate-or-cable"], ["studio pack", "Studio-Pack", "Stüdyo paketi", "studio-pack"]],
  "cat-38": [["desk setup", "Schreibtisch", "Masa kurulumu", "desk-setup"], ["spare cable", "Ersatzkabel", "Yedek kablo", "spare-cable"], ["peripheral only", "Peripherie", "Çevre birimi", "peripheral-only"]],
  "cat-39": [["city use", "Stadt", "Şehir", "city-use"], ["spare wear part", "Verschleißteil", "Aşınan parça", "wear-part"], ["mounting hardware", "Befestigung", "Montaj parçası", "mounting-hardware"]],
  "cat-40": [["portable", "Tragbar", "Taşınabilir", "portable"], ["fixed installation part", "Festinstallationsteil", "Sabit tesisat parçası", "fixed-installation-part"], ["connector spare", "Steckverbinder", "Konnektör yedeği", "connector-spare"]],
  "cat-42": [["single piece", "Einzelstück", "Tek parça", "single-piece"], ["coordinated set", "Abgestimmtes Set", "Takım", "coordinated-set"], ["contract width", "Objektmaß", "Ticari ölçü", "contract-width"]],
  "cat-43": [["precious-metal color", "Metallfarbe", "Metal rengi", "metal-color"], ["fashion metal", "Modeschnuck-Metall", "Moda metali", "fashion-metal"], ["gift box", "Geschenkbox", "Hediye kutusu", "gift-box"]],
  "cat-44": [["retail unit", "Einzelpackung", "Perakende ambalaj", "retail-unit"], ["family pack", "Familienpack", "Aile paketi", "family-pack"], ["refill", "Nachfüllung", "Yedek dolum", "refill"]],
  "cat-45": [["consumer pack", "Verbraucherpack", "Tüketici paketi", "consumer-pack"], ["professional pack", "Fachpack", "Mesleki paket", "professional-pack"], ["refill where lawful", "Nachfüllung soweit zulässig", "Yasal olan yedek", "lawful-refill"]],
  "cat-46": [["single serve", "Einzelportion", "Tek porsiyon", "single-serve"], ["multipack", "Multipack", "Çoklu paket", "multipack"], ["case for resale", "Wiederverkaufskarton", "Yeniden satış kolisi", "resale-case"]],
  "cat-47": [["single pupil", "Einzeln", "Tek öğrenci", "single-pupil"], ["class set", "Klassensatz", "Sınıf seti", "class-set"], ["spare", "Ersatz", "Yedek", "spare"]],
  "cat-48": [["instrument", "Instrument", "Enstrüman", "instrument"], ["spare string or head", "Ersatzsaite oder Fell", "Yedek tel veya deri", "spare-string-or-head"], ["stand or bag", "Ständer oder Tasche", "Stand veya çanta", "stand-or-bag"]],
  "cat-49": [["physical edition", "Physische Ausgabe", "Fiziksel baskı", "physical-edition"], ["gift edition", "Geschenkausgabe", "Hediye baskı", "gift-edition"], ["accessory", "Zubehör", "Aksesuar", "accessory"]],
  "cat-50": [["ready gift", "Fertiges Geschenk", "Hazır hediye", "ready-gift"], ["fresh or living", "Frisch oder lebend", "Taze veya canlı", "fresh-or-living"], ["wrapping supply", "Verpackungszubehör", "Paketleme malzemesi", "wrapping-supply"]],
  "cat-51": [["tool", "Werkzeug", "Alet", "tool"], ["material pack", "Materialpack", "Malzeme paketi", "material-pack"], ["project kit", "Projektset", "Proje seti", "project-kit"]],
  "cat-52": [["above-ground", "Aufstellbecken", "Yer üstü", "above-ground"], ["in-ground part", "Einbauteil", "Gömme parça", "in-ground-part"], ["chemical or spare", "Pflegemittel oder Ersatz", "Bakım kimyasalı veya yedek", "chemical-or-spare"]],
  "cat-53": [["authenticated listing slot", "Prüfpflichtiges Angebot", "Doğrulama gerektiren ilan", "authenticated-slot"], ["display accessory", "Präsentationszubehör", "Sunum aksesuarı", "display-accessory"], ["care product", "Pflegeprodukt", "Bakım ürünü", "care-product"]],
  "prop-cat-54": [["adult frame", "Erwachsenenfassung", "Yetişkin çerçeve", "adult-frame"], ["child frame", "Kinderfassung", "Çocuk çerçeve", "child-frame"], ["spare case", "Ersatztetui", "Yedek kutu", "spare-case"]],
  "prop-cat-55": [["deck hardware", "Decksbeschlag", "Güverte bağlantısı", "deck-hardware"], ["safety item", "Sicherheitsartikel", "Güvenlik ürünü", "safety-item"], ["spare impeller or seal", "Ersatzimpeller oder Dichtung", "Yedek pervane veya conta", "spare-impeller-or-seal"]],
  "prop-cat-56": [["front of house", "Servicebereich", "Servis alanı", "front-of-house"], ["back of house", "Küchenbereich", "Mutfak alanı", "back-of-house"], ["spare part", "Ersatzteil", "Yedek parça", "spare-part"]],
  "prop-cat-57": [["counter roll", "Rollenware", "Rulo", "counter-roll"], ["case pack", "Karton", "Koli", "case-pack"], ["scanner spare", "Scanner-Ersatzteil", "Okuyucu yedeği", "scanner-spare"]],
  "prop-cat-58": [["glass or plastic ware", "Glas oder Kunststoff", "Cam veya plastik", "glass-or-plastic"], ["measuring tool", "Messgerät", "Ölçü aleti", "measuring-tool"], ["consumable pack", "Verbrauchspack", "Sarf paketi", "consumable-pack"]],
};

const FILTERS = {
  "cat-01": ["size", "gender", "material", "color", "season", "care_label"],
  "cat-02": ["skin_or_hair_type", "volume", "scent", "ingredient_flags"],
  "cat-03": ["surface", "fragrance", "dilution", "pack_size"],
  "cat-04": ["format", "age_or_grade", "pack_size"],
  "cat-05": ["product_spec", "position", "brand_part", "fitment_attribute_not_category"],
  "cat-06": ["species", "life_stage", "size_class"],
  "cat-07": ["season", "power_source", "capacity"],
  "cat-08": ["en_iso_mark", "size", "hazard"],
  "cat-09": ["power_source", "voltage", "consumable_size"],
  "cat-10": ["room", "material", "dimensions"],
  "cat-11": ["room", "dimensions", "material", "assembly"],
  "cat-12": ["connectivity", "power", "compatibility"],
  "cat-13": ["power", "capacity", "installation"],
  "cat-14": ["sport", "size", "gender", "season"],
  "cat-15": ["size", "width", "gender", "season"],
  "cat-16": ["size", "material", "carry_style"],
  "cat-17": ["age_months", "safety_standard", "material"],
  "cat-18": ["age_band", "battery", "players"],
  "cat-19": ["skill", "material", "scale"],
  "cat-20": ["species", "capacity", "outdoor_rating"],
  "cat-21": ["substrate", "interior_exterior", "coverage"],
  "cat-22": ["ip_rating", "socket", "voltage", "color_temperature"],
  "cat-23": ["diameter", "pressure", "material"],
  "cat-24": ["material", "diameter", "heat_source"],
  "cat-25": ["diet_flag", "pack_weight", "storage"],
  "cat-26": ["species", "life_stage", "pack_weight"],
  "cat-27": ["use_site", "power", "material"],
  "cat-28": ["pack_size", "format", "workplace"],
  "cat-29": ["dimensions", "material", "pack_quantity"],
  "cat-30": ["power", "capacity", "mobility"],
  "cat-31": ["indoor_outdoor", "power", "connectivity"],
  "cat-32": ["volume_liters", "cabin_fit", "material"],
  "cat-33": ["season", "capacity", "fuel"],
  "cat-34": ["occasion", "indoor_outdoor", "pack_size"],
  "cat-35": ["dimensions", "mounting", "material"],
  "cat-36": ["compatibility", "connectivity", "battery"],
  "cat-37": ["mount", "power", "media"],
  "cat-38": ["interface", "layout", "compatibility"],
  "cat-39": ["vehicle_type", "size", "mount"],
  "cat-40": ["power_watts", "voltage", "portability"],
  "cat-41": ["merchandising_slot"],
  "cat-42": ["dimensions", "material", "color"],
  "cat-43": ["metal", "size", "gender"],
  "cat-44": ["volume", "scent", "skin_type"],
  "cat-45": ["regulatory_class", "pack_size"],
  "cat-46": ["volume", "storage", "age_gate"],
  "cat-47": ["age", "pack_size"],
  "cat-48": ["instrument_family", "size"],
  "cat-49": ["format", "language"],
  "cat-50": ["occasion", "perishable"],
  "cat-51": ["craft", "material"],
  "cat-52": ["volume", "installation", "chemical_flag"],
  "cat-53": ["authenticity_required"],
  "prop-cat-54": ["size", "lens_type", "frame_material"],
  "prop-cat-55": ["boat_length_band", "material"],
  "prop-cat-56": ["gn_size", "power", "material"],
  "prop-cat-57": ["width", "core", "interface"],
  "prop-cat-58": ["volume", "material", "accuracy"],
};

const SUPPLIER_TEMPLATE = {
  supplierType: null,
  brand: null,
  country: null,
  productRange: null,
  integrationMethod: null,
  dropshippingCapability: null,
  stockAndPriceFeed: null,
  minimumOrderQuantity: null,
  shippingAndFulfillment: null,
  note: "Unassigned. No supplier, credential, or feed is invented.",
};

function mainIdOf(id) {
  const bare = id.startsWith("prop-") ? id.slice("prop-".length) : id;
  const live = bare.match(/^cat-(\d+)/);
  if (live && Number(live[1]) <= 53) return `cat-${live[1].padStart(2, "0")}`;
  const proposedMain = id.match(/^(prop-cat-\d+)/);
  return proposedMain ? proposedMain[1] : id;
}

function variantsFor(mainId) {
  return L4[mainId] || [["single unit", "Einzelstück", "Tekil ürün", "single-unit"], ["case pack", "Karton", "Koli", "case-pack"], ["spare or refill", "Ersatz oder Nachfüllung", "Yedek veya dolum", "spare-or-refill"]];
}

function proposedNode(parent, spec, index, level) {
  const mainId = mainIdOf(parent.id);
  const parentKey = parent.id.startsWith("prop-") ? parent.id.slice("prop-".length) : parent.id;
  const id = `prop-${parentKey}-${String(index).padStart(2, "0")}`;
  const slugPath = `${parent.slugPath}/${spec.slug}`;
  return {
    id,
    parentId: parent.id,
    level,
    slug: spec.slug,
    slugPath,
    liveName: null,
    nameEn: spec.en,
    nameDe: spec.de,
    nameTr: spec.tr,
    existingInBuzzard: "NO",
    existingCategoryId: null,
    idStatus: "PROPOSED_NOT_LIVE",
    implementationLocation: "Not in the live tree. Proposal only.",
    requiredTechnicalWork: "Human approval of the proposed id, then a later change to the category source. No live write in this catalog.",
    supplierSourcingPotential: parent.merchandising
      ? "Not a sourcing category. Merchandising slots point at real product categories."
      : "Suitable for later manufacturer, brand, distributor, wholesaler, importer, or private-label mapping.",
    proposedFilters: FILTERS[mainId] || [],
    integrationReadiness: "NOT_READY",
    supplierMapping: "TEMPLATE_UNASSIGNED",
    notes: parent.merchandising
      ? "Merchandising slot name. It is not a supplier category and it is not a live navigation change."
      : "Proposed product branch. It is not navigation, not an attribute schema, and not a supplier feed.",
    children: [],
  };
}

function attachVariants(node) {
  const mainId = mainIdOf(node.parentId || node.id);
  const baseEn = node.nameEn || node.liveName;
  const baseDe = node.nameDe || node.liveName;
  const baseTr = node.nameTr || node.liveName;
  const specs = variantsFor(mainId).map(([en, de, tr, slug]) => ({
    en: `${baseEn} — ${en}`,
    de: `${baseDe} — ${de}`,
    tr: `${baseTr} — ${tr}`,
    slug: `${node.slug}-${slug}`,
  }));
  node.children = specs.map((spec, index) => proposedNode(node, spec, index + 1, node.level + 1));
}

const live = JSON.parse(fs.readFileSync(livePath, "utf8"));
const counts = { YES: 0, NO: 0, PARTIAL: 0, byLevel: {} };

function bump(node) {
  counts[node.existingInBuzzard] += 1;
  counts.byLevel[node.level] = counts.byLevel[node.level] || { YES: 0, NO: 0, PARTIAL: 0 };
  counts.byLevel[node.level][node.existingInBuzzard] += 1;
}

function convertLive(node, parent) {
  const slugPath = parent ? `${parent.slugPath}/${node.slug}` : node.slug;
  const genericKids = (node.children || []).length > 0 && (node.children || []).every((child) => GENERIC.has(child.slug));
  const hasProposal = Boolean(branches[node.id]);
  const merchandising = node.id === "cat-41" || (parent && parent.merchandising);
  let existingInBuzzard = "YES";
  if (merchandising) existingInBuzzard = "PARTIAL";
  else if (GENERIC.has(node.slug) || genericKids || hasProposal) existingInBuzzard = node.level === 1 ? "YES" : "PARTIAL";
  const converted = {
    id: node.id,
    parentId: parent ? parent.id : null,
    level: node.level,
    slug: node.slug,
    slugPath,
    liveName: node.name,
    nameEn: node.level === 1 ? node.name : null,
    nameDe: node.name,
    nameTr: node.legacy_name || null,
    existingInBuzzard,
    existingCategoryId: node.id,
    idStatus: "EXISTING_PRESERVED",
    implementationLocation: "data/buzzard_categories.json; storefront loader lib/categories/source.ts; route /kategorie/" + slugPath,
    requiredTechnicalWork: existingInBuzzard === "PARTIAL"
      ? "Keep this id. Add product-oriented children from the proposal. Do not rename the live label without approval."
      : "Navigation id exists. Attribute schema, filters, and supplier feeds are not verified and are not claimed.",
    supplierSourcingPotential: merchandising
      ? "Not a sourcing category. Map suppliers to the real product category."
      : "Open for a later supplier map. None is assigned here.",
    proposedFilters: FILTERS[mainIdOf(node.id)] || [],
    integrationReadiness: "NOT_READY",
    supplierMapping: "TEMPLATE_UNASSIGNED",
    notes: merchandising ? "Merchandising collection, not a product sector." : "",
    merchandising,
    children: [],
  };
  for (const child of node.children || []) {
    converted.children.push(convertLive(child, converted));
  }
  if (branches[node.id]) {
    const existingSlugs = new Set(converted.children.map((child) => child.slug));
    branches[node.id].forEach((spec, index) => {
      if (existingSlugs.has(spec.slug)) return;
      const proposed = proposedNode(converted, spec, index + 1, converted.level + 1);
      attachVariants(proposed);
      converted.children.push(proposed);
    });
  } else if (!merchandising) {
    for (const child of converted.children) {
      if (GENERIC.has(child.slug) || child.children.length > 0) continue;
      if (child.existingInBuzzard === "YES") attachVariants(child);
    }
  }
  return converted;
}

const tree = live.categories.map((node) => convertLive(node, null));
for (const main of newMains) {
  const node = proposedNode({ id: "new", slugPath: "", level: 0 }, main, 1, 1);
  node.id = main.id;
  node.slugPath = main.slug;
  node.notes = main.note || node.notes;
  node.children = main.children.map((child, index) => {
    const sub = proposedNode(node, child, index + 1, 2);
    sub.children = (child.children || []).map((leaf, leafIndex) => {
      const item = proposedNode(sub, leaf, leafIndex + 1, 3);
      attachVariants(item);
      return item;
    });
    return sub;
  });
  tree.push(node);
}

function walk(node, visit) {
  visit(node);
  for (const child of node.children || []) walk(child, visit);
}

const missingBranchIds = [];
function collectExpected(node) {
  const genericKids = (node.children || []).length > 0 && (node.children || []).every((child) => GENERIC.has(child.slug));
  if (node.level === 2 && genericKids) missingBranchIds.push(node.id);
}
for (const node of live.categories) {
  for (const child of node.children || []) collectExpected(child);
}
const absent = missingBranchIds.filter((id) => !branches[id]);
if (absent.length) {
  console.error("Missing product branches for", absent.join(", "));
  process.exit(1);
}

for (const node of tree) walk(node, bump);

const catalog = {
  schema: "buzzard.mega-category-catalog.v1",
  status: "PROPOSAL_NOT_LIVE",
  baseline: {
    file: "data/buzzard_categories.json",
    version: live.version,
    declaredMainCount: live.main_category_count,
    rule: "Existing cat-* ids, slugs, and parent links are preserved. prop-* ids are not live.",
  },
  supplierMappingTemplate: SUPPLIER_TEMPLATE,
  integrationMethodsAllowedLater: ["API", "XML", "CSV", "EDI", "MANUAL"],
  supplierTypesAllowedLater: ["MANUFACTURER", "BRAND_OWNER", "AUTHORIZED_DISTRIBUTOR", "WHOLESALE_B2B", "IMPORTER_EXPORTER", "PRIVATE_LABEL"],
  excludedSectors: ["weapons and ammunition", "tobacco and nicotine", "prescription medicines", "live animals"],
  parallelTreesNotMerged: [
    "data/taxonomy/buzzard_master_kfz_category_tree_v1.json uses ids such as 01.01 and is not a cat-* id",
    "data/taxonomy/buzzard_master_48_main_categories_de.json uses bz.01 through bz.48",
    "lib/smartMenu/bridge.ts maps only some cat-* mains explicitly and otherwise falls back to menu order",
  ],
  counts,
  categories: tree,
};

fs.writeFileSync(path.join(outDir, "BUZZARD_MEGA_CATEGORY_CATALOG.json"), JSON.stringify(catalog));

function lineFor(node) {
  const label = node.nameEn || node.liveName;
  return `${"  ".repeat(node.level - 1)}- ${node.existingInBuzzard} \`${node.id}\` ${label}`;
}
const levelLines = Object.keys(counts.byLevel)
  .sort((a, b) => Number(a) - Number(b))
  .map((level) => {
    const row = counts.byLevel[level];
    const total = row.YES + row.PARTIAL + row.NO;
    return `| ${level} | ${total} | ${row.YES} | ${row.PARTIAL} | ${row.NO} |`;
  });
const lines = [
  "# Buzzard mega category catalog",
  "",
  "Proposal only. `data/buzzard_categories.json` is the compatibility baseline and is not modified by this catalog.",
  "",
  "YES means the live node is present and is not a placeholder. PARTIAL means the live id exists, but the node is a generic placeholder, a copied template, a merchandising slot, or a parent that still needs product-oriented children. NO means the node is proposed and is not in the live tree. A name in this catalog is not an implemented attribute schema, filter, or supplier feed. Every node is `integrationReadiness: NOT_READY`.",
  "",
  "Existing `cat-*` ids, slugs, German live labels, and parent links are preserved. Proposed ids use the `prop-` prefix and `idStatus: PROPOSED_NOT_LIVE`. English, German, and Turkish labels on proposed nodes are display names. Existing nodes keep the live label; this catalog does not translate or rename them.",
  "",
  "Supplier mapping is the unassigned template in the JSON catalog. No brand, country, credential, feed, or order is invented.",
  "",
  "Companion files: `EXISTING_VS_MISSING.json`, `HUMAN_APPROVAL.md`, `IMPLEMENTATION_ROADMAP.md`, `ID_MAPPING_PLAN.md`.",
  "",
  `Nodes: ${counts.YES + counts.PARTIAL + counts.NO}. YES ${counts.YES}. PARTIAL ${counts.PARTIAL}. NO ${counts.NO}.`,
  "",
  "| Level | Nodes | YES | PARTIAL | NO |",
  "| --- | ---: | ---: | ---: | ---: |",
  ...levelLines,
  "",
  "The outline below is one line per node. The machine-readable record, including filters, implementation location, and the supplier template, is `BUZZARD_MEGA_CATEGORY_CATALOG.json`.",
  "",
];
for (const node of tree) walk(node, (item) => lines.push(lineFor(item)));
fs.writeFileSync(path.join(outDir, "BUZZARD_MEGA_CATEGORY_CATALOG.md"), lines.join("\n") + "\n");

const summary = {
  counts,
  mains: tree.map((main) => {
    const row = { id: main.id, liveName: main.liveName || main.nameEn, existingInBuzzard: main.existingInBuzzard, YES: 0, NO: 0, PARTIAL: 0 };
    walk(main, (item) => { row[item.existingInBuzzard] += 1; });
    return row;
  }),
};
fs.writeFileSync(path.join(outDir, "EXISTING_VS_MISSING.json"), JSON.stringify(summary, null, 2));

const mapLines = [
  "# Existing versus missing category infrastructure",
  "",
  "This file records whether a catalog node exists in Buzzard. It does not claim that attributes, filters, or supplier feeds are implemented.",
  "",
  "| Status | Meaning |",
  "| --- | --- |",
  "| YES | Live `cat-*` node. Its children are not only generic placeholders, and it is not the merchandising tree. |",
  "| PARTIAL | Live id preserved. The node is generic, copied, merchandising, or a parent whose product children are still a proposal. |",
  "| NO | `prop-*` node. Not in `data/buzzard_categories.json`. |",
  "",
  "Per-node fields live on every object in `BUZZARD_MEGA_CATEGORY_CATALOG.json`: existing category id, implementation location, required technical work, supplier sourcing potential, proposed filters, integration readiness, and the unassigned supplier template.",
  "",
  "Attribute schemas in `server/lib/pim/attributeSchema.js` are database-backed. This catalog does not open `server/data/buzzard.db`, so no attribute schema is marked implemented.",
  "",
  "Navigation location for a live node is `data/buzzard_categories.json`, loaded by `lib/categories/source.ts`, at `/kategorie/{slug path}`. Visibility overlays and the separate KFZ and `bz.*` trees are not merged into these ids.",
  "",
  "| Id | Live or proposed name | Main status | YES | PARTIAL | NO |",
  "| --- | --- | --- | ---: | ---: | ---: |",
  ...summary.mains.map((main) => `| \`${main.id}\` | ${main.liveName} | ${main.existingInBuzzard} | ${main.YES} | ${main.PARTIAL} | ${main.NO} |`),
  "",
];
fs.writeFileSync(path.join(outDir, "EXISTING_VS_MISSING.md"), mapLines.join("\n"));
console.log(JSON.stringify(counts));
