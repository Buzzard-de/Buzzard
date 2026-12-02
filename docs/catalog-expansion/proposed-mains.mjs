/** Proposed main categories that are not in the live 53-category shop tree. */
const row = (en, de, tr, slug, children) => ({ en, de, tr, slug, children });
const leaf = (en, de, tr, slug) => ({ en, de, tr, slug });

export const newMains = [
  {
    id: "prop-cat-54",
    slug: "optical-and-eyewear",
    en: "Optical and eyewear",
    de: "Optik und Brillen",
    tr: "Optik ve gözlük",
    note: "New main. Contact lenses, prescription fulfillment, and medical devices stay out until a named approval.",
    children: [
      row("Spectacle frames", "Brillenfassungen", "Gözlük çerçevesi", "spectacle-frames", [
        leaf("Metal frames", "Metallfassungen", "Metal çerçeve", "metal-frames"),
        leaf("Acetate frames", "Acetatfassungen", "Asetat çerçeve", "acetate-frames"),
        leaf("Sports frames", "Sportfassungen", "Spor çerçeve", "sports-frames"),
        leaf("Children frames", "Kinderfassungen", "Çocuk çerçevesi", "children-frames"),
      ]),
      row("Plano and sun lenses", "Plangläser und Sonnengläser", "Numarasız ve güneş camı", "plano-and-sun-lenses", [
        leaf("Plano lenses", "Plangläser", "Numarasız cam", "plano-lenses"),
        leaf("Sun lenses", "Sonnengläser", "Güneş camı", "sun-lenses"),
        leaf("Blue-filter lenses", "Blaulichtfiltergläser", "Mavi ışık filtreli cam", "blue-filter-lenses"),
        leaf("Lens cloths", "Brillentücher", "Gözlük bezi", "lens-cloths"),
      ]),
      row("Sunglasses", "Sonnenbrillen", "Güneş gözlüğü", "sunglasses", [
        leaf("Adult sunglasses", "Sonnenbrillen Erwachsene", "Yetişkin güneş gözlüğü", "adult-sunglasses"),
        leaf("Children sunglasses", "Sonnenbrillen Kinder", "Çocuk güneş gözlüğü", "children-sunglasses"),
        leaf("Sports sunglasses", "Sportsonnenbrillen", "Spor güneş gözlüğü", "sports-sunglasses"),
        leaf("Clip-on sun lenses", "Sonnenclips", "Klipsli güneş camı", "clip-on-sun-lenses"),
      ]),
      row("Eyewear accessories", "Brillenzubehör", "Gözlük aksesuarı", "eyewear-accessories", [
        leaf("Hard cases", "Hartetuis", "Sert kutu", "hard-cases"),
        leaf("Soft pouches", "Softetuis", "Yumuşak kılıf", "soft-pouches"),
        leaf("Spectacle cords", "Brillenkordeln", "Gözlük ipi", "spectacle-cords"),
        leaf("Nose pads", "Nasenpads", "Burun pedi", "nose-pads"),
      ]),
      row("Non-medical optical instruments", "Nichtmedizinische Optikgeräte", "Tıbbi olmayan optik alet", "non-medical-optical-instruments", [
        leaf("Magnifiers", "Lupen", "Büyüteç", "magnifiers"),
        leaf("Binoculars", "Ferngläser", "Dürbün", "binoculars"),
        leaf("Monoculars", "Monokulare", "Monoküler", "monoculars"),
        leaf("Instrument cases", "Geräteetuis", "Alet kutusu", "instrument-cases"),
      ]),
    ],
  },
  {
    id: "prop-cat-55",
    slug: "marine-and-boating",
    en: "Marine and boating",
    de: "Marine und Bootsbedarf",
    tr: "Denizcilik ve tekne",
    note: "New main. Life jackets, pyrotechnics, fuel, and radio licensing stay out until a named approval.",
    children: [
      row("Deck hardware", "Decksbeschläge", "Güverte bağlantısı", "deck-hardware", [
        leaf("Cleats", "Klampen", "Koç boynuzu", "cleats"),
        leaf("Hinges", "Scharniere", "Menteşe", "marine-hinges"),
        leaf("Hatches", "Luken", "Ambar kapağı", "hatches"),
        leaf("Deck fills", "Decksverschlüsse", "Güverte dolum kapağı", "deck-fills"),
      ]),
      row("Mooring", "Festmachen", "Bağlama", "mooring", [
        leaf("Mooring lines", "Festmacher", "Halat", "mooring-lines"),
        leaf("Fenders", "Fender", "Usturmaça", "fenders"),
        leaf("Anchors", "Anker", "Çapa", "anchors"),
        leaf("Anchor chain", "Ankerkette", "Çapa zinciri", "anchor-chain"),
      ]),
      row("Boat maintenance", "Bootspflege", "Tekne bakımı", "boat-maintenance", [
        leaf("Antifouling paint", "Antifouling", "Zehirli boya", "antifouling-paint"),
        leaf("Marine polish", "Bootspolitur", "Tekne cilası", "marine-polish"),
        leaf("Bilge accessories", "Bilgenzubehör", "Sintine aksesuarı", "bilge-accessories"),
        leaf("Impeller spares", "Impeller", "Pervane yedeği", "impeller-spares"),
      ]),
      row("Cabin and comfort", "Kajüte und Komfort", "Kamara ve konfor", "cabin-and-comfort", [
        leaf("Boat cushions", "Bootspolster", "Tekne minder", "boat-cushions"),
        leaf("Cabin lights", "Kajütleuchten", "Kamara lambası", "cabin-lights"),
        leaf("Boat covers", "Persenning", "Tekne brandası", "boat-covers"),
        leaf("Drink holders", "Getränkehalter", "İçecek tutucu", "marine-drink-holders"),
      ]),
      row("Navigation accessories", "Navigationszubehör", "Seyir aksesuarı", "navigation-accessories", [
        leaf("Chart plotter mounts", "Plotterhalter", "Plotter tutucu", "chart-plotter-mounts"),
        leaf("Compass accessories", "Kompasszubehör", "Pusula aksesuarı", "compass-accessories"),
        leaf("Signal flags", "Signalflaggen", "Sinyal bayrağı", "signal-flags"),
        leaf("Waterproof cases", "Wasserdichte Hüllen", "Su geçirmez kılıf", "marine-waterproof-cases"),
      ]),
    ],
  },
  {
    id: "prop-cat-56",
    slug: "horeca-supplies",
    en: "HoReCa supplies",
    de: "Gastronomiebedarf",
    tr: "Horeca malzemesi",
    note: "New main for hospitality tableware and back-of-house supplies. Food itself stays in the existing food category.",
    children: [
      row("Tableware", "Geschirr", "Sofra takımı", "horeca-tableware", [
        leaf("Plates", "Teller", "Tabak", "horeca-plates"),
        leaf("Bowls", "Schüsseln", "Kase", "horeca-bowls"),
        leaf("Cups", "Tassen", "Fincan", "horeca-cups"),
        leaf("Serving platters", "Servierplatten", "Servis tabağı", "serving-platters"),
      ]),
      row("Glassware", "Glaswaren", "Bardak", "horeca-glassware", [
        leaf("Water glasses", "Wassergläser", "Su bardağı", "water-glasses"),
        leaf("Wine glasses", "Weingläser", "Şarap kadehi", "wine-glasses"),
        leaf("Beer glasses", "Biergläser", "Bira bardağı", "beer-glasses"),
        leaf("Jugs", "Karaffen", "Sürahi", "jugs"),
      ]),
      row("Kitchen smallwares", "Küchenkleingeräte", "Mutfak el aleti", "kitchen-smallwares", [
        leaf("Chef knives", "Kochmesser", "Şef bıçağı", "chef-knives"),
        leaf("Cutting boards", "Schneidbretter", "Kesme tahtası", "horeca-cutting-boards"),
        leaf("Food pans", "Gastronorm-Behälter", "Gastronorm kap", "gastronorm-pans"),
        leaf("Tongs", "Zangen", "Maşa", "tongs"),
      ]),
      row("Service linen", "Servicetextilien", "Servis tekstili", "service-linen", [
        leaf("Tablecloths", "Tischdecken", "Masa örtüsü", "horeca-tablecloths"),
        leaf("Napkins", "Servietten", "Peçete", "horeca-napkins"),
        leaf("Aprons", "Schürzen", "Önlük", "horeca-aprons"),
        leaf("Kitchen towels", "Geschirrtücher", "Mutfak bezi", "horeca-kitchen-towels"),
      ]),
      row("Disposables", "Einwegartikel", "Tek kullanımlık", "horeca-disposables", [
        leaf("Takeaway containers", "Take-away-Behälter", "Paket kabı", "takeaway-containers"),
        leaf("Paper cups", "Pappbecher", "Karton bardak", "paper-cups"),
        leaf("Cutlery packs", "Bestecksets", "Çatal bıçak seti", "cutlery-packs"),
        leaf("Gloves for food handling", "Lebensmittelhandschuhe", "Gıda eldiveni", "food-handling-gloves"),
      ]),
    ],
  },
  {
    id: "prop-cat-57",
    slug: "printing-labels-and-retail-supplies",
    en: "Printing, labels, and retail supplies",
    de: "Druck, Etiketten und Ladenbedarf",
    tr: "Baskı, etiket ve perakende malzeme",
    note: "New main for shop-floor print and labeling. It does not include a live printer integration.",
    children: [
      row("Labels", "Etiketten", "Etiket", "retail-labels", [
        leaf("Thermal labels", "Thermoetiketten", "Termal etiket", "thermal-labels"),
        leaf("Address labels", "Adressetiketten", "Adres etiketi", "address-labels"),
        leaf("Shelf labels", "Regaletiquetten", "Raf etiketi", "shelf-labels"),
        leaf("Label rolls", "Etikettenrollen", "Etiket rulosu", "label-rolls"),
      ]),
      row("Receipt and point of sale", "Kassenbedarf", "Kasa malzemesi", "receipt-and-pos", [
        leaf("Receipt rolls", "Kassenrollen", "Fiş rulosu", "receipt-rolls"),
        leaf("Cash drawers", "Kassenladen", "Para çekmecesi", "cash-drawers"),
        leaf("Barcode scanners", "Barcodescanner", "Barkod okuyucu", "barcode-scanners"),
        leaf("Price guns", "Preisauszeichner", "Fiyat etiketi tabancası", "price-guns"),
      ]),
      row("Signage", "Beschilderung", "Tabela", "signage", [
        leaf("Shelf talkers", "Regalstopper", "Raf konuşmacısı", "shelf-talkers"),
        leaf("Poster frames", "Posterrahmen", "Poster çerçevesi", "poster-frames"),
        leaf("Floor graphics", "Bodenaufkleber", "Zemin grafiği", "floor-graphics"),
        leaf("Queue posts", "Absperrpfosten", "Yönlendirme direği", "queue-posts"),
      ]),
      row("Print consumables", "Druckverbrauch", "Baskı sarfı", "print-consumables", [
        leaf("Toner cartridges", "Toner", "Toner", "toner-cartridges"),
        leaf("Ink cartridges", "Tintenpatronen", "Mürekkep kartuşu", "ink-cartridges"),
        leaf("Transfer paper", "Transferpapier", "Transfer kâğıdı", "transfer-paper"),
        leaf("Laminating pouches", "Laminierfolien", "Laminasyon poşeti", "laminating-pouches"),
      ]),
    ],
  },
  {
    id: "prop-cat-58",
    slug: "laboratory-non-medical",
    en: "Laboratory supplies, non-medical",
    de: "Laborbedarf, nicht medizinisch",
    tr: "Laboratuvar malzemesi, tıbbi olmayan",
    note: "New main for teaching and industrial labware. Diagnostic, clinical, and pharmaceutical goods stay out.",
    children: [
      row("Glassware", "Laborglas", "Labor camı", "lab-glassware", [
        leaf("Beakers", "Bechergläser", "Beher", "beakers"),
        leaf("Flasks", "Kolben", "Balon", "flasks"),
        leaf("Test tubes", "Reagenzgläser", "Deney tüpü", "test-tubes"),
        leaf("Glass bottles", "Laborflaschen", "Labor şişesi", "lab-glass-bottles"),
      ]),
      row("Plasticware", "Laborplastik", "Labor plastiği", "lab-plasticware", [
        leaf("Pipette tips", "Pipettenspitzen", "Pipet ucu", "pipette-tips"),
        leaf("Centrifuge tubes", "Zentrifugenröhrchen", "Santrifüj tüpü", "centrifuge-tubes"),
        leaf("Sample containers", "Probenbehälter", "Numune kabı", "sample-containers"),
        leaf("Wash bottles", "Spritzflaschen", "Piset", "wash-bottles"),
      ]),
      row("Measuring tools", "Messgeräte", "Ölçü aleti", "lab-measuring-tools", [
        leaf("Balances", "Waagen", "Terazi", "lab-balances"),
        leaf("Thermometers", "Laborthermometer", "Labor termometresi", "lab-thermometers"),
        leaf("pH meters", "pH-Meter", "pH metre", "ph-meters"),
        leaf("Timers", "Laboruhren", "Labor kronometresi", "lab-timers"),
      ]),
      row("Lab consumables", "Laborverbrauch", "Labor sarfı", "lab-consumables", [
        leaf("Filter paper", "Filterpapier", "Filtre kâğıdı", "filter-paper"),
        leaf("Nitrile gloves", "Nitrilhandschuhe", "Nitril eldiven", "nitrile-gloves"),
        leaf("Wipes", "Labortücher", "Labor mendili", "lab-wipes"),
        leaf("Labels for samples", "Probenetiketten", "Numune etiketi", "sample-labels"),
      ]),
    ],
  },
];
