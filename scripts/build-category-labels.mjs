import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const locales = ["tr", "de", "en", "ar"];

const gloss = {};
for (const line of fs.readFileSync(path.join(root, "scripts/category-lexicon.tsv"), "utf8").split("\n")) {
  if (!line || line.startsWith("token\t")) continue;
  const [token, tr, de, en, ar] = line.split("\t");
  if (!token || !tr || !de || !en || !ar) throw new Error(`Bad glossary row: ${line}`);
  gloss[token] = { tr, de, en, ar };
}

/** Full source-name overrides. These win over word-by-word joins. */
const phrases = {
  "Kadın Giyim": { tr: "Kadın Giyim", de: "Damenbekleidung", en: "Women's Clothing", ar: "ملابس نسائية" },
  "Erkek Giyim": { tr: "Erkek Giyim", de: "Herrenbekleidung", en: "Men's Clothing", ar: "ملابس رجالية" },
  "Çocuk Giyim": { tr: "Çocuk Giyim", de: "Kinderbekleidung", en: "Children's Clothing", ar: "ملابس أطفال" },
  "Bebek Giyim": { tr: "Bebek Giyim", de: "Babybekleidung", en: "Baby Clothing", ar: "ملابس الرضع" },
  "İç Giyim": { tr: "İç Giyim", de: "Unterwäsche", en: "Underwear", ar: "ملابس داخلية" },
  "Ev Tekstili": { tr: "Ev Tekstili", de: "Heimtextilien", en: "Home Textiles", ar: "منسوجات منزلية" },
  "Çok Satanlar": { tr: "Çok Satanlar", de: "Bestseller", en: "Bestsellers", ar: "الأكثر مبيعا" },
  "Yeni Gelenler": { tr: "Yeni Gelenler", de: "Neuheiten", en: "New Arrivals", ar: "الواصل حديثا" },
  "Kendin Yap": { tr: "Kendin Yap", de: "Heimwerken", en: "DIY", ar: "اصنعها بنفسك" },
  "Akıllı Ev": { tr: "Akıllı Ev", de: "Smart Home", en: "Smart Home", ar: "المنزل الذكي" },
  "Su Terazisi": { tr: "Su Terazisi", de: "Wasserwaage", en: "Spirit Level", ar: "ميزان ماء" },
  "Priz & Anahtar": { tr: "Priz & Anahtar", de: "Steckdose & Schalter", en: "Socket & Switch", ar: "مقبس ومفتاح" },
  "Fren Balatası": { tr: "Fren Balatası", de: "Bremsbelag", en: "Brake Pad", ar: "تيل الفرامل" },
  "Diş Macunu": { tr: "Diş Macunu", de: "Zahnpasta", en: "Toothpaste", ar: "معجون الأسنان" },
  "Kedi Maması": { tr: "Kedi Maması", de: "Katzenfutter", en: "Cat Food", ar: "طعام القطط" },
  "Köpek Maması": { tr: "Köpek Maması", de: "Hundefutter", en: "Dog Food", ar: "طعام الكلاب" },
  "Kuru Mama": { tr: "Kuru Mama", de: "Trockenfutter", en: "Dry Food", ar: "طعام جاف" },
  "Pet Mama": { tr: "Pet Mama", de: "Tierfutter", en: "Pet Food", ar: "طعام الحيوانات" },
  "Motor Yağları & Sıvılar": { tr: "Motor Yağları & Sıvılar", de: "Motoröle & Flüssigkeiten", en: "Engine Oils & Fluids", ar: "زيوت المحرك والسوائل" },
  "Lastik & Jant": { tr: "Lastik & Jant", de: "Reifen & Felgen", en: "Tires & Rims", ar: "الإطارات والجنوط" },
  "Ağız Gargarası": { tr: "Ağız Gargarası", de: "Mundspülung", en: "Mouthwash", ar: "غسول الفم" },
  "Diş Fırçası": { tr: "Diş Fırçası", de: "Zahnbürste", en: "Toothbrush", ar: "فرشاة الأسنان" },
  "Sırt Çantası": { tr: "Sırt Çantası", de: "Rucksack", en: "Backpack", ar: "حقيبة ظهر" },
  "Sırt Çantaları": { tr: "Sırt Çantaları", de: "Rucksäcke", en: "Backpacks", ar: "حقائب ظهر" },
  "Takım Elbise": { tr: "Takım Elbise", de: "Anzug", en: "Suit", ar: "بدلة" },
  "Mont & Kaban": { tr: "Mont & Kaban", de: "Jacke & Mantel", en: "Jacket & Overcoat", ar: "جاكت ومعطف" },
  "El Sanatları": { tr: "El Sanatları", de: "Handwerk", en: "Crafts", ar: "حرف يدوية" },
  "Kozmetik & Kişisel Bakım": { tr: "Kozmetik & Kişisel Bakım", de: "Kosmetik & Körperpflege", en: "Cosmetics & Personal Care", ar: "التجميل والعناية الشخصية" },
  "Temizlik Ürünleri": { tr: "Temizlik Ürünleri", de: "Reinigungsprodukte", en: "Cleaning Products", ar: "منتجات التنظيف" },
  "Okul & Kırtasiye": { tr: "Okul & Kırtasiye", de: "Schule & Schreibwaren", en: "School & Stationery", ar: "المدرسة والقرطاسية" },
  "İş Güvenliği & İş Kıyafetleri": { tr: "İş Güvenliği & İş Kıyafetleri", de: "Arbeitsschutz & Berufskleidung", en: "Work Safety & Workwear", ar: "سلامة العمل وملابس المهنة" },
  "Aletler & Hırdavat": { tr: "Aletler & Hırdavat", de: "Werkzeuge & Eisenwaren", en: "Tools & Hardware", ar: "الأدوات والخردوات" },
  "Ev & Yaşam": { tr: "Ev & Yaşam", de: "Haus & Wohnen", en: "Home & Living", ar: "المنزل والمعيشة" },
  "Elektrikli Ev Aletleri": { tr: "Elektrikli Ev Aletleri", de: "Haushaltsgeräte", en: "Home Appliances", ar: "الأجهزة المنزلية" },
  "Spor & Outdoor": { tr: "Spor & Outdoor", de: "Sport & Outdoor", en: "Sports & Outdoor", ar: "الرياضة والأنشطة الخارجية" },
  "Çanta & Aksesuar": { tr: "Çanta & Aksesuar", de: "Taschen & Accessoires", en: "Bags & Accessories", ar: "الحقائب والإكسسوارات" },
  "Anne & Bebek": { tr: "Anne & Bebek", de: "Mutter & Baby", en: "Mother & Baby", ar: "الأم والرضيع" },
  "Oyuncak & Çocuk": { tr: "Oyuncak & Çocuk", de: "Spielzeug & Kinder", en: "Toys & Kids", ar: "الألعاب والأطفال" },
  "Hobi & Eğlence": { tr: "Hobi & Eğlence", de: "Hobby & Freizeit", en: "Hobby & Leisure", ar: "الهوايات والترفيه" },
  "Evcil Hayvan & Hayvancılık Ekipmanları": { tr: "Evcil Hayvan & Hayvancılık Ekipmanları", de: "Haustier- & Tierhaltungsausrüstung", en: "Pet & Livestock Equipment", ar: "معدات الحيوانات الأليفة وتربيتها" },
  "Yapı & İnşaat": { tr: "Yapı & İnşaat", de: "Bau & Konstruktion", en: "Building & Construction", ar: "البناء والتشييد" },
  "Elektrik & Aydınlatma": { tr: "Elektrik & Aydınlatma", de: "Elektro & Beleuchtung", en: "Electrical & Lighting", ar: "الكهرباء والإضاءة" },
  "Su, Isıtma & Tesisat": { tr: "Su, Isıtma & Tesisat", de: "Wasser, Heizung & Sanitär", en: "Water, Heating & Plumbing", ar: "المياه والتدفئة والسباكة" },
  "Mutfak & Yemek": { tr: "Mutfak & Yemek", de: "Küche & Essen", en: "Kitchen & Dining", ar: "المطبخ والطعام" },
  "Gıda & İçecek": { tr: "Gıda & İçecek", de: "Lebensmittel & Getränke", en: "Food & Beverages", ar: "الأغذية والمشروبات" },
  "Evcil Hayvan Maması": { tr: "Evcil Hayvan Maması", de: "Tierfutter", en: "Pet Food", ar: "طعام الحيوانات" },
  "Sağlık & Wellness": { tr: "Sağlık & Wellness", de: "Gesundheit & Wellness", en: "Health & Wellness", ar: "الصحة والعافية" },
  "Ofis & İşletme": { tr: "Ofis & İşletme", de: "Büro & Gewerbe", en: "Office & Business", ar: "المكتب والتجارة" },
  "Paketleme & Kargo": { tr: "Paketleme & Kargo", de: "Verpackung & Versand", en: "Packaging & Shipping", ar: "التعبئة والشحن" },
  "Sanayi & Ticari Ekipman": { tr: "Sanayi & Ticari Ekipman", de: "Industrie- & Gewerbeausrüstung", en: "Industrial & Commercial Equipment", ar: "معدات صناعية وتجارية" },
  "Güvenlik & Gözetim": { tr: "Güvenlik & Gözetim", de: "Sicherheit & Überwachung", en: "Security & Surveillance", ar: "الأمن والمراقبة" },
  "Seyahat & Valiz": { tr: "Seyahat & Valiz", de: "Reise & Koffer", en: "Travel & Luggage", ar: "السفر والحقائب" },
  "Hobi Bahçe & Kamp": { tr: "Hobi Bahçe & Kamp", de: "Gartenhobby & Camping", en: "Garden Hobby & Camping", ar: "الحديقة والتخييم" },
  "Mevsimlik & Kutlama": { tr: "Mevsimlik & Kutlama", de: "Saisonales & Feiern", en: "Seasonal & Celebrations", ar: "موسمي واحتفالات" },
  "Kişisel Elektronik & Mobil": { tr: "Kişisel Elektronik & Mobil", de: "Persönliche Elektronik & Mobil", en: "Personal Electronics & Mobile", ar: "الإلكترونيات الشخصية والجوال" },
  "Fotoğraf & Video": { tr: "Fotoğraf & Video", de: "Foto & Video", en: "Photo & Video", ar: "التصوير والفيديو" },
  "Bilgisayar & Gaming": { tr: "Bilgisayar & Gaming", de: "Computer & Gaming", en: "Computer & Gaming", ar: "الكمبيوتر والألعاب" },
  "Araç & Mobilite": { tr: "Araç & Mobilite", de: "Fahrzeug & Mobilität", en: "Vehicle & Mobility", ar: "المركبات والتنقل" },
  "Enerji & Solar": { tr: "Enerji & Solar", de: "Energie & Solar", en: "Energy & Solar", ar: "الطاقة والطاقة الشمسية" },
  "Fırsatlar & Özel Koleksiyonlar": { tr: "Fırsatlar & Özel Koleksiyonlar", de: "Angebote & Sonderkollektionen", en: "Offers & Special Collections", ar: "العروض والمجموعات الخاصة" },
  "Bücher, Medien & Unterhaltung": { tr: "Kitaplar, Medya & Eğlence", de: "Bücher, Medien & Unterhaltung", en: "Books, Media & Entertainment", ar: "الكتب والوسائط والترفيه" },
  "Geschenke, Blumen & Anlässe": { tr: "Hediyeler, Çiçekler & Özel Günler", de: "Geschenke, Blumen & Anlässe", en: "Gifts, Flowers & Occasions", ar: "الهدايا والزهور والمناسبات" },
  "Kunsthandwerk, Nähen & DIY": { tr: "El Sanatları, Dikiş & Kendin Yap", de: "Kunsthandwerk, Nähen & DIY", en: "Crafts, Sewing & DIY", ar: "الحرف اليدوية والخياطة والأعمال اليدوية" },
  "Pool, Spa & Wellness-Ausstattung": { tr: "Havuz, Spa & Wellness Ekipmanı", de: "Pool, Spa & Wellness-Ausstattung", en: "Pool, Spa & Wellness Equipment", ar: "تجهيزات المسبح والسبا والعافية" },
  "Luxus, Sammlerstücke & Wertvolles": { tr: "Lüks, Koleksiyon & Değerli Parçalar", de: "Luxus, Sammlerstücke & Wertvolles", en: "Luxury, Collectibles & Valuables", ar: "الفخامة والمقتنيات والقطع الثمينة" },
  "Schmuck & Uhren": { tr: "Takı & Saatler", de: "Schmuck & Uhren", en: "Jewelry & Watches", ar: "المجوهرات والساعات" },
  "Apotheke & Medizinprodukte": { tr: "Eczane & Tıbbi Ürünler", de: "Apotheke & Medizinprodukte", en: "Pharmacy & Medical Products", ar: "الصيدلية والمنتجات الطبية" },
  "Kinder & Schule": { tr: "Çocuk & Okul", de: "Kinder & Schule", en: "Kids & School", ar: "الأطفال والمدرسة" },
  "Musik & Musikinstrumente": { tr: "Müzik & Müzik Aletleri", de: "Musik & Musikinstrumente", en: "Music & Musical Instruments", ar: "الموسيقى والآلات الموسيقية" },
};

