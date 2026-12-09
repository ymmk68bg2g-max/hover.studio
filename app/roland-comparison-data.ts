export const rolandComparisonModels = [
  { id: "dwx52di", name: "DWX-52Di Plus" },
  { id: "dwx53d", name: "DWX-53D" },
  { id: "dwx53dc", name: "DWX-53DC" },
  { id: "dwx43w", name: "DWX-43W" },
] as const;

const copy = (ua: string, en: string) => ({ ua, en });
const dry = copy("Суха", "Dry");
const wet = copy("Волога", "Wet");
const notIncluded = copy("Немає", "No");
const included = copy("Є", "Yes");
const optional = copy("Опція", "Optional");
const thirtyThousand = copy("30 000 об/хв", "30,000 rpm");
const standardAir = copy("0,4 МПа", "0.4 MPa");
const midsizeMaterials = copy(
  "Цирконій, віск, PMMA, гіпс, PEEK, PEKK, армована смола, композитна смола, синтеризований сплав CoCr, полікарбонат",
  "Zirconia, wax, PMMA, gypsum, PEEK, PEKK, reinforced resin, composite resin, sintered CoCr alloy, polycarbonate",
);

// Column order follows the published Roland comparison.
type Value = string | ReturnType<typeof copy>;
type Values = [Value, Value, Value, Value];

export const rolandSpecifications = {
  milling: {
    label: copy("Тип обробки", "Milling type"),
    values: [dry, dry, dry, wet],
  },
  materials: {
    label: copy("Оброблювані матеріали", "Supported materials"),
    values: [
      copy(
        "Цирконій, віск, PMMA, композитна смола, гіпс, PEEK, PEKK, армована смола, синтеризований сплав CoCr, полікарбонат",
        "Zirconia, wax, PMMA, composite resin, gypsum, PEEK, PEKK, reinforced resin, sintered CoCr alloy, polycarbonate",
      ),
      midsizeMaterials,
      midsizeMaterials,
      copy(
        "Склокераміка, сплави титану, композитні смоли, PMMA, PEEK, синтеризований цирконій",
        "Glass ceramics, titanium alloys, composite resins, PMMA, PEEK, sintered zirconia",
      ),
    ],
  },
  spindle: {
    label: copy("Швидкість шпинделя", "Spindle speed"),
    values: [thirtyThousand, thirtyThousand, thirtyThousand, copy("60 000 об/хв", "60,000 rpm")],
  },
  axes: {
    label: copy("Кути нахилу осей", "Axis angles"),
    values: ["A: ±360°, B: ±30°", "A: ±360°, B: ±35°", "A: ±360°, B: ±35°", "A: ±360°"],
  },
  air: {
    label: copy("Тиск повітря", "Air pressure"),
    values: [copy("0,02–0,2 МПа", "0.02–0.2 MPa"), standardAir, standardAir, copy("0,18–0,22 МПа", "0.18–0.22 MPa")],
  },
  dimensions: {
    label: copy("Розміри", "Dimensions"),
    values: [
      copy("495 × 660 × 600 мм", "495 × 660 × 600 mm"),
      copy("555 × 725 × 705 мм", "555 × 725 × 705 mm"),
      copy("598 × 763 × 831 мм", "598 × 763 × 831 mm"),
      copy("482 × 560 × 600 мм", "482 × 560 × 600 mm"),
    ],
  },
  weight: {
    label: copy("Вага", "Weight"),
    values: [copy("67 кг", "67 kg"), copy("105 кг", "105 kg"), copy("120 кг", "120 kg"), copy("61 кг", "61 kg")],
  },
  software: {
    label: copy("CAM-програма", "CAM software"),
    values: [optional, optional, optional, copy("У комплекті", "Included")],
  },
  camera: {
    label: copy("Вбудована камера", "Built-in camera"),
    values: [notIncluded, included, included, notIncluded],
  },
  temperature: {
    label: copy("Датчик температури", "Temperature sensor"),
    values: [notIncluded, included, included, notIncluded],
  },
  price: {
    label: copy("Вартість, євро", "Price in euros"),
    values: ["€13 900", "€24 900", "€37 900", "€18 900"],
  },
} satisfies Record<string, { label: ReturnType<typeof copy>; values: Values }>;

export const rolandPreviousPrices = ["€15 900", null, null, "€24 900"] as const;

type Specification = keyof typeof rolandSpecifications;

export const desktopSpecificationOrder = [
  "milling", "materials", "spindle", "axes", "air", "dimensions",
  "weight", "software", "camera", "temperature", "price",
] as const satisfies readonly Specification[];

export const compactSpecificationOrder = [
  "milling", "price", "spindle", "software", "weight", "camera",
  "axes", "air", "dimensions", "temperature", "materials",
] as const satisfies readonly Specification[];