const idOverrides = {
  "cat-02-03-07": { tr: "Far", de: "Lidschatten", en: "Eyeshadow", ar: "ظلال العيون" },
  "cat-09-01-03": { tr: "Anahtar", de: "Schraubenschlüssel", en: "Wrench", ar: "مفتاح ربط" },
};

const turkishOnly = /[ğĞşŞıİçÇ]/;
const arabic = /[\u0600-\u06FF]/;
const technical = /^(?:USB-C|USB|HDMI|LED|NVR|POS|SRC|E14|E27|EDP|EDT|GU10|DisplayPort|Ethernet|AdBlue|Wi-Fi|S1P|S1|S2|S3|IBC|1000 L|E-Scooter)$/;

const missing = new Set();

function translateName(name, locale) {
  if (phrases[name]) return phrases[name][locale];
  return name.replace(/[^\s,&]+/g, (word) => {
    const row = gloss[word];
    if (!row) {
      missing.add(word);
      return word;
    }
    return row[locale];
  }).replace(/[ \t]+/g, " ").trim();
}

const source = JSON.parse(fs.readFileSync(path.join(root, "data/buzzard_categories.json"), "utf8"));
const labels = { tr: {}, de: {}, en: {}, ar: {} };
const problems = [];

function walk(nodes) {
  for (const node of nodes) {
    const sourceName = node.legacy_name ?? node.name;
    for (const locale of locales) {
      labels[locale][node.id] = idOverrides[node.id]?.[locale] ?? translateName(sourceName, locale);
    }
    const row = Object.fromEntries(locales.map((locale) => [locale, labels[locale][node.id]]));
    if (turkishOnly.test(row.de) || turkishOnly.test(row.en)) {
      problems.push(`Turkish letter outside Turkish slot ${node.id} ${sourceName} => ${row.de} | ${row.en}`);
    }
    if (!arabic.test(row.ar)) {
      const allowed = row.ar.split(/\s+|&/).map((part) => part.trim()).filter(Boolean);
      if (!allowed.every((part) => technical.test(part) || /^[\d./+\-]+$/.test(part))) {
        problems.push(`Arabic slot has no Arabic script ${node.id}: ${row.ar}`);
      }
    }
    if (arabic.test(row.tr) || arabic.test(row.de) || arabic.test(row.en)) {
      problems.push(`Arabic script outside Arabic slot ${node.id}`);
    }
    if (node.children?.length) walk(node.children);
  }
}

walk(source.categories);

if (missing.size) {
  console.error(`Missing tokens (${missing.size}):\n${[...missing].sort().join("\n")}`);
  process.exit(1);
}

if (problems.length) {
  console.error(problems.slice(0, 40).join("\n"));
  console.error(`${problems.length} quality problems`);
  process.exit(1);
}

function writeLocaleFile(filename, constName, map) {
  const body = `/** Generated by scripts/build-category-labels.mjs. Do not edit by hand. */\nexport const ${constName}: Record<string, string> = ${JSON.stringify(map, null, 2)};\n`;
  fs.writeFileSync(path.join(root, "lib/categories/translations", filename), body);
}

writeLocaleFile("tr.generated.ts", "categoryLabelsTr", labels.tr);
writeLocaleFile("de.generated.ts", "categoryLabelsDe", labels.de);
writeLocaleFile("en.generated.ts", "categoryLabelsEn", labels.en);
writeLocaleFile("ar.generated.ts", "categoryLabelsAr", labels.ar);
console.log(`Wrote ${Object.keys(labels.de).length} labels in tr, de, en, ar`);
