import type { SpecialtyKey } from "./specialties";
import {
  MASTER_ADVICE_TEMPLATES,
  MASTER_CATEGORIES,
  MASTER_DOSAGE_PATTERNS,
  MASTER_DURATIONS,
  MASTER_MEAL_TIMINGS,
  MASTER_MEDICINES,
  MASTER_QUICK_TEXTS,
  MASTER_SERVICES,
} from "@/db/seed/master-data";

export type MedicineFormType =
  | "tablet"
  | "capsule"
  | "syrup"
  | "suspension"
  | "drops"
  | "gel"
  | "paste"
  | "ointment"
  | "cream"
  | "lotion"
  | "shampoo"
  | "inhaler"
  | "spray"
  | "suppository"
  | "sachet"
  | "mouthwash"
  | "toothpaste"
  | "injection"
  | "other";

export type DosageFormGroupType =
  | "oral_solid"
  | "oral_liquid"
  | "mouthwash"
  | "topical"
  | "toothpaste"
  | "inhaler"
  | "drops"
  | "any";

export interface PresetCategory {
  key: string;
  name: string;
  sortOrder: number;
}

export interface PresetService {
  key: string;
  categoryKey: string;
  name: string;
  durationMinutes: number;
  priceBdt: number;
  bookableOnline: boolean;
  sortOrder: number;
}

export interface PresetMedicine {
  key: string;
  brandName: string | null;
  genericName: string;
  strength: string | null;
  form: MedicineFormType;
  drugClass: string | null;
  sortOrder: number;
}

export interface PresetDosagePattern {
  key: string;
  labelBn: string;
  code: string;
  formGroup: DosageFormGroupType;
  sortOrder: number;
}

export interface PresetMealTiming {
  key: string;
  labelBn: string;
  code: string;
  sortOrder: number;
}

export interface PresetDurationOption {
  key: string;
  labelBn: string;
  daysCount: number | null;
  sortOrder: number;
}

export interface PresetAdviceTemplate {
  key: string;
  groupName: string;
  textBn: string;
  sortOrder: number;
}

export interface PresetQuickText {
  key: string;
  kind: "chief_complaint" | "examination" | "diagnosis" | "investigation";
  text: string;
  sortOrder: number;
}

export interface SpecialtyPresetBundle {
  specialty: SpecialtyKey;
  categories: PresetCategory[];
  services: PresetService[];
  medicines: PresetMedicine[];
  dosagePatterns: PresetDosagePattern[];
  mealTimings: PresetMealTiming[];
  durations: PresetDurationOption[];
  adviceTemplates: PresetAdviceTemplate[];
  quickTexts: PresetQuickText[];
  procedureLogSuggestions: string[];
}

// -----------------------------------------------------------------------------
// Shared Medical Base Dosage Patterns (Bangla, Non-Dental)
// -----------------------------------------------------------------------------
const MEDICAL_DOSAGE_PATTERNS: PresetDosagePattern[] = [
  { key: "md-1-0-0", labelBn: "১+০+০", code: "1-0-0", formGroup: "oral_solid", sortOrder: 1 },
  { key: "md-0-1-0", labelBn: "০+১+০", code: "0-1-0", formGroup: "oral_solid", sortOrder: 2 },
  { key: "md-0-0-1", labelBn: "০+০+১", code: "0-0-1", formGroup: "oral_solid", sortOrder: 3 },
  { key: "md-1-0-1", labelBn: "১+০+১", code: "1-0-1", formGroup: "oral_solid", sortOrder: 4 },
  { key: "md-1-1-1", labelBn: "১+১+১", code: "1-1-1", formGroup: "oral_solid", sortOrder: 5 },
  { key: "md-1-1-1-1", labelBn: "১+১+১+১", code: "1-1-1-1", formGroup: "oral_solid", sortOrder: 6 },
  { key: "md-05-0-05", labelBn: "½+০+½", code: "0.5-0-0.5", formGroup: "oral_solid", sortOrder: 7 },
  { key: "md-0-0-05", labelBn: "০+০+½", code: "0-0-0.5", formGroup: "oral_solid", sortOrder: 8 },
  { key: "md-2-0-2", labelBn: "২+০+২", code: "2-0-2", formGroup: "oral_solid", sortOrder: 9 },
  { key: "md-weekly", labelBn: "সপ্তাহে ১টি", code: "weekly-1", formGroup: "oral_solid", sortOrder: 10 },
  { key: "md-monthly", labelBn: "মাসে ১টি", code: "monthly-1", formGroup: "oral_solid", sortOrder: 11 },
  { key: "md-single", labelBn: "শুধু একবার ১টি", code: "single-dose", formGroup: "oral_solid", sortOrder: 12 },
  { key: "md-prn", labelBn: "প্রয়োজন হলে ১টি", code: "prn", formGroup: "any", sortOrder: 13 },
  { key: "md-liq-5ml-bd", labelBn: "১ চামচ (৫ মিলি) করে দিনে ২ বার", code: "liq-5ml-bd", formGroup: "oral_liquid", sortOrder: 14 },
  { key: "md-liq-5ml-tds", labelBn: "১ চামচ (৫ মিলি) করে দিনে ৩ বার", code: "liq-5ml-tds", formGroup: "oral_liquid", sortOrder: 15 },
  { key: "md-liq-10ml-bd", labelBn: "২ চামচ (১০ মিলি) করে দিনে ২ বার", code: "liq-10ml-bd", formGroup: "oral_liquid", sortOrder: 16 },
  { key: "md-liq-10ml-tds", labelBn: "২ চামচ (১০ মিলি) করে দিনে ৩ বার", code: "liq-10ml-tds", formGroup: "oral_liquid", sortOrder: 17 },
  { key: "md-top-od-night", labelBn: "রাতে আক্রান্ত স্থানে পাতলা করে ১ বার লাগাবেন", code: "top-od-night", formGroup: "topical", sortOrder: 18 },
  { key: "md-top-bd", labelBn: "আক্রান্ত স্থানে দিনে ২ বার পাতলা করে লাগাবেন", code: "top-bd", formGroup: "topical", sortOrder: 19 },
  { key: "md-inh-1-bd", labelBn: "১ পাফ করে দিনে ২ বার (ব্যবহারের পর কুলি করবেন)", code: "inh-1-bd", formGroup: "inhaler", sortOrder: 20 },
  { key: "md-inh-2-bd", labelBn: "২ পাফ করে দিনে ২ বার", code: "inh-2-bd", formGroup: "inhaler", sortOrder: 21 },
  { key: "md-inh-sos", labelBn: "শ্বাসকষ্ট হলে ২ পাফ", code: "inh-sos", formGroup: "inhaler", sortOrder: 22 },
  { key: "md-drop-1-tds", labelBn: "১ ফোঁটা করে দিনে ৩ বার", code: "drop-1-tds", formGroup: "drops", sortOrder: 23 },
  { key: "md-drop-2-bd", labelBn: "২ ফোঁটা করে দিনে ২ বার", code: "drop-2-bd", formGroup: "drops", sortOrder: 24 },
  { key: "md-spray-nasal", labelBn: "উভয় নাকে ১–২ স্প্রে করে দিনে ১–২ বার", code: "spray-nasal", formGroup: "drops", sortOrder: 25 },
  { key: "md-sachet-ors", labelBn: "১ প্যাকেট আধা লিটার বিশুদ্ধ পানিতে গুলে অল্প অল্প করে খাবেন", code: "sachet-ors", formGroup: "any", sortOrder: 26 },
  { key: "md-inj-sc", labelBn: "নির্ধারিত মাত্রায় চামড়ার নিচে (Subcutaneous)", code: "inj-sc", formGroup: "any", sortOrder: 27 },
];

// -----------------------------------------------------------------------------
// Shared Common Bangladesh Chamber Essential Medicines
// -----------------------------------------------------------------------------
const COMMON_BD_MEDICINES: PresetMedicine[] = [
  { key: "cmed-napa-500", brandName: "Napa", genericName: "Paracetamol", strength: "500 mg", form: "tablet", drugClass: "paracetamol", sortOrder: 101 },
  { key: "cmed-napa-ext", brandName: "Napa Extend", genericName: "Paracetamol", strength: "665 mg", form: "tablet", drugClass: "paracetamol", sortOrder: 102 },
  { key: "cmed-sergel-20", brandName: "Sergel", genericName: "Esomeprazole", strength: "20 mg", form: "capsule", drugClass: "ppi", sortOrder: 103 },
  { key: "cmed-maxpro-20", brandName: "Maxpro", genericName: "Esomeprazole", strength: "20 mg", form: "tablet", drugClass: "ppi", sortOrder: 104 },
  { key: "cmed-pantonix-20", brandName: "Pantonix", genericName: "Pantoprazole", strength: "20 mg", form: "tablet", drugClass: "ppi", sortOrder: 105 },
  { key: "cmed-seclo-20", brandName: "Seclo", genericName: "Omeprazole", strength: "20 mg", form: "capsule", drugClass: "ppi", sortOrder: 106 },
  { key: "cmed-emistat-8", brandName: "Emistat", genericName: "Ondansetron", strength: "8 mg", form: "tablet", drugClass: "antiemetic", sortOrder: 107 },
  { key: "cmed-motigut-10", brandName: "Motigut", genericName: "Domperidone", strength: "10 mg", form: "tablet", drugClass: "prokinetic", sortOrder: 108 },
  { key: "cmed-fexo-120", brandName: "Fexo", genericName: "Fexofenadine", strength: "120 mg", form: "tablet", drugClass: "antihistamine", sortOrder: 109 },
  { key: "cmed-alatrol-10", brandName: "Alatrol", genericName: "Cetirizine", strength: "10 mg", form: "tablet", drugClass: "antihistamine", sortOrder: 110 },
  { key: "cmed-coralcal-d", brandName: "Coralcal-D", genericName: "Calcium Carbonate + Vitamin D3", strength: "500 mg + 200 IU", form: "tablet", drugClass: "supplement", sortOrder: 111 },
  { key: "cmed-orsaline", brandName: "Orsaline-N", genericName: "Oral Rehydration Salts (ORS)", strength: "Sachet", form: "sachet", drugClass: "electrolyte", sortOrder: 112 },
];

const COMMON_GENERAL_ADVICE: PresetAdviceTemplate[] = [
  { key: "cadv-01", groupName: "সাধারণ নিয়মাবলী", textBn: "চিকিৎসকের পরামর্শ ছাড়া কোনো ওষুধ বন্ধ বা মাত্রা পরিবর্তন করবেন না।", sortOrder: 90 },
  { key: "cadv-02", groupName: "সাধারণ নিয়মাবলী", textBn: "পর্যাপ্ত পরিমাণে বিশুদ্ধ পানি পান করবেন এবং নিয়মিত ঘুমাবেন।", sortOrder: 91 },
  { key: "cadv-03", groupName: "সাধারণ নিয়মাবলী", textBn: "ধূমপান, জর্দা ও তামাকজাত দ্রব্য সম্পূর্ণ বর্জন করবেন।", sortOrder: 92 },
  { key: "cadv-04", groupName: "ফলো-আপ", textBn: "পরবর্তী সাক্ষাতের সময় পুরোনো প্রেসক্রিপশন ও পরীক্ষার রিপোর্টগুলো সাথে আনবেন।", sortOrder: 93 },
  { key: "cadv-05", groupName: "ফলো-আপ", textBn: "ওষুধ সেবনের পর কোনো পার্শ্বপ্রতিক্রিয়া বা জরুরি সমস্যা দেখা দিলে দ্রুত যোগাযোগ করবেন।", sortOrder: 94 },
];

const DENTAL_PROCEDURE_SUGGESTIONS = [
  "Access Opening & WL determination",
  "Canal BMP (Biomechanical Preparation)",
  "Intracanal Ca(OH)2 Dressing & Cavit seal",
  "Irrigation & Disinfection (NaOCl & Saline)",
  "Gutta-Percha (GP) Obturation completed",
  "Post & Core Build-Up restoration",
  "Crown Tooth Preparation & Margin finish",
  "Crown Impression taken & Shade selection",
  "Crown Delivery & Permanent Cementation",
  "Composite Light Cure Restoration",
  "Glass Ionomer Cement (GIC) Restoration",
  "Ultrasonic Scaling & Polishing",
  "Deep Subgingival Scaling & Root Planing",
  "Tooth Extraction completed",
  "Surgical Extraction of Impacted Molar",
  "Suture Removal & Wound healing satisfactory",
  "Operculectomy performed",
  "Incision & Drainage (I&D)",
  "Direct / Indirect Pulp Capping",
  "Fluoride Varnish application",
  "Pit & Fissure Sealant placed",
  "Orthodontic Wire change & Activation",
  "Dental Splinting completed",
  "Routine Follow-up & Evaluation — asymptomatic",
];

// Helper to build standard consultation categories + specialty categories
function buildServices(
  specialtyPrefix: string,
  extraCategories: { key: string; name: string }[],
  extraServices: Omit<PresetService, "sortOrder">[]
): { categories: PresetCategory[]; services: PresetService[] } {
  const categories: PresetCategory[] = [
    { key: `${specialtyPrefix}-cat-consult`, name: "Consultation & Follow-up", sortOrder: 1 },
    ...extraCategories.map((c, i) => ({ ...c, sortOrder: i + 2 })),
  ];

  const baseServices: Omit<PresetService, "sortOrder">[] = [
    {
      key: `${specialtyPrefix}-svc-new`,
      categoryKey: `${specialtyPrefix}-cat-consult`,
      name: "New Patient Consultation",
      durationMinutes: 20,
      priceBdt: 0,
      bookableOnline: true,
    },
    {
      key: `${specialtyPrefix}-svc-followup`,
      categoryKey: `${specialtyPrefix}-cat-consult`,
      name: "Follow-up Consultation",
      durationMinutes: 15,
      priceBdt: 0,
      bookableOnline: true,
    },
    {
      key: `${specialtyPrefix}-svc-report`,
      categoryKey: `${specialtyPrefix}-cat-consult`,
      name: "Report Review & Medication Adjustment",
      durationMinutes: 10,
      priceBdt: 0,
      bookableOnline: true,
    },
    {
      key: `${specialtyPrefix}-svc-urgent`,
      categoryKey: `${specialtyPrefix}-cat-consult`,
      name: "Urgent / Walk-in Consultation",
      durationMinutes: 20,
      priceBdt: 0,
      bookableOnline: true,
    },
  ];

  const services: PresetService[] = [...baseServices, ...extraServices].map((s, idx) => ({
    ...s,
    sortOrder: idx + 1,
  }));

  return { categories, services };
}

function buildQuickTexts(
  prefix: string,
  cc: string[],
  oe: string[],
  dx: string[],
  ix: string[]
): PresetQuickText[] {
  let order = 1;
  return [
    ...cc.map((text, i) => ({ key: `${prefix}-cc-${i + 1}`, kind: "chief_complaint" as const, text, sortOrder: order++ })),
    ...oe.map((text, i) => ({ key: `${prefix}-oe-${i + 1}`, kind: "examination" as const, text, sortOrder: order++ })),
    ...dx.map((text, i) => ({ key: `${prefix}-dx-${i + 1}`, kind: "diagnosis" as const, text, sortOrder: order++ })),
    ...ix.map((text, i) => ({ key: `${prefix}-ix-${i + 1}`, kind: "investigation" as const, text, sortOrder: order++ })),
  ];
}

function mergeMedicines(specialtyMeds: Omit<PresetMedicine, "sortOrder">[]): PresetMedicine[] {
  const formatted = specialtyMeds.map((m, idx) => ({ ...m, sortOrder: idx + 1 }));
  const existingKeys = new Set(formatted.map((m) => `${(m.brandName || "").toLowerCase()}-${m.genericName.toLowerCase()}`));
  const extras = COMMON_BD_MEDICINES.filter(
    (cm) => !existingKeys.has(`${(cm.brandName || "").toLowerCase()}-${cm.genericName.toLowerCase()}`)
  ).map((cm, i) => ({ ...cm, sortOrder: formatted.length + i + 1 }));
  return [...formatted, ...extras];
}

// -----------------------------------------------------------------------------
// Specialty Definitions
// -----------------------------------------------------------------------------
export function getSpecialtyPresetBundle(specialty: SpecialtyKey): SpecialtyPresetBundle {
  if (specialty === "dental") {
    return {
      specialty: "dental",
      categories: MASTER_CATEGORIES,
      services: MASTER_SERVICES,
      medicines: MASTER_MEDICINES,
      dosagePatterns: MASTER_DOSAGE_PATTERNS,
      mealTimings: MASTER_MEAL_TIMINGS,
      durations: MASTER_DURATIONS,
      adviceTemplates: MASTER_ADVICE_TEMPLATES,
      quickTexts: MASTER_QUICK_TEXTS,
      procedureLogSuggestions: DENTAL_PROCEDURE_SUGGESTIONS,
    };
  }

  switch (specialty) {
    // 1. GENERAL PRACTICE / FAMILY MEDICINE
    case "general_practice": {
      const { categories, services } = buildServices(
        "gp",
        [
          { key: "gp-cat-chronic", name: "Chronic Disease Care" },
          { key: "gp-cat-minor", name: "Chamber Procedures & Screening" },
        ],
        [
          { key: "gp-svc-htn-dm", categoryKey: "gp-cat-chronic", name: "Hypertension & Diabetes Screening", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "gp-svc-fever", categoryKey: "gp-cat-chronic", name: "Acute Fever / Infection Evaluation", durationMinutes: 15, priceBdt: 0, bookableOnline: true },
          { key: "gp-svc-checkup", categoryKey: "gp-cat-minor", name: "Annual Executive Health Assessment", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "gp-svc-nebulize", categoryKey: "gp-cat-minor", name: "Nebulization / Acute Relief", durationMinutes: 20, priceBdt: 0, bookableOnline: false },
          { key: "gp-svc-dressing", categoryKey: "gp-cat-minor", name: "Minor Wound Dressing & Care", durationMinutes: 15, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "gp-moxaclav-625", brandName: "Moxaclav", genericName: "Amoxicillin + Clavulanic Acid", strength: "625 mg", form: "tablet", drugClass: "penicillin" },
          { key: "gp-cefotil-500", brandName: "Cefotil", genericName: "Cefuroxime Axetil", strength: "500 mg", form: "tablet", drugClass: "cephalosporin" },
          { key: "gp-cef3-200", brandName: "Cef-3", genericName: "Cefixime", strength: "200 mg", form: "capsule", drugClass: "cephalosporin" },
          { key: "gp-zimax-500", brandName: "Zimax", genericName: "Azithromycin", strength: "500 mg", form: "tablet", drugClass: "macrolide" },
          { key: "gp-ciprocin-500", brandName: "Ciprocin", genericName: "Ciprofloxacin", strength: "500 mg", form: "tablet", drugClass: "fluoroquinolone" },
          { key: "gp-amodis-400", brandName: "Amodis", genericName: "Metronidazole", strength: "400 mg", form: "tablet", drugClass: "nitroimidazole" },
          { key: "gp-monas-10", brandName: "Monas", genericName: "Montelukast", strength: "10 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "gp-camlodin-5", brandName: "Camlodin", genericName: "Amlodipine", strength: "5 mg", form: "tablet", drugClass: "ccb" },
          { key: "gp-bizoran-5-20", brandName: "Bizoran", genericName: "Amlodipine + Olmesartan", strength: "5/20 mg", form: "tablet", drugClass: "antihypertensive" },
          { key: "gp-comet-500", brandName: "Comet", genericName: "Metformin", strength: "500 mg", form: "tablet", drugClass: "biguanide" },
          { key: "gp-atova-10", brandName: "Atova", genericName: "Atorvastatin", strength: "10 mg", form: "tablet", drugClass: "statin" },
          { key: "gp-naprosyn-500", brandName: "Naprosyn", genericName: "Naproxen", strength: "500 mg", form: "tablet", drugClass: "nsaid" },
          { key: "gp-algin-50", brandName: "Algin", genericName: "Tiemonium Methylsulphate", strength: "50 mg", form: "tablet", drugClass: "antispasmodic" },
          { key: "gp-ambrox-syp", brandName: "Ambrox", genericName: "Ambroxol", strength: "15 mg/5 ml", form: "syrup", drugClass: "mucolytic" },
          { key: "gp-neurob", brandName: "Neuro-B", genericName: "Vitamin B1 + B6 + B12", strength: "100/200/200", form: "tablet", drugClass: "vitamin" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "gp-adv-1", groupName: "জ্বর ও সংক্রমণ", textBn: "জ্বর বেশি হলে কুসুম গরম পানিতে ভেজানো কাপড় দিয়ে শরীর মুছে দেবেন।", sortOrder: 1 },
          { key: "gp-adv-2", groupName: "জ্বর ও সংক্রমণ", textBn: "তরল খাবার, ডাবের পানি, ফলের রস ও ওরস্যালাইন বেশি করে খাবেন।", sortOrder: 2 },
          { key: "gp-adv-3", groupName: "জ্বর ও সংক্রমণ", textBn: "অ্যান্টিবায়োটিকের কোর্স অবশ্যই পূর্ণ করবেন, মাঝপথে বন্ধ করবেন না।", sortOrder: 3 },
          { key: "gp-adv-4", groupName: "জীবনযাত্রা ও খাদ্য", textBn: "খাবারে আলগা লবণ, অতিরিক্ত তেল-চর্বি ও ভাজাপোড়া খাবার পরিহার করবেন।", sortOrder: 4 },
          { key: "gp-adv-5", groupName: "জীবনযাত্রা ও খাদ্য", textBn: "প্রতিদিন অন্তত ৩০ মিনিট হাঁটার অভ্যাস করবেন।", sortOrder: 5 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "gp",
          ["Fever with body ache", "Cough & sore throat", "Epigastric burning / acidity", "General weakness & dizziness", "Headache", "Loose motion & abdominal cramp", "Burning micturition", "Routine BP & Sugar checkup"],
          ["BP: 120/80 mmHg, Pulse: 78/min", "Temp: 101°F, SpO2: 98% on room air", "Anemia: Mild (+), Jaundice: Nil, Edema: Nil", "Chest: Clear, bilateral vesicular breath sound", "Abdomen: Soft, mild epigastric tenderness"],
          ["Viral Fever", "Upper Respiratory Tract Infection (URTI)", "Acute Gastroenteritis (AGE)", "Acid Peptic Disease (APD)", "Urinary Tract Infection (UTI)", "Essential Hypertension", "Type 2 Diabetes Mellitus"],
          ["CBC with ESR", "RBS / FBS & 2h ABF", "Urine R/M/E", "Serum Creatinine", "SGPT (ALT)", "Chest X-Ray P/A View", "12-Lead ECG", "Dengue NS1 / IgM & IgG"]
        ),
        procedureLogSuggestions: [
          "Vitals stable — BP, Pulse, SpO2 & Weight recorded",
          "Capillary Blood Glucose checked in chamber",
          "Nebulization given in clinic; breath sounds improved",
          "Lifestyle & dietary counseling provided",
          "Antihypertensive & glycemic regimen reviewed",
        ],
      };
    }

    // 2. GYNECOLOGY & OBSTETRICS
    case "gynecology": {
      const { categories, services } = buildServices(
        "gyn",
        [
          { key: "gyn-cat-anc", name: "Antenatal & Maternal Care" },
          { key: "gyn-cat-proc", name: "Gynecological Procedures & Fertility" },
        ],
        [
          { key: "gyn-svc-anc", categoryKey: "gyn-cat-anc", name: "Antenatal Checkup (ANC Visit)", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "gyn-svc-highrisk", categoryKey: "gyn-cat-anc", name: "High-Risk Pregnancy Evaluation", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "gyn-svc-pnc", categoryKey: "gyn-cat-anc", name: "Postnatal & Lactation Checkup", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "gyn-svc-pcos", categoryKey: "gyn-cat-proc", name: "PCOS & Menstrual Disorder Consult", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "gyn-svc-fertility", categoryKey: "gyn-cat-proc", name: "Infertility & Ovulation Counseling", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "gyn-svc-pap", categoryKey: "gyn-cat-proc", name: "Pap Smear / Via Screening", durationMinutes: 20, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "gyn-folison-5", brandName: "Folison", genericName: "Folic Acid", strength: "5 mg", form: "tablet", drugClass: "vitamin" },
          { key: "gyn-zeefol", brandName: "Zeefol-CI", genericName: "Carbonyl Iron + Folic Acid + Zinc", strength: "50 mg + 0.5 mg", form: "capsule", drugClass: "hematinic" },
          { key: "gyn-ostocal-d", brandName: "Ostocal-D", genericName: "Calcium + Vitamin D3", strength: "500 mg + 200 IU", form: "tablet", drugClass: "supplement" },
          { key: "gyn-duphaston-10", brandName: "Duphaston", genericName: "Dydrogesterone", strength: "10 mg", form: "tablet", drugClass: "progestogen" },
          { key: "gyn-micronized-prog", brandName: "Geston / Susten", genericName: "Micronized Progesterone", strength: "200 mg", form: "capsule", drugClass: "progestogen" },
          { key: "gyn-letrol-25", brandName: "Letrol", genericName: "Letrozole", strength: "2.5 mg", form: "tablet", drugClass: "ovulation_inducer" },
          { key: "gyn-comet-500", brandName: "Comet", genericName: "Metformin", strength: "500 mg", form: "tablet", drugClass: "biguanide" },
          { key: "gyn-xamic-500", brandName: "Xamic", genericName: "Tranexamic Acid", strength: "500 mg", form: "tablet", drugClass: "antifibrinolytic" },
          { key: "gyn-algin-50", brandName: "Algin", genericName: "Tiemonium Methylsulphate", strength: "50 mg", form: "tablet", drugClass: "antispasmodic" },
          { key: "gyn-navidoxine", brandName: "Ofran-F / Navidoxine", genericName: "Doxylamine + Pyridoxine", strength: "10 mg + 10 mg", form: "tablet", drugClass: "antiemetic" },
          { key: "gyn-sardopa-250", brandName: "Sardopa", genericName: "Methyldopa", strength: "250 mg", form: "tablet", drugClass: "antihypertensive" },
          { key: "gyn-labetalol-100", brandName: "Labeta", genericName: "Labetalol", strength: "100 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "gyn-cefotil-500", brandName: "Cefotil", genericName: "Cefuroxime Axetil", strength: "500 mg", form: "tablet", drugClass: "cephalosporin" },
          { key: "gyn-flagyl-400", brandName: "Flagyl", genericName: "Metronidazole", strength: "400 mg", form: "tablet", drugClass: "nitroimidazole" },
          { key: "gyn-clotrimazole-supp", brandName: "Candid-V", genericName: "Clotrimazole Vaginal Pessary", strength: "200 mg", form: "suppository", drugClass: "antifungal" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "gyn-adv-1", groupName: "গর্ভকালীন পরামর্শ", textBn: "প্রতিদিন পুষ্টিকর খাবার, দুধ, ডিম, শাকসবজি ও পর্যাপ্ত পানি খাবেন।", sortOrder: 1 },
          { key: "gyn-adv-2", groupName: "গর্ভকালীন পরামর্শ", textBn: "ভারী কাজ ও ঝুঁকিপূর্ণ ভ্রমণ এড়িয়ে চলবেন; বাম কাত হয়ে ঘুমাবেন।", sortOrder: 2 },
          { key: "gyn-adv-3", groupName: "গর্ভকালীন পরামর্শ", textBn: "বাচ্চার নড়াচড়া খেয়াল রাখবেন। রক্তপাত, তীব্র পেটব্যথা বা পানি ভাঙলে দ্রুত হাসপাতালে আসবেন।", sortOrder: 3 },
          { key: "gyn-adv-4", groupName: "গর্ভকালীন পরামর্শ", textBn: "আয়রন ও ক্যালসিয়াম ট্যাবলেট একসাথে না খেয়ে আলাদা সময়ে (যেমন দুপুরে ও রাতে) খাবেন।", sortOrder: 4 },
          { key: "gyn-adv-5", groupName: "গাইনী ও হরমোন পরামর্শ", textBn: "ওজন নিয়ন্ত্রণে রাখবেন এবং প্রতিদিন অন্তত ৩০ মিনিট হাঁটবেন।", sortOrder: 5 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "gyn",
          ["Amenorrhea / Routine ANC checkup", "Irregular menstruation", "Heavy menstrual bleeding (Menorrhagia)", "Lower abdominal pain & dysmenorrhea", "Per vaginal whitish discharge & itching", "Nausea & vomiting in pregnancy", "Subfertility / Trying to conceive"],
          ["BP: 110/70 mmHg, Weight: __ kg, Edema: Nil", "LMP: __/__/2026, EDD: __/__/2027", "Fundal height corresponds to gestational weeks, FHR: 144 bpm regular", "Pallor: Mild (+), Thyroid: Normal", "P/A: Soft, non-tender"],
          ["Antenatal Case (ANC) — Normal Pregnancy", "Polycystic Ovary Syndrome (PCOS)", "Abnormal Uterine Bleeding (AUB)", "Pelvic Inflammatory Disease (PID)", "Vulvovaginal Candidiasis", "Gestational Diabetes Mellitus (GDM)", "Pregnancy Induced Hypertension (PIH)"],
          ["USG of Pregnancy Profile / Anomaly Scan", "USG of Lower Abdomen (Pelvis)", "CBC, Blood Grouping & Rh Typing", "OGTT (75g Glucose)", "TSH & Prolactin", "Urine R/M/E & C/S", "HBsAg & VDRL", "Pap Smear"]
        ),
        procedureLogSuggestions: [
          "ANC Visit: BP, Maternal Weight, Fundal Height & Fetal Heart Sound normal",
          "Danger signs in pregnancy explained to patient & attendant",
          "TT / Td Immunization schedule verified",
          "Ovulation induction day 2–6 protocol counseled",
          "Pap smear specimen collected & sent for cytology",
        ],
      };
    }

    // 3. CARDIOLOGY
    case "cardiology": {
      const { categories, services } = buildServices(
        "card",
        [
          { key: "card-cat-diag", name: "Non-Invasive Cardiac Diagnostics" },
          { key: "card-cat-rehab", name: "Heart Failure & Preventive Cardiology" },
        ],
        [
          { key: "card-svc-ecg", categoryKey: "card-cat-diag", name: "12-Lead ECG & Specialist Interpretation", durationMinutes: 15, priceBdt: 0, bookableOnline: true },
          { key: "card-svc-echo", categoryKey: "card-cat-diag", name: "2D / Color Doppler Echocardiography Review", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "card-svc-htn", categoryKey: "card-cat-rehab", name: "Resistant Hypertension Titration", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "card-svc-postpci", categoryKey: "card-cat-rehab", name: "Post-Stent (PCI) / CABG Follow-up", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "card-svc-hf", categoryKey: "card-cat-rehab", name: "Heart Failure & Fluid Optimization", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "card-ecosprin-75", brandName: "Ecosprin", genericName: "Aspirin (Enteric Coated)", strength: "75 mg", form: "tablet", drugClass: "nsaid" },
          { key: "card-clopid-75", brandName: "Clopid / Anclog", genericName: "Clopidogrel", strength: "75 mg", form: "tablet", drugClass: "antiplatelet" },
          { key: "card-atova-20", brandName: "Atova / Lipicon", genericName: "Atorvastatin", strength: "20 mg", form: "tablet", drugClass: "statin" },
          { key: "card-rovast-10", brandName: "Rovast", genericName: "Rosuvastatin", strength: "10 mg", form: "tablet", drugClass: "statin" },
          { key: "card-bizoran-5-20", brandName: "Bizoran", genericName: "Amlodipine + Olmesartan", strength: "5/20 mg", form: "tablet", drugClass: "antihypertensive" },
          { key: "card-camlodin-5", brandName: "Camlodin", genericName: "Amlodipine", strength: "5 mg", form: "tablet", drugClass: "ccb" },
          { key: "card-osartil-50", brandName: "Osartil", genericName: "Losartan Potassium", strength: "50 mg", form: "tablet", drugClass: "arb" },
          { key: "card-telmilok-40", brandName: "Telmilok", genericName: "Telmisartan", strength: "40 mg", form: "tablet", drugClass: "arb" },
          { key: "card-concor-5", brandName: "Concor / Bislol", genericName: "Bisoprolol", strength: "2.5 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "card-concor-5mg", brandName: "Concor", genericName: "Bisoprolol", strength: "5 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "card-carva-625", brandName: "Carva", genericName: "Carvedilol", strength: "6.25 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "card-nitrocontin", brandName: "Nitrocontin", genericName: "Glyceryl Trinitrate (GTN)", strength: "2.6 mg", form: "tablet", drugClass: "nitrate" },
          { key: "card-vastarel-mr", brandName: "Vastarel MR", genericName: "Trimetazidine", strength: "35 mg", form: "tablet", drugClass: "antianginal" },
          { key: "card-fusid-40", brandName: "Fusid / Lasix", genericName: "Furosemide", strength: "40 mg", form: "tablet", drugClass: "diuretic" },
          { key: "card-fusid-plus", brandName: "Fusid Plus", genericName: "Furosemide + Spironolactone", strength: "20/50 mg", form: "tablet", drugClass: "diuretic" },
          { key: "card-empa-10", brandName: "Empa / Jardiance", genericName: "Empagliflozin", strength: "10 mg", form: "tablet", drugClass: "sglt2" },
          { key: "card-arnigen-50", brandName: "Arnigen", genericName: "Sacubitril + Valsartan", strength: "50 mg", form: "tablet", drugClass: "arni" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "card-adv-1", groupName: "হৃদরোগ ও রক্তচাপ পরামর্শ", textBn: "খাবারে কাঁচা বা আলগা লবণ সম্পূর্ণ বর্জন করবেন।", sortOrder: 1 },
          { key: "card-adv-2", groupName: "হৃদরোগ ও রক্তচাপ পরামর্শ", textBn: "গরু ও খাসির মাংস, ঘি, মাখন ও অতিরিক্ত চর্বিযুক্ত খাবার এড়িয়ে চলবেন।", sortOrder: 2 },
          { key: "card-adv-3", groupName: "হৃদরোগ ও রক্তচাপ পরামর্শ", textBn: "রক্ত পাতলা করার ও প্রেশারের ওষুধ একদিনও বাদ দেবেন না।", sortOrder: 3 },
          { key: "card-adv-4", groupName: "হৃদরোগ ও রক্তচাপ পরামর্শ", textBn: "বুকে চাপ, তীব্র ব্যথা বা শ্বাসকষ্ট হলে জিহ্বার নিচে স্প্রে/ট্যাবলেট দিয়ে দ্রুত নিকটস্থ হাসপাতালের জরুরি বিভাগে যাবেন।", sortOrder: 4 },
          { key: "card-adv-5", groupName: "হৃদরোগ ও রক্তচাপ পরামর্শ", textBn: "সপ্তাহে অন্তত ২ দিন বাসায় রক্তচাপ মেপে চার্টে লিখে রাখবেন।", sortOrder: 5 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "card",
          ["Exertional chest tightness / heaviness", "Palpitation & dizziness", "Shortness of breath on exertion (NYHA II/III)", "Uncontrolled high blood pressure", "Bilateral ankle swelling", "Post-PCI / Post-CABG routine follow-up"],
          ["BP: 140/90 mmHg, Pulse: 76/min regular", "JVP: Not raised, Ankle Edema: Nil", "Precordium: S1 & S2 audible, no added murmur", "Lungs: Clear, no basal crepitations", "SpO2: 98% on room air"],
          ["Essential Hypertension", "Ischemic Heart Disease (IHD) / Stable Angina", "Heart Failure with Reduced Ejection Fraction (HFrEF)", "Dyslipidemia", "Atrial Fibrillation", "Post-PCI Status on DAPT"],
          ["12-Lead ECG", "2D & Color Doppler Echocardiogram", "Fasting Lipid Profile", "Troponin-I (High Sensitivity)", "Serum Creatinine & Electrolytes", "NT-proBNP", "Exercise Tolerance Test (ETT)", "24-Hour Holter ECG"]
        ),
        procedureLogSuggestions: [
          "12-Lead ECG reviewed in chamber: Normal Sinus Rhythm",
          "2D Echo reviewed: LVEF assessed, regional wall motion noted",
          "Home BP log reviewed & antihypertensive dose titrated",
          "DAPT (Dual Antiplatelet Therapy) compliance verified",
          "Fluid restriction (<1.5 L/day) & salt restriction counseled",
        ],
      };
    }

    // 4. DERMATOLOGY & VENEREOLOGY
    case "dermatology": {
      const { categories, services } = buildServices(
        "derm",
        [
          { key: "derm-cat-clin", name: "Medical Skin, Hair & Nail Care" },
          { key: "derm-cat-aest", name: "Dermatosurgery & Aesthetic Procedures" },
        ],
        [
          { key: "derm-svc-acne", categoryKey: "derm-cat-clin", name: "Acne, Melasma & Pigmentation Consult", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "derm-svc-hair", categoryKey: "derm-cat-clin", name: "Hair Fall & Scalp Trichoscopy Eval", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "derm-svc-peel", categoryKey: "derm-cat-aest", name: "Chemical Peel Session", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "derm-svc-prp", categoryKey: "derm-cat-aest", name: "PRP Therapy (Hair / Skin)", durationMinutes: 45, priceBdt: 0, bookableOnline: true },
          { key: "derm-svc-cautery", categoryKey: "derm-cat-aest", name: "Electrocautery / Cryotherapy (Warts / Tags)", durationMinutes: 30, priceBdt: 0, bookableOnline: false },
          { key: "derm-svc-biopsy", categoryKey: "derm-cat-aest", name: "Skin Punch Biopsy", durationMinutes: 30, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "derm-bilan-20", brandName: "Bilan", genericName: "Bilastine", strength: "20 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "derm-rupa-10", brandName: "Rupa", genericName: "Rupatadine", strength: "10 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "derm-fexo-180", brandName: "Fexo", genericName: "Fexofenadine", strength: "180 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "derm-flugal-150", brandName: "Flugal", genericName: "Fluconazole", strength: "150 mg", form: "capsule", drugClass: "antifungal" },
          { key: "derm-itra-100", brandName: "Itra", genericName: "Itraconazole", strength: "100 mg", form: "capsule", drugClass: "antifungal" },
          { key: "derm-terbin-250", brandName: "Terbin", genericName: "Terbinafine", strength: "250 mg", form: "tablet", drugClass: "antifungal" },
          { key: "derm-doxicap-100", brandName: "Doxicap", genericName: "Doxycycline", strength: "100 mg", form: "capsule", drugClass: "tetracycline" },
          { key: "derm-fungiwin-crm", brandName: "Fungiwin", genericName: "Luliconazole", strength: "1%", form: "cream", drugClass: "antifungal" },
          { key: "derm-elomet-crm", brandName: "Elomet", genericName: "Mometasone Furoate", strength: "0.1%", form: "cream", drugClass: "corticosteroid" },
          { key: "derm-dermovate-crm", brandName: "Dermovate", genericName: "Clobetasol Propionate", strength: "0.05%", form: "cream", drugClass: "corticosteroid" },
          { key: "derm-tacrol-oint", brandName: "Tacrol", genericName: "Tacrolimus", strength: "0.1%", form: "ointment", drugClass: "calcineurin_inhibitor" },
          { key: "derm-acnegel", brandName: "Epiduo / Acnegel", genericName: "Adapalene + Benzoyl Peroxide", strength: "0.1% + 2.5%", form: "gel", drugClass: "retinoid" },
          { key: "derm-scabex", brandName: "Scabex", genericName: "Permethrin", strength: "5%", form: "cream", drugClass: "scabicide" },
          { key: "derm-danfree", brandName: "Danfree / Select Plus", genericName: "Ketoconazole Shampoo", strength: "2%", form: "shampoo", drugClass: "antifungal" },
          { key: "derm-minoxidil", brandName: "Tugain / Splendora", genericName: "Minoxidil Topical Solution", strength: "5%", form: "lotion", drugClass: "hair_growth" },
          { key: "derm-sunscreen", brandName: "Broad Spectrum Sunscreen", genericName: "SPF 50+ PA+++ Sunscreen", strength: "SPF 50+", form: "lotion", drugClass: "photoprotection" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "derm-adv-1", groupName: "ত্বক ও এলার্জি যত্ন", textBn: "ক্ষারযুক্ত সাবান ব্যবহার না করে মৃদু ক্লিনজার ও ময়েশ্চারাইজার ব্যবহার করবেন।", sortOrder: 1 },
          { key: "derm-adv-2", groupName: "ত্বক ও এলার্জি যত্ন", textBn: "রোদে বের হওয়ার ২০ মিনিট আগে সানস্ক্রিন (SPF 50+) লাগাবেন।", sortOrder: 2 },
          { key: "derm-adv-3", groupName: "ফাঙ্গাল ও ছোঁয়াচে রোগ", textBn: "সুতি ঢিলেঢালা কাপড় পরবেন; তোয়ালে, গামছা ও বিছানার চাদর গরম পানিতে ধুয়ে আলাদা ব্যবহার করবেন।", sortOrder: 3 },
          { key: "derm-adv-4", groupName: "ফাঙ্গাল ও ছোঁয়াচে রোগ", textBn: "চিকিৎসকের পরামর্শ ছাড়া ফার্মেসি থেকে স্টেরয়েড মলম কিনে লাগাবেন না।", sortOrder: 4 },
          { key: "derm-adv-5", groupName: "ব্রণ ও চুলের যত্ন", textBn: "ব্রণ নখ দিয়ে খুঁটবেন না; রাতে কেবল আক্রান্ত স্থানে পাতলা করে জেল লাগাবেন।", sortOrder: 5 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "derm",
          ["Itchy annular skin rash", "Acne & facial post-inflammatory spots", "Diffuse hair fall & dandruff", "Chronic generalized itching / hives", "Dryness, scaling & eczema patches", "Nail discoloration & thickening", "Night-time intense itching (finger webs)"],
          ["Well-demarcated erythematous scaly plaque with active border", "Comedones, papules & pustules over cheeks/forehead", "Excoriated papules over interdigital clefts", "Silvery scaly plaques over extensor surfaces", "Dermoscopy: Positive clinical pattern"],
          ["Tinea Corporis / Tinea Cruris", "Acne Vulgaris", "Atopic Dermatitis / Eczema", "Scabies", "Chronic Spontaneous Urticaria", "Seborrheic Dermatitis", "Androgenetic Alopecia", "Psoriasis Vulgaris"],
          ["Skin Scraping / Nail Clipping for Fungal KOH", "CBC with Absolute Eosinophil Count", "Serum Total IgE", "TSH & Serum Ferritin", "Fasting Blood Sugar", "VDRL / TPHA", "Skin Biopsy for Histopathology"]
        ),
        procedureLogSuggestions: [
          "Dermoscopy examination performed & documented",
          "PRP Session completed under aseptic precaution",
          "Chemical Peel applied & neutralized cleanly",
          "Electrocautery / Cryotherapy of skin lesions completed",
          "Family/contact simultaneous treatment advised (Scabies/Tinea)",
        ],
      };
    }

    // 5. ENDOCRINOLOGY & DIABETOLOGY
    case "endocrinology": {
      const { categories, services } = buildServices(
        "endo",
        [
          { key: "endo-cat-dm", name: "Diabetes & Glycemic Care" },
          { key: "endo-cat-hormone", name: "Thyroid, PCOS & Metabolic Care" },
        ],
        [
          { key: "endo-svc-dm", categoryKey: "endo-cat-dm", name: "Comprehensive Diabetes & Insulin Titration", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "endo-svc-foot", categoryKey: "endo-cat-dm", name: "Diabetic Neuropathy & Foot Screening", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "endo-svc-thyroid", categoryKey: "endo-cat-hormone", name: "Thyroid Disorder Evaluation", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "endo-svc-obesity", categoryKey: "endo-cat-hormone", name: "Obesity, Metabolic & PCOS Hormone Consult", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "endo-comet-500", brandName: "Comet", genericName: "Metformin", strength: "500 mg", form: "tablet", drugClass: "biguanide" },
          { key: "endo-comet-xr", brandName: "Comet XR", genericName: "Metformin Extended Release", strength: "500 mg", form: "tablet", drugClass: "biguanide" },
          { key: "endo-secrin-2", brandName: "Secrin", genericName: "Glimepiride", strength: "2 mg", form: "tablet", drugClass: "sulfonylurea" },
          { key: "endo-diamicron-60", brandName: "Diamicron MR", genericName: "Gliclazide", strength: "60 mg", form: "tablet", drugClass: "sulfonylurea" },
          { key: "endo-linatab-5", brandName: "Linatab", genericName: "Linagliptin", strength: "5 mg", form: "tablet", drugClass: "dpp4" },
          { key: "endo-linatab-m", brandName: "Linatab M", genericName: "Linagliptin + Metformin", strength: "2.5/500 mg", form: "tablet", drugClass: "dpp4" },
          { key: "endo-galvus-met", brandName: "Galvus Met / Vildapin Plus", genericName: "Vildagliptin + Metformin", strength: "50/500 mg", form: "tablet", drugClass: "dpp4" },
          { key: "endo-empa-10", brandName: "Empa / Jardiance", genericName: "Empagliflozin", strength: "10 mg", form: "tablet", drugClass: "sglt2" },
          { key: "endo-thyrox-50", brandName: "Thyrox", genericName: "Levothyroxine Sodium", strength: "50 mcg", form: "tablet", drugClass: "thyroid_hormone" },
          { key: "endo-thyrox-25", brandName: "Thyrox", genericName: "Levothyroxine Sodium", strength: "25 mcg", form: "tablet", drugClass: "thyroid_hormone" },
          { key: "endo-carbimazole", brandName: "Mercazole", genericName: "Carbimazole", strength: "5 mg", form: "tablet", drugClass: "antithyroid" },
          { key: "endo-glargine", brandName: "Lantus / Basalog Pen", genericName: "Insulin Glargine", strength: "100 IU/ml", form: "injection", drugClass: "insulin" },
          { key: "endo-mixtard", brandName: "Maxsulin / Mixtard 30/70", genericName: "Premixed Human Insulin 30/70", strength: "100 IU/ml", form: "injection", drugClass: "insulin" },
          { key: "endo-drise-40k", brandName: "D-Rise", genericName: "Cholecalciferol (Vitamin D3)", strength: "40000 IU", form: "capsule", drugClass: "vitamin" },
          { key: "endo-atova-10", brandName: "Atova", genericName: "Atorvastatin", strength: "10 mg", form: "tablet", drugClass: "statin" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "endo-adv-1", groupName: "ডায়াবেটিস নিয়মাবলী", textBn: "চিনি, মিষ্টি, কোমল পানীয় ও অতিরিক্ত সাদা ভাত কমিয়ে শাকসবজি ও আঁশযুক্ত খাবার খাবেন।", sortOrder: 1 },
          { key: "endo-adv-2", groupName: "ডায়াবেটিস নিয়মাবলী", textBn: "প্রতিদিন অন্তত ৪০ মিনিট দ্রুত হাঁটবেন এবং পায়ের যত্ন নেবেন (খালি পায়ে হাঁটবেন না)।", sortOrder: 2 },
          { key: "endo-adv-3", groupName: "ডায়াবেটিস নিয়মাবলী", textBn: "হঠাৎ ঘাম দেওয়া, বুক ধড়ফড় বা মাথা ঘুরলে (হাইপোগ্লাইসেমিয়া) সাথে সাথে চিনি বা গ্লুকোজ পানি খাবেন।", sortOrder: 3 },
          { key: "endo-adv-4", groupName: "থাইরয়েড নিয়মাবলী", textBn: "থাইরয়েডের ওষুধ (Thyrox) প্রতিদিন সকালে একদম খালি পেটে খাবেন এবং খাওয়ার ৪৫ মিনিট পর নাস্তা করবেন।", sortOrder: 4 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "endo",
          ["Uncontrolled blood sugar levels", "Polyuria, polydipsia & weight loss", "Weight gain, lethargy & cold intolerance", "Palpitation, tremor & heat intolerance", "Tingling & burning sensation in both feet", "Anterior neck swelling (Goiter)"],
          ["Weight: __ kg, BMI: __ kg/m², BP: 130/80 mmHg", "Capillary RBS in chamber: __ mmol/L", "Thyroid gland: Diffusely enlarged / Non-tender", "Feet: Peripheral pulses intact, monofilament sensation normal"],
          ["Type 2 Diabetes Mellitus (Uncontrolled)", "Primary Hypothyroidism", "Graves' Disease / Hyperthyroidism", "Diabetic Peripheral Neuropathy", "Metabolic Syndrome & Dyslipidemia", "Polycystic Ovary Syndrome (PCOS)"],
          ["FBS & 2 Hours After Breakfast (2h ABF)", "HbA1c", "TSH, FT4 & FT3", "Anti-TPO Antibody", "Fasting Lipid Profile", "Spot Urine ACR (Microalbumin)", "Serum Creatinine & SGPT", "USG of Thyroid Gland"]
        ),
        procedureLogSuggestions: [
          "SMBG (Home Glucometer Chart) reviewed & insulin units adjusted",
          "Insulin pen injection technique & site rotation demonstrated",
          "Diabetic foot monofilament & pulse check performed",
          "Hypoglycemia rescue rule (15g glucose) explained",
          "Diabetic diet chart & calorie target provided",
        ],
      };
    }

    // 6. GASTROENTEROLOGY & HEPATOLOGY
    case "gastroenterology": {
      const { categories, services } = buildServices(
        "gi",
        [
          { key: "gi-cat-luminal", name: "Digestive & Luminal GI Care" },
          { key: "gi-cat-liver", name: "Hepatology, Fatty Liver & Pancreas" },
        ],
        [
          { key: "gi-svc-gerd", categoryKey: "gi-cat-luminal", name: "GERD, Peptic Ulcer & IBS Evaluation", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "gi-svc-liver", categoryKey: "gi-cat-liver", name: "Fatty Liver, Hepatitis & Cirrhosis Consult", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "gi-svc-endo", categoryKey: "gi-cat-luminal", name: "Endoscopy / Colonoscopy Pre- & Post-Review", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "gi-maxpro-40", brandName: "Maxpro", genericName: "Esomeprazole", strength: "40 mg", form: "tablet", drugClass: "ppi" },
          { key: "gi-dexlan-30", brandName: "Dexlan", genericName: "Dexlansoprazole", strength: "30 mg", form: "capsule", drugClass: "ppi" },
          { key: "gi-rabeca-20", brandName: "Rabeca", genericName: "Rabeprazole", strength: "20 mg", form: "tablet", drugClass: "ppi" },
          { key: "gi-itopan-50", brandName: "Itopan", genericName: "Itopride Hydrochloride", strength: "50 mg", form: "tablet", drugClass: "prokinetic" },
          { key: "gi-meverine-135", brandName: "Meverine", genericName: "Mebeverine Hydrochloride", strength: "135 mg", form: "tablet", drugClass: "antispasmodic" },
          { key: "gi-algin-50", brandName: "Algin", genericName: "Tiemonium Methylsulphate", strength: "50 mg", form: "tablet", drugClass: "antispasmodic" },
          { key: "gi-rifagut-550", brandName: "Rifagut", genericName: "Rifaximin", strength: "550 mg", form: "tablet", drugClass: "rifamycin" },
          { key: "gi-urso-300", brandName: "Urso / Livacol", genericName: "Ursodeoxycholic Acid", strength: "300 mg", form: "tablet", drugClass: "hepatoprotective" },
          { key: "gi-gaviscon", brandName: "Gaviscon / Algicid", genericName: "Sodium Alginate + Potassium Bicarbonate", strength: "200 ml", form: "suspension", drugClass: "antacid" },
          { key: "gi-avolac", brandName: "Avolac", genericName: "Lactulose", strength: "3.35 g/5 ml", form: "syrup", drugClass: "laxative" },
          { key: "gi-probio", brandName: "Probio", genericName: "Multi-strain Probiotic", strength: "4 Billion CFU", form: "capsule", drugClass: "probiotic" },
          { key: "gi-amodis-400", brandName: "Amodis", genericName: "Metronidazole", strength: "400 mg", form: "tablet", drugClass: "nitroimidazole" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "gi-adv-1", groupName: "গ্যাস্ট্রিক ও পরিপাকতন্ত্র", textBn: "অতিরিক্ত ঝাল, মসলাযুক্ত, ভাজাপোড়া ও বাইরের খাবার এড়িয়ে চলবেন।", sortOrder: 1 },
          { key: "gi-adv-2", groupName: "গ্যাস্ট্রিক ও পরিপাকতন্ত্র", textBn: "রাতের খাবার ঘুমানোর অন্তত ২–৩ ঘণ্টা আগে শেষ করবেন; খাওয়ার সাথে সাথে শুয়ে পড়বেন না।", sortOrder: 2 },
          { key: "gi-adv-3", groupName: "গ্যাস্ট্রিক ও পরিপাকতন্ত্র", textBn: "চিকিৎসকের পরামর্শ ছাড়া ব্যথার ওষুধ (NSAIDs) খাবেন না।", sortOrder: 3 },
          { key: "gi-adv-4", groupName: "লিভারের যত্ন", textBn: "ফ্যাটি লিভার নিয়ন্ত্রণে মিষ্টি ও চর্বি কমিয়ে ওজন নিয়ন্ত্রণ ও নিয়মিত হাঁটবেন।", sortOrder: 4 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "gi",
          ["Heartburn, acid regurgitation & bloating", "Upper abdominal pain & early satiety", "Altered bowel habit (diarrhea / constipation)", "Jaundice & loss of appetite", "Chronic constipation", "Black tarry stool / GI bleed history"],
          ["Jaundice: Nil / (+), Pallor: Nil, Ascites: Absent", "Abdomen: Soft, mild epigastric tenderness, no organomegaly", "Liver: Just palpable / Non-palpable, Spleen: Not palpable"],
          ["Gastroesophageal Reflux Disease (GERD)", "Peptic Ulcer Disease (PUD)", "Irritable Bowel Syndrome (IBS)", "Metabolic Dysfunction-Associated Steatotic Liver Disease (Fatty Liver)", "Chronic Hepatitis B", "Functional Dyspepsia"],
          ["Upper GI Endoscopy", "USG of Whole Abdomen", "Liver Function Test (S. Bilirubin, ALT, AST, ALP)", "H. pylori Stool Antigen", "HBsAg & Anti-HCV", "CBC & Prothrombin Time (PT/INR)", "FibroScan of Liver", "Colonoscopy"]
        ),
        procedureLogSuggestions: [
          "Upper GI Endoscopy findings reviewed & H. pylori regimen planned",
          "FibroScan / Liver stiffness score recorded",
          "Low-FODMAP & reflux dietary modification explained",
          "NSAID avoidance & gastroprotection advised",
        ],
      };
    }

    // 7. PULMONOLOGY / CHEST MEDICINE
    case "pulmonology": {
      const { categories, services } = buildServices(
        "pulm",
        [{ key: "pulm-cat-resp", name: "Respiratory Diagnostics & Airway Therapy" }],
        [
          { key: "pulm-svc-asthma", categoryKey: "pulm-cat-resp", name: "Asthma & COPD Inhaler Optimization", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "pulm-svc-pft", categoryKey: "pulm-cat-resp", name: "Spirometry / Pulmonary Function Test (PFT)", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "pulm-svc-neb", categoryKey: "pulm-cat-resp", name: "In-Chamber Bronchodilator Nebulization", durationMinutes: 20, priceBdt: 0, bookableOnline: false },
          { key: "pulm-svc-cough", categoryKey: "pulm-cat-resp", name: "Chronic Cough & Interstitial Lung Consult", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "pulm-sultolin", brandName: "Sultolin / Ventolin", genericName: "Salbutamol Inhaler", strength: "100 mcg/puff", form: "inhaler", drugClass: "saba" },
          { key: "pulm-fobocort", brandName: "Fobocort / Symbicort", genericName: "Budesonide + Formoterol Inhaler", strength: "200/6 mcg", form: "inhaler", drugClass: "ics_laba" },
          { key: "pulm-ticamet", brandName: "Ticamet / Seretide", genericName: "Fluticasone + Salmeterol Inhaler", strength: "250/25 mcg", form: "inhaler", drugClass: "ics_laba" },
          { key: "pulm-tiova", brandName: "Tiova", genericName: "Tiotropium Inhaler", strength: "9 mcg", form: "inhaler", drugClass: "lama" },
          { key: "pulm-monas-10", brandName: "Monas", genericName: "Montelukast", strength: "10 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "pulm-doxiva-400", brandName: "Doxiva", genericName: "Doxofylline", strength: "400 mg", form: "tablet", drugClass: "xanthine" },
          { key: "pulm-cortan-10", brandName: "Cortan", genericName: "Prednisolone", strength: "10 mg", form: "tablet", drugClass: "corticosteroid" },
          { key: "pulm-mucospel", brandName: "Mucospel", genericName: "Acetylcysteine", strength: "600 mg", form: "tablet", drugClass: "mucolytic" },
          { key: "pulm-ambrox", brandName: "Ambrox", genericName: "Ambroxol", strength: "15 mg/5 ml", form: "syrup", drugClass: "mucolytic" },
          { key: "pulm-mirakof", brandName: "Mirakof", genericName: "Butamirate Citrate", strength: "7.5 mg/5 ml", form: "syrup", drugClass: "antitussive" },
          { key: "pulm-moxaclav-625", brandName: "Moxaclav", genericName: "Amoxicillin + Clavulanic Acid", strength: "625 mg", form: "tablet", drugClass: "penicillin" },
          { key: "pulm-zimax-500", brandName: "Zimax", genericName: "Azithromycin", strength: "500 mg", form: "tablet", drugClass: "macrolide" },
          { key: "pulm-flomist", brandName: "Flomist / Avamys", genericName: "Fluticasone Furoate Nasal Spray", strength: "27.5 mcg", form: "spray", drugClass: "corticosteroid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "pulm-adv-1", groupName: "শ্বাসকষ্ট ও ইনহেলার নিয়মাবলী", textBn: "ইনহেলার ব্যবহারের পর প্রতিবার পরিষ্কার পানি দিয়ে ভালোভাবে মুখ ও গলা কুলি করবেন।", sortOrder: 1 },
          { key: "pulm-adv-2", groupName: "শ্বাসকষ্ট ও ইনহেলার নিয়মাবলী", textBn: "ধুলাবালি, ধোঁয়া, মশার কয়েল ও ঠান্ডা আবহাওয়া থেকে দূরে থাকবেন; বাইরে বের হলে মাস্ক পরবেন।", sortOrder: 2 },
          { key: "pulm-adv-3", groupName: "শ্বাসকষ্ট ও ইনহেলার নিয়মাবলী", textBn: "ধূমপান সম্পূর্ণরূপে বর্জন করবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "pulm",
          ["Chronic cough > 3 weeks", "Episodic wheezing & shortness of breath", "Nocturnal cough & chest tightness", "Cough with mucoid/purulent sputum", "Fever, cough & pleuritic chest pain", "Exertional dyspnea in chronic smoker"],
          ["SpO2: 96% on room air, RR: 20/min", "Chest: Bilateral polyphonic wheeze / rhonchi", "Chest: Vesicular breath sound with prolonged expiration", "Basal crepitations present"],
          ["Bronchial Asthma", "Chronic Obstructive Pulmonary Disease (COPD)", "Community-Acquired Pneumonia (CAP)", "Acute Bronchitis", "Cough-Variant Asthma", "Pulmonary Tuberculosis (Suspected / Follow-up)"],
          ["Chest X-Ray P/A View", "Spirometry with Post-Bronchodilator Reversibility", "CBC with ESR", "Sputum for AFB & GeneXpert MTB/RIF", "Serum Total IgE", "HRCT of Chest"]
        ),
        procedureLogSuggestions: [
          "MDI Inhaler + Spacer technique demonstrated & verified",
          "Peak Expiratory Flow Rate (PEFR) & SpO2 logged",
          "Written Asthma Action Plan explained to patient",
          "Smoking cessation counseling conducted",
        ],
      };
    }

    // 8. NEPHROLOGY
    case "nephrology": {
      const { categories, services } = buildServices(
        "neph",
        [{ key: "neph-cat-ckd", name: "CKD, Electrolyte & Dialysis Care" }],
        [
          { key: "neph-svc-ckd", categoryKey: "neph-cat-ckd", name: "Chronic Kidney Disease (CKD) Stage Management", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "neph-svc-dkd", categoryKey: "neph-cat-ckd", name: "Diabetic Nephropathy & Proteinuria Care", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "neph-svc-hd", categoryKey: "neph-cat-ckd", name: "Maintenance Hemodialysis Review", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "neph-fusid-40", brandName: "Fusid", genericName: "Furosemide", strength: "40 mg", form: "tablet", drugClass: "diuretic" },
          { key: "neph-torsemide-10", brandName: "Dytor / Torad", genericName: "Torsemide", strength: "10 mg", form: "tablet", drugClass: "diuretic" },
          { key: "neph-cilnidipine", brandName: "Cilacar / Cilnidip", genericName: "Cilnidipine", strength: "10 mg", form: "tablet", drugClass: "ccb" },
          { key: "neph-sodibicarb", brandName: "Sodibicarb", genericName: "Sodium Bicarbonate", strength: "600 mg", form: "tablet", drugClass: "alkalinizer" },
          { key: "neph-phoslo", brandName: "Phoslo / Calacet", genericName: "Calcium Acetate", strength: "667 mg", form: "tablet", drugClass: "phosphate_binder" },
          { key: "neph-ketosteril", brandName: "Ketosteril / Renoket", genericName: "Alpha-Ketoanalogues + Essential Amino Acids", strength: "600 mg", form: "tablet", drugClass: "renal_nutrition" },
          { key: "neph-febuxo-40", brandName: "Febuxo", genericName: "Febuxostat", strength: "40 mg", form: "tablet", drugClass: "xanthine_oxidase" },
          { key: "neph-rocaltrol", brandName: "Rocaltrol", genericName: "Calcitriol", strength: "0.25 mcg", form: "capsule", drugClass: "vitamin_d" },
          { key: "neph-epo-4000", brandName: "Epoetin", genericName: "Recombinant Erythropoietin", strength: "4000 IU", form: "injection", drugClass: "esa" },
          { key: "neph-empa-10", brandName: "Empa", genericName: "Empagliflozin", strength: "10 mg", form: "tablet", drugClass: "sglt2" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "neph-adv-1", groupName: "কিডনি রোগীর নিয়মাবলী", textBn: "চিকিৎসকের পরামর্শ ছাড়া কোনো ব্যথার ওষুধ (NSAIDs) বা হার্বাল ওষুধ কখনোই খাবেন না।", sortOrder: 1 },
          { key: "neph-adv-2", groupName: "কিডনি রোগীর নিয়মাবলী", textBn: "নির্ধারিত পরিমাণের বেশি পানি পান করবেন না এবং খাবারে আলগা লবণ বর্জন করবেন।", sortOrder: 2 },
          { key: "neph-adv-3", groupName: "কিডনি রোগীর নিয়মাবলী", textBn: "কামরাঙা সম্পূর্ণ বর্জন করবেন; পটাশিয়াম বেশি থাকলে ডাবের পানি ও ফলের রস এড়িয়ে চলবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "neph",
          ["Raised serum creatinine", "Facial puffiness & bilateral leg swelling", "Frothy urine (proteinuria)", "Decreased urine output", "Uncontrolled hypertension with renal impairment"],
          ["BP: 150/90 mmHg, Bilateral pitting pedal edema (+)", "Pallor: Moderate, Chest: Clear / Basal creps", "eGFR calculated & staged"],
          ["Chronic Kidney Disease (CKD Stage 3 / 4 / 5)", "Diabetic Kidney Disease (DKD)", "Hypertensive Nephrosclerosis", "Nephrotic Syndrome", "Acute Kidney Injury (AKI)", "Complicated UTI / Pyelonephritis"],
          ["Serum Creatinine & eGFR", "Serum Electrolytes (Na, K, Cl, HCO3)", "Urine R/M/E & Spot Urine ACR/PCR", "CBC, Iron Profile & iPTH", "Serum Calcium, Phosphate & Uric Acid", "USG of KUB Region"]
        ),
        procedureLogSuggestions: [
          "eGFR calculated & renal dose adjustment verified for all drugs",
          "Strict NSAID & nephrotoxin avoidance counseled",
          "Renal diet (low salt, controlled potassium/protein) reviewed",
          "Fluid intake target & daily weight tracking advised",
        ],
      };
    }

    // 9. NEUROLOGY
    case "neurology": {
      const { categories, services } = buildServices(
        "neuro",
        [{ key: "neuro-cat-spec", name: "Stroke, Headache, Epilepsy & Neuropathy" }],
        [
          { key: "neuro-svc-stroke", categoryKey: "neuro-cat-spec", name: "Stroke Prevention & Post-Stroke Rehab Consult", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "neuro-svc-headache", categoryKey: "neuro-cat-spec", name: "Migraine & Chronic Headache Clinic", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "neuro-svc-epilepsy", categoryKey: "neuro-cat-spec", name: "Epilepsy & Seizure Disorder Review", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "neuro-svc-neuropathy", categoryKey: "neuro-cat-spec", name: "Neuropathy, Vertigo & Spine Radiculopathy", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "neuro-pregaba-75", brandName: "Pregaba / Neuropen", genericName: "Pregabalin", strength: "75 mg", form: "capsule", drugClass: "gabapentinoid" },
          { key: "neuro-tryptin-10", brandName: "Tryptin", genericName: "Amitriptyline", strength: "10 mg", form: "tablet", drugClass: "tca" },
          { key: "neuro-tufnil-200", brandName: "Tufnil", genericName: "Tolfenamic Acid", strength: "200 mg", form: "tablet", drugClass: "nsaid" },
          { key: "neuro-rizine-10", brandName: "Rizine / Sibelium", genericName: "Flunarizine", strength: "10 mg", form: "tablet", drugClass: "calcium_blocker" },
          { key: "neuro-inderal-20", brandName: "Inderal", genericName: "Propranolol", strength: "20 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "neuro-iracet-500", brandName: "Iracet", genericName: "Levetiracetam", strength: "500 mg", form: "tablet", drugClass: "antiepileptic" },
          { key: "neuro-valproate", brandName: "Vallex / Epival", genericName: "Sodium Valproate", strength: "500 mg", form: "tablet", drugClass: "antiepileptic" },
          { key: "neuro-beklo-10", brandName: "Beklo", genericName: "Baclofen", strength: "10 mg", form: "tablet", drugClass: "muscle_relaxant" },
          { key: "neuro-syndopa", brandName: "Syndopa", genericName: "Levodopa + Carbidopa", strength: "110 mg", form: "tablet", drugClass: "antiparkinson" },
          { key: "neuro-stugeron", brandName: "Cinnaron / Stugeron", genericName: "Cinnarizine", strength: "15 mg", form: "tablet", drugClass: "antivertigo" },
          { key: "neuro-ecosprin-75", brandName: "Ecosprin", genericName: "Aspirin", strength: "75 mg", form: "tablet", drugClass: "nsaid" },
          { key: "neuro-atova-20", brandName: "Atova", genericName: "Atorvastatin", strength: "20 mg", form: "tablet", drugClass: "statin" },
          { key: "neuro-mecobal", brandName: "Mecobal", genericName: "Mecobalamin", strength: "500 mcg", form: "tablet", drugClass: "vitamin" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "neuro-adv-1", groupName: "মাইগ্রেন ও স্নায়ুরোগ", textBn: "নিয়মিত নির্দিষ্ট সময়ে ঘুমাবেন; দীর্ঘক্ষণ না খেয়ে থাকা, অতিরিক্ত রোদ ও দুশ্চিন্তা এড়িয়ে চলবেন।", sortOrder: 1 },
          { key: "neuro-adv-2", groupName: "খিঁচুনি ও স্ট্রোক সতর্কতা", textBn: "খিঁচুনি বা স্ট্রোকের ওষুধ চিকিৎসকের পরামর্শ ছাড়া এক বেলার জন্যও বন্ধ করবেন না।", sortOrder: 2 },
          { key: "neuro-adv-3", groupName: "খিঁচুনি ও স্ট্রোক সতর্কতা", textBn: "মুখ বেঁকে যাওয়া, হাত-পা অবশ হওয়া বা কথা জড়িয়ে গেলে দ্রুত হাসপাতালের জরুরি বিভাগে যাবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "neuro",
          ["Recurrent throbbing unilateral headache with nausea", "Vertigo & imbalance", "Numbness, tingling & burning pain in limbs", "Neck/back pain radiating down limb", "History of seizure / loss of consciousness", "Post-stroke limb weakness", "Hand tremor & slowness"],
          ["GCS: 15/15, Higher psychic functions intact", "Cranial nerves: Intact, Pupils equal & reactive", "Motor: Power 5/5 in all 4 limbs, Plantar: Bilateral flexor", "Sensory: Stocking-glove hypoesthesia"],
          ["Migraine without Aura", "Tension-Type Headache", "Peripheral Neuropathy", "Cervical / Lumbar Radiculopathy", "Ischemic Stroke (Old / Follow-up)", "Epilepsy / Seizure Disorder", "Benign Paroxysmal Positional Vertigo (BPPV)"],
          ["MRI of Brain", "MRI of Lumbosacral / Cervical Spine", "CT Scan of Brain", "Electroencephalogram (EEG)", "Nerve Conduction Study (NCS) & EMG", "Serum Vitamin B12 & TSH", "Fasting Lipid Profile & HbA1c"]
        ),
        procedureLogSuggestions: [
          "Full cranial nerve, motor & reflex exam documented",
          "Migraine trigger diary & prophylaxis counseled",
          "Seizure safety precautions (no swimming/driving) explained",
          "Secondary stroke prevention (BP, statin, antiplatelet) verified",
        ],
      };
    }

    // 10. RHEUMATOLOGY
    case "rheumatology": {
      const { categories, services } = buildServices(
        "rheu",
        [{ key: "rheu-cat-joint", name: "Arthritis, Autoimmune & Joint Procedures" }],
        [
          { key: "rheu-svc-ra", categoryKey: "rheu-cat-joint", name: "Rheumatoid Arthritis & DMARD Monitoring", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "rheu-svc-sle", categoryKey: "rheu-cat-joint", name: "Lupus (SLE), Vasculitis & Connective Tissue Eval", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "rheu-svc-inj", categoryKey: "rheu-cat-joint", name: "Intra-Articular Joint Aspiration / Injection", durationMinutes: 30, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "rheu-xenole", brandName: "Xenole / Naprosyn-Plus", genericName: "Naproxen + Esomeprazole", strength: "500/20 mg", form: "tablet", drugClass: "nsaid" },
          { key: "rheu-tory-90", brandName: "Tory", genericName: "Etoricoxib", strength: "90 mg", form: "tablet", drugClass: "nsaid" },
          { key: "rheu-methotrax", brandName: "Methotrax", genericName: "Methotrexate", strength: "10 mg", form: "tablet", drugClass: "dmard" },
          { key: "rheu-folison-5", brandName: "Folison", genericName: "Folic Acid", strength: "5 mg", form: "tablet", drugClass: "vitamin" },
          { key: "rheu-reconil-200", brandName: "Reconil", genericName: "Hydroxychloroquine", strength: "200 mg", form: "tablet", drugClass: "dmard" },
          { key: "rheu-salazine-500", brandName: "Salazine", genericName: "Sulfasalazine", strength: "500 mg", form: "tablet", drugClass: "sulfa" },
          { key: "rheu-tofacent-5", brandName: "Tofacent", genericName: "Tofacitinib", strength: "5 mg", form: "tablet", drugClass: "jak_inhibitor" },
          { key: "rheu-cortan-5", brandName: "Cortan", genericName: "Prednisolone", strength: "5 mg", form: "tablet", drugClass: "corticosteroid" },
          { key: "rheu-colchicine", brandName: "Colchimax", genericName: "Colchicine", strength: "0.5 mg", form: "tablet", drugClass: "antigout" },
          { key: "rheu-febuxo-40", brandName: "Febuxo", genericName: "Febuxostat", strength: "40 mg", form: "tablet", drugClass: "xanthine_oxidase" },
          { key: "rheu-drise-40k", brandName: "D-Rise", genericName: "Cholecalciferol (Vitamin D3)", strength: "40000 IU", form: "capsule", drugClass: "vitamin" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "rheu-adv-1", groupName: "বাত ও জয়েন্টের পরামর্শ", textBn: "মেথোট্রেক্সেট (Methotrexate) সপ্তাহে শুধুমাত্র নির্দিষ্ট ১ দিন খাবেন — প্রতিদিন খাবেন না।", sortOrder: 1 },
          { key: "rheu-adv-2", groupName: "বাত ও জয়েন্টের পরামর্শ", textBn: "জয়েন্টের নমনীয়তা বজায় রাখতে হালকা ব্যায়াম করবেন ও ওজন নিয়ন্ত্রণে রাখবেন।", sortOrder: 2 },
          { key: "rheu-adv-3", groupName: "বাত ও জয়েন্টের পরামর্শ", textBn: "ইউরিক অ্যাসিড বেশি থাকলে লাল মাংস, কলিজা ও সামুদ্রিক মাছ কম খাবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "rheu",
          ["Symmetrical small joint pain & morning stiffness > 1 hr", "Inflammatory low back pain improving with activity", "Acute painful swollen first MTP / ankle joint", "Knee pain on climbing stairs", "Photosensitive malar rash & joint pain"],
          ["Swollen & tender MCP/PIP/Wrist joints", "Knee crepitus (+), mild effusion", "Schober's test & sacroiliac tenderness assessed"],
          ["Rheumatoid Arthritis (RA)", "Osteoarthritis (OA) of Knee", "Gouty Arthritis / Hyperuricemia", "Ankylosing Spondylitis / Spondyloarthritis", "Systemic Lupus Erythematosus (SLE)", "Fibromyalgia"],
          ["CBC with ESR & CRP", "RA Factor & Anti-CCP", "ANA & Anti-dsDNA", "HLA-B27", "Serum Uric Acid", "ALT (SGPT) & Serum Creatinine", "X-Ray Hands / Knees / SI Joints"]
        ),
        procedureLogSuggestions: [
          "DAS28 Joint count & morning stiffness duration documented",
          "Weekly Methotrexate + separate-day Folic Acid schedule verified with patient",
          "DMARD safety labs (CBC, ALT, Creatinine) checked",
          "Intra-articular joint aspiration / corticosteroid injection performed",
        ],
      };
    }

    // 11. HEMATOLOGY & ONCOLOGY
    case "hematology_oncology": {
      const { categories, services } = buildServices(
        "hema",
        [{ key: "hema-cat-spec", name: "Hematology, Oncology & Supportive Care" }],
        [
          { key: "hema-svc-anemia", categoryKey: "hema-cat-spec", name: "Anemia, Thalassemia & Coagulation Evaluation", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "hema-svc-onco", categoryKey: "hema-cat-spec", name: "Oncology Staging & Treatment Planning", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "hema-svc-chemo", categoryKey: "hema-cat-spec", name: "Pre-Cycle Chemo Clearance & Supportive Care", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "hema-zeefol", brandName: "Zeefol-CI / Irofol", genericName: "Iron + Folic Acid", strength: "50 mg + 0.5 mg", form: "capsule", drugClass: "hematinic" },
          { key: "hema-folison", brandName: "Folison", genericName: "Folic Acid", strength: "5 mg", form: "tablet", drugClass: "vitamin" },
          { key: "hema-mecobal", brandName: "Mecobal", genericName: "Mecobalamin (Vitamin B12)", strength: "500 mcg", form: "tablet", drugClass: "vitamin" },
          { key: "hema-xamic-500", brandName: "Xamic", genericName: "Tranexamic Acid", strength: "500 mg", form: "tablet", drugClass: "antifibrinolytic" },
          { key: "hema-emistat-8", brandName: "Emistat", genericName: "Ondansetron", strength: "8 mg", form: "tablet", drugClass: "antiemetic" },
          { key: "hema-filgrastim", brandName: "Neukine / Filgrastim", genericName: "Filgrastim (G-CSF)", strength: "300 mcg", form: "injection", drugClass: "growth_factor" },
          { key: "hema-febuxo-40", brandName: "Febuxo", genericName: "Febuxostat", strength: "40 mg", form: "tablet", drugClass: "xanthine_oxidase" },
          { key: "hema-hydroxyurea", brandName: "Hydrea", genericName: "Hydroxyurea", strength: "500 mg", form: "capsule", drugClass: "antimetabolite" },
          { key: "hema-dexa-4", brandName: "Oradexon", genericName: "Dexamethasone", strength: "4 mg", form: "tablet", drugClass: "corticosteroid" },
          { key: "hema-tramadol", brandName: "Anadol", genericName: "Tramadol Hydrochloride", strength: "50 mg", form: "capsule", drugClass: "opioid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "hema-adv-1", groupName: "রক্তরোগ ও ক্যান্সার পরিচর্যা", textBn: "তাজা ও বাড়িতে রান্না করা পরিষ্কার খাবার খাবেন; বাইরের খোলা খাবার সম্পূর্ণ বর্জন করবেন।", sortOrder: 1 },
          { key: "hema-adv-2", groupName: "রক্তরোগ ও ক্যান্সার পরিচর্যা", textBn: "কেমোথেরাপি চলাকালীন জ্বর (১০০.৪°F বা বেশি) আসলে দেরি না করে দ্রুত যোগাযোগ করবেন।", sortOrder: 2 },
          { key: "hema-adv-3", groupName: "রক্তরোগ ও ক্যান্সার পরিচর্যা", textBn: "থ্যালাসেমিয়া রোগীদের ক্ষেত্রে চিকিৎসকের পরামর্শ ছাড়া আয়রন ওষুধ খাবেন না।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "hema",
          ["Progressive pallor, fatigue & exertional dyspnea", "Easy bruising / gum bleeding / menorrhagia", "Painless cervical/axillary lymphadenopathy", "Unexplained weight loss & prolonged fever", "Pre-chemotherapy cycle evaluation"],
          ["Pallor: Moderate/Severe, Jaundice: Mild/Nil, Lymphadenopathy: Assessed", "ECOG Performance Status: 0 / 1", "Liver & Spleen: Palpation recorded"],
          ["Iron Deficiency Anemia (IDA)", "Beta Thalassemia Trait / Intermedia", "Immune Thrombocytopenia (ITP)", "Megaloblastic Anemia", "Lymphoma / Solid Tumor — On Systemic Therapy"],
          ["CBC with Peripheral Blood Film (PBF) & Reticulocyte Count", "Serum Ferritin, Iron & TIBC", "Hb Electrophoresis (HPLC)", "Serum Vitamin B12 & Folate", "LDH, Uric Acid, LFT & S. Creatinine", "PT/INR & APTT", "Bone Marrow Study / Histopathology & IHC"]
        ),
        procedureLogSuggestions: [
          "ECOG Performance Status, Weight & BSA calculated",
          "Pre-cycle CBC (ANC & Platelets), LFT & Renal parameters cleared",
          "Neutropenic fever precaution & antiemetic schedule explained",
        ],
      };
    }

    // 12. ALLERGY & IMMUNOLOGY
    case "allergy_immunology": {
      const { categories, services } = buildServices(
        "alg",
        [{ key: "alg-cat-test", name: "Allergy Testing & Immunotherapy" }],
        [
          { key: "alg-svc-rhinitis", categoryKey: "alg-cat-test", name: "Allergic Rhinitis, Asthma & Urticaria Consult", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "alg-svc-spt", categoryKey: "alg-cat-test", name: "Skin Prick Allergy Testing Panel", durationMinutes: 40, priceBdt: 0, bookableOnline: false },
          { key: "alg-svc-immuno", categoryKey: "alg-cat-test", name: "Allergen Immunotherapy / Desensitization Visit", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "alg-bilan-20", brandName: "Bilan", genericName: "Bilastine", strength: "20 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "alg-rupa-10", brandName: "Rupa", genericName: "Rupatadine", strength: "10 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "alg-fexo-180", brandName: "Fexo", genericName: "Fexofenadine", strength: "180 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "alg-alcet-5", brandName: "Alcet / Curin", genericName: "Levocetirizine", strength: "5 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "alg-monas-10", brandName: "Monas", genericName: "Montelukast", strength: "10 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "alg-flomist", brandName: "Avamys / Flomist", genericName: "Fluticasone Furoate Nasal Spray", strength: "27.5 mcg", form: "spray", drugClass: "corticosteroid" },
          { key: "alg-nasonex", brandName: "Nasonex / Momeson", genericName: "Mometasone Nasal Spray", strength: "50 mcg", form: "spray", drugClass: "corticosteroid" },
          { key: "alg-olopatadine", brandName: "Olopat / Pataday", genericName: "Olopatadine Eye Drops", strength: "0.2%", form: "drops", drugClass: "antihistamine" },
          { key: "alg-cortan-10", brandName: "Cortan", genericName: "Prednisolone", strength: "10 mg", form: "tablet", drugClass: "corticosteroid" },
          { key: "alg-elomet", brandName: "Elomet", genericName: "Mometasone Furoate", strength: "0.1%", form: "cream", drugClass: "corticosteroid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "alg-adv-1", groupName: "এলার্জি প্রতিরোধ", textBn: "ঘরের কার্পেট, পুরোনো বইয়ের ধুলাবালি ও বিছানার ডাস্ট মাইট এড়াতে সপ্তাহে ১ বার গরম পানিতে চাদর ও বালিশের কভার ধুবেন।", sortOrder: 1 },
          { key: "alg-adv-2", groupName: "এলার্জি প্রতিরোধ", textBn: "যে নির্দিষ্ট খাবার বা ওষুধে এলার্জি প্রমাণিত হয়েছে, কেবল সেটিই পরিহার করবেন।", sortOrder: 2 },
          { key: "alg-adv-3", groupName: "এলার্জি প্রতিরোধ", textBn: "ঠোঁট-চোখ ফুলে যাওয়া বা শ্বাসকষ্ট (Anaphylaxis) শুরু হলে সাথে সাথে নিকটস্থ জরুরি বিভাগে যাবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "alg",
          ["Recurrent sneezing, watery rhinorrhea & nasal block", "Recurrent itchy wheals / hives (Urticaria)", "Itchy watery eyes (Allergic Conjunctivitis)", "Suspected food or drug allergy reaction", "Atopic dermatitis flare"],
          ["Pale boggy nasal turbinates", "Urticarial wheals / dermographism (+)", "Chest: Clear / mild expiratory wheeze"],
          ["Persistent Allergic Rhinitis", "Chronic Spontaneous Urticaria", "Allergic Rhinosinusitis", "Drug / Food Hypersensitivity", "Atopic Triad (Rhinitis, Eczema, Asthma)"],
          ["Serum Total IgE", "CBC with Absolute Eosinophil Count", "Allergen-Specific IgE / Skin Prick Test", "Spirometry", "TSH & Anti-TPO (for chronic urticaria)"]
        ),
        procedureLogSuggestions: [
          "Allergen environmental & dust-mite avoidance plan reviewed",
          "Intranasal corticosteroid spray technique demonstrated",
          "Documented drug/food allergy alert card updated",
        ],
      };
    }

    // 13. INFECTIOUS DISEASE
    case "infectious_disease": {
      const { categories, services } = buildServices(
        "id",
        [{ key: "id-cat-spec", name: "Complex Fever, Tropical & Resistant Infections" }],
        [
          { key: "id-svc-puo", categoryKey: "id-cat-spec", name: "Prolonged Fever (PUO) & Complex Infection Eval", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "id-svc-tb", categoryKey: "id-cat-spec", name: "Tuberculosis, Dengue & Enteric Fever Care", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "id-svc-steward", categoryKey: "id-cat-spec", name: "Culture-Guided Antimicrobial Review", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "id-moxaclav-625", brandName: "Moxaclav", genericName: "Amoxicillin + Clavulanic Acid", strength: "625 mg", form: "tablet", drugClass: "penicillin" },
          { key: "id-cefotil-500", brandName: "Cefotil", genericName: "Cefuroxime Axetil", strength: "500 mg", form: "tablet", drugClass: "cephalosporin" },
          { key: "id-cef3-200", brandName: "Cef-3", genericName: "Cefixime", strength: "200 mg", form: "capsule", drugClass: "cephalosporin" },
          { key: "id-oricef-1g", brandName: "Oricef", genericName: "Ceftriaxone", strength: "1 g", form: "injection", drugClass: "cephalosporin" },
          { key: "id-azithrocin-500", brandName: "Azithrocin", genericName: "Azithromycin", strength: "500 mg", form: "tablet", drugClass: "macrolide" },
          { key: "id-doxicap-100", brandName: "Doxicap", genericName: "Doxycycline", strength: "100 mg", form: "capsule", drugClass: "tetracycline" },
          { key: "id-trevox-500", brandName: "Trevox", genericName: "Levofloxacin", strength: "500 mg", form: "tablet", drugClass: "fluoroquinolone" },
          { key: "id-nintoin-100", brandName: "Nintoin SR", genericName: "Nitrofurantoin", strength: "100 mg", form: "capsule", drugClass: "nitrofuran" },
          { key: "id-arlin-600", brandName: "Arlin", genericName: "Linezolid", strength: "600 mg", form: "tablet", drugClass: "oxazolidinone" },
          { key: "id-flugal-150", brandName: "Flugal", genericName: "Fluconazole", strength: "150 mg", form: "capsule", drugClass: "antifungal" },
          { key: "id-valacyclovir", brandName: "Valovir", genericName: "Valacyclovir", strength: "500 mg", form: "tablet", drugClass: "antiviral" },
          { key: "id-almex-400", brandName: "Almex", genericName: "Albendazole", strength: "400 mg", form: "tablet", drugClass: "antihelmintic" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "id-adv-1", groupName: "সংক্রমণ ও জ্বরের পরামর্শ", textBn: "রক্ত বা প্রস্রাবের কালচার (C/S) স্যাম্পল দেওয়ার পর অ্যান্টিবায়োটিক শুরু করবেন এবং পুরো কোর্স শেষ করবেন।", sortOrder: 1 },
          { key: "id-adv-2", groupName: "ডেঙ্গু সতর্কতা", textBn: "ডেঙ্গু জ্বরে শুধুমাত্র প্যারাসিটামল খাবেন; কোনো অবস্থাতেই ব্যথার ওষুধ (NSAID/Aspirin) খাবেন না। প্রচুর তরল খাবার খাবেন।", sortOrder: 2 },
          { key: "id-adv-3", groupName: "সংক্রমণ ও জ্বরের পরামর্শ", textBn: "পেটব্যথা, বমি, মাড়ি থেকে রক্তপাত বা প্রস্রাব কমে গেলে দ্রুত হাসপাতালে ভর্তি হবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "id",
          ["High-grade fever with chills & rigors", "Prolonged fever > 14 days (PUO)", "Fever with retro-orbital pain & rash", "Recurrent complicated UTI", "Non-healing soft tissue infection", "Fever with weight loss & night sweats"],
          ["Temp: 102°F, BP: 110/70 mmHg, Pulse: 96/min", "Tourniquet test / Rash / Eschar check done", "Lymphadenopathy & Hepatosplenomegaly assessed"],
          ["Dengue Fever", "Enteric Fever (Typhoid)", "Pyrexia of Unknown Origin (PUO)", "Recurrent / Resistant Urinary Tract Infection", "Extrapulmonary / Pulmonary Tuberculosis", "Herpes Zoster"],
          ["CBC with Hematocrit & Platelet Count", "CRP & Procalcitonin", "Blood C/S (Aerobic) before antibiotic", "Urine R/M/E & C/S", "Dengue NS1 & IgM/IgG", "Chest X-Ray & USG Whole Abdomen", "ALT, AST & S. Creatinine", "GeneXpert MTB/RIF"]
        ),
        procedureLogSuggestions: [
          "Prior antibiotic exposure history & culture sensitivity reviewed",
          "Targeted antimicrobial de-escalation performed",
          "Dengue warning signs & hydration target explained",
        ],
      };
    }

    // 14. PEDIATRICS & CHILD HEALTH
    case "pediatrics": {
      const { categories, services } = buildServices(
        "peds",
        [{ key: "peds-cat-growth", name: "Child Growth, Nutrition & Immunization" }],
        [
          { key: "peds-svc-wellbaby", categoryKey: "peds-cat-growth", name: "Well-Baby Growth & Milestone Checkup", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "peds-svc-vaccine", categoryKey: "peds-cat-growth", name: "Vaccination & Immunization Counseling", durationMinutes: 15, priceBdt: 0, bookableOnline: true },
          { key: "peds-svc-neb", categoryKey: "peds-cat-growth", name: "Pediatric Nebulization & Wheeze Relief", durationMinutes: 20, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "peds-napa-syp", brandName: "Napa Syrup", genericName: "Paracetamol", strength: "120 mg/5 ml", form: "syrup", drugClass: "paracetamol" },
          { key: "peds-napa-drop", brandName: "Napa Paediatric Drops", genericName: "Paracetamol", strength: "80 mg/ml", form: "drops", drugClass: "paracetamol" },
          { key: "peds-azithro-susp", brandName: "Zimax Suspension", genericName: "Azithromycin", strength: "200 mg/5 ml", form: "suspension", drugClass: "macrolide" },
          { key: "peds-cef3-susp", brandName: "Cef-3 Paediatric Suspension", genericName: "Cefixime", strength: "100 mg/5 ml", form: "suspension", drugClass: "cephalosporin" },
          { key: "peds-moxacil-susp", brandName: "Moxacil Suspension", genericName: "Amoxicillin", strength: "125 mg/5 ml", form: "suspension", drugClass: "penicillin" },
          { key: "peds-monas-4", brandName: "Monas OFT", genericName: "Montelukast", strength: "4 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "peds-monas-5", brandName: "Monas", genericName: "Montelukast", strength: "5 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "peds-alatrol-syp", brandName: "Alatrol Syrup", genericName: "Cetirizine", strength: "5 mg/5 ml", form: "syrup", drugClass: "antihistamine" },
          { key: "peds-xinc-syp", brandName: "Xinc Syrup", genericName: "Elemental Zinc", strength: "10 mg/5 ml", form: "syrup", drugClass: "mineral" },
          { key: "peds-emistat-syp", brandName: "Emistat Syrup", genericName: "Ondansetron", strength: "4 mg/5 ml", form: "syrup", drugClass: "antiemetic" },
          { key: "peds-solo-drop", brandName: "Solo Nasal Drops", genericName: "Sodium Chloride (Normal Saline)", strength: "0.9%", form: "drops", drugClass: "saline" },
          { key: "peds-almex-susp", brandName: "Almex Suspension", genericName: "Albendazole", strength: "200 mg/5 ml", form: "suspension", drugClass: "antihelmintic" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "peds-adv-1", groupName: "শিশুর যত্ন ও খাবার", textBn: "৬ মাস বয়স পর্যন্ত শিশুকে শুধুমাত্র মায়ের বুকের দুধ খাওয়াবেন।", sortOrder: 1 },
          { key: "peds-adv-2", groupName: "শিশুর যত্ন ও খাবার", textBn: "পাতলা পায়খানা বা বমি হলে প্রতিবার পায়খানার পর বয়স অনুযায়ী ওরস্যালাইন ও মায়ের দুধ চালিয়ে যাবেন।", sortOrder: 2 },
          { key: "peds-adv-3", groupName: "বিপদ চিহ্ন", textBn: "শিশু নেতিয়ে পড়লে, বুকের পাঁজর দেবে শ্বাস নিলে, খিঁচুনি হলে বা কিছু খেতে না পারলে দ্রুত হাসপাতালে আনবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "peds",
          ["Fever, runny nose & cough", "Watery diarrhea & vomiting", "Fast breathing & chest indrawing", "Poor appetite & inadequate weight gain", "Skin rash", "Routine vaccination & growth check"],
          ["Weight: __ kg, Temp: __ °F, RR: __/min, SpO2: 98%", "No lethargy, drinks eagerly, skin pinch normal (No dehydration)", "Chest: Bilateral air entry equal / mild wheeze"],
          ["Acute Bronchiolitis / Viral Wheeze", "Acute Watery Diarrhea (No / Some Dehydration)", "Upper Respiratory Tract Infection", "Acute Otitis Media", "Childhood Asthma"],
          ["CBC with CRP", "Urine R/M/E & C/S", "Chest X-Ray P/A View", "Stool R/M/E", "Serum Bilirubin (Neonatal)"]
        ),
        procedureLogSuggestions: [
          "Exact body weight (kg) measured & weight-based mg/kg doses calculated",
          "EPI & optional immunization card checked",
          "IMCI danger signs explained to parents",
        ],
      };
    }

    // 15. ORTHOPEDICS & TRAUMA
    case "orthopedics": {
      const { categories, services } = buildServices(
        "ortho",
        [{ key: "ortho-cat-proc", name: "Orthopedic Procedures & Joint Care" }],
        [
          { key: "ortho-svc-spine", categoryKey: "ortho-cat-proc", name: "Back Pain, Sciatica & Spine Evaluation", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "ortho-svc-inj", categoryKey: "ortho-cat-proc", name: "Intra-Articular Knee / Shoulder Injection", durationMinutes: 25, priceBdt: 0, bookableOnline: false },
          { key: "ortho-svc-cast", categoryKey: "ortho-cat-proc", name: "Plaster / Splint Application or Removal", durationMinutes: 30, priceBdt: 0, bookableOnline: false },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "ortho-xenole", brandName: "Xenole / Naprosyn-Plus", genericName: "Naproxen + Esomeprazole", strength: "500/20 mg", form: "tablet", drugClass: "nsaid" },
          { key: "ortho-tory-90", brandName: "Tory", genericName: "Etoricoxib", strength: "90 mg", form: "tablet", drugClass: "nsaid" },
          { key: "ortho-flexi-100", brandName: "Flexi", genericName: "Aceclofenac", strength: "100 mg", form: "tablet", drugClass: "nsaid" },
          { key: "ortho-myolax", brandName: "Myolax / Tolperisone", genericName: "Tolperisone Hydrochloride", strength: "50 mg", form: "tablet", drugClass: "muscle_relaxant" },
          { key: "ortho-pregaba-75", brandName: "Pregaba", genericName: "Pregabalin", strength: "75 mg", form: "capsule", drugClass: "gabapentinoid" },
          { key: "ortho-drise-40k", brandName: "D-Rise", genericName: "Cholecalciferol (Vitamin D3)", strength: "40000 IU", form: "capsule", drugClass: "vitamin" },
          { key: "ortho-voligel", brandName: "Voligel", genericName: "Diclofenac Diethylamine Gel", strength: "1%", form: "gel", drugClass: "nsaid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "ortho-adv-1", groupName: "হাড় ও জয়েন্টের পরামর্শ", textBn: "সামনে ঝুঁকে ভারী জিনিস তুলবেন না; শক্ত ও সমতল বিছানায় ঘুমাবেন।", sortOrder: 1 },
          { key: "ortho-adv-2", groupName: "হাড় ও জয়েন্টের পরামর্শ", textBn: "হাঁটুর ব্যথা থাকলে নিচে বসা ও সিঁড়ি দিয়ে বারবার ওঠানামা কম করবেন; হাই কমোড ব্যবহার করবেন।", sortOrder: 2 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "ortho",
          ["Low back pain radiating to leg", "Bilateral knee pain on walking", "Shoulder pain & restricted abduction", "Neck pain & stiffness", "Ankle / wrist sprain following trauma", "Heel pain on first morning step"],
          ["Local tenderness (+), Range of motion evaluated", "SLR test: __ degrees, Distal neurovascular status intact", "Knee crepitus (+), stability tests assessed"],
          ["Lumbar Spondylosis / Prolapsed Intervertebral Disc (PLID)", "Osteoarthritis of Knee", "Frozen Shoulder (Adhesive Capsulitis)", "Cervical Spondylosis", "Plantar Fasciitis", "Fracture Follow-up"],
          ["Digital X-Ray (AP & Lateral View)", "MRI of Lumbosacral / Cervical Spine", "MRI of Knee / Shoulder", "Serum Vitamin D (25-OH), Calcium & Uric Acid", "BMD (DEXA Scan)"]
        ),
        procedureLogSuggestions: [
          "Distal neurovascular status (pulse, sensation, movement) intact",
          "Physiotherapy & quadriceps/back strengthening exercises demonstrated",
          "Splint / cast care instructions explained",
        ],
      };
    }

    // 16. ENT / OTOLARYNGOLOGY
    case "ent": {
      const { categories, services } = buildServices(
        "ent",
        [{ key: "ent-cat-proc", name: "ENT Endoscopy, Ear & Sinus Procedures" }],
        [
          { key: "ent-svc-wax", categoryKey: "ent-cat-proc", name: "Ear Wax Clearance / Aural Toilet", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "ent-svc-fol", categoryKey: "ent-cat-proc", name: "Fiberoptic Laryngoscopy / Nasal Endoscopy", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "ent-svc-vertigo", categoryKey: "ent-cat-proc", name: "Vertigo & Hearing Loss Evaluation", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "ent-moxaclav-625", brandName: "Moxaclav", genericName: "Amoxicillin + Clavulanic Acid", strength: "625 mg", form: "tablet", drugClass: "penicillin" },
          { key: "ent-cefotil-500", brandName: "Cefotil", genericName: "Cefuroxime Axetil", strength: "500 mg", form: "tablet", drugClass: "cephalosporin" },
          { key: "ent-bilan-20", brandName: "Bilan", genericName: "Bilastine", strength: "20 mg", form: "tablet", drugClass: "antihistamine" },
          { key: "ent-monas-10", brandName: "Monas", genericName: "Montelukast", strength: "10 mg", form: "tablet", drugClass: "leukotriene" },
          { key: "ent-flomist", brandName: "Avamys / Flomist", genericName: "Fluticasone Furoate Nasal Spray", strength: "27.5 mcg", form: "spray", drugClass: "corticosteroid" },
          { key: "ent-antazol", brandName: "Antazol / Afrin", genericName: "Xylometazoline Nasal Drops", strength: "0.1%", form: "drops", drugClass: "decongestant" },
          { key: "ent-cipro-ear", brandName: "Ciprocin Ear Drops", genericName: "Ciprofloxacin Otic Drops", strength: "0.3%", form: "drops", drugClass: "fluoroquinolone" },
          { key: "ent-waxsol", brandName: "Waxsol / Soluwax", genericName: "Paradichlorobenzene / Docusate Ear Drops", strength: "Ear Drops", form: "drops", drugClass: "cerumenolytic" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "ent-adv-1", groupName: "কান, নাক ও গলার যত্ন", textBn: "কানে পানি ঢুকতে দেবেন না; গোসলের সময় কানে তেল/ভ্যাসলিন মাখানো তুলা ব্যবহার করবেন এবং কটন বাড ব্যবহার করবেন না।", sortOrder: 1 },
          { key: "ent-adv-2", groupName: "কান, নাক ও গলার যত্ন", textBn: "ফ্রিজের ঠান্ডা পানি ও আইসক্রিম এড়িয়ে চলবেন; কুসুম গরম লবণ পানি দিয়ে দিনে ৩ বার গড়গড়া করবেন।", sortOrder: 2 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "ent",
          ["Earache & ear discharge", "Blocked nose, sneezing & facial heaviness", "Sore throat & difficulty swallowing", "Hearing impairment & tinnitus", "Hoarseness of voice", "Positional vertigo"],
          ["Otoscopy: Tympanic membrane intact / central perforation", "Anterior Rhinoscopy: DNS / hypertrophied inferior turbinates", "Oropharynx: Bilateral tonsillar enlargement"],
          ["Chronic Suppurative Otitis Media (CSOM)", "Acute Otitis Externa", "Allergic Rhinosinusitis", "Acute Tonsillopharyngitis", "Deviated Nasal Septum (DNS)", "Impacted Cerumen (Ear Wax)"],
          ["Pure Tone Audiometry (PTA) & Impedance", "X-Ray PNS (OM View) / Nasopharynx", "CT Scan of Paranasal Sinuses (PNS)", "Fiberoptic Laryngoscopy (FOL)"]
        ),
        procedureLogSuggestions: [
          "Otoscopy & anterior rhinoscopy findings documented",
          "Aural toilet / ear wax suction clearance completed",
          "Dry ear precautions & nasal spray angle explained",
        ],
      };
    }

    // 17. OPHTHALMOLOGY (EYE CARE)
    case "ophthalmology": {
      const { categories, services } = buildServices(
        "eye",
        [{ key: "eye-cat-exam", name: "Ophthalmic Evaluation & Eye Care" }],
        [
          { key: "eye-svc-refrac", categoryKey: "eye-cat-exam", name: "Comprehensive Eye Exam & Refraction", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "eye-svc-cataract", categoryKey: "eye-cat-exam", name: "Cataract & Glaucoma IOP Screening", durationMinutes: 25, priceBdt: 0, bookableOnline: true },
          { key: "eye-svc-retina", categoryKey: "eye-cat-exam", name: "Diabetic Retinopathy Dilated Fundoscopy", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "eye-moxiflox", brandName: "Optimox / Vigamox", genericName: "Moxifloxacin Eye Drops", strength: "0.5%", form: "drops", drugClass: "fluoroquinolone" },
          { key: "eye-olopat", brandName: "Olopat / Pataday", genericName: "Olopatadine Eye Drops", strength: "0.2%", form: "drops", drugClass: "antihistamine" },
          { key: "eye-tears", brandName: "Systane / Refresh Tears", genericName: "Carboxymethylcellulose / Polyethylene Glycol", strength: "0.5%", form: "drops", drugClass: "lubricant" },
          { key: "eye-pred", brandName: "Pred Forte / Cortisol", genericName: "Prednisolone Acetate Eye Drops", strength: "1%", form: "drops", drugClass: "corticosteroid" },
          { key: "eye-timolol", brandName: "Timolol / Combigan", genericName: "Timolol + Brimonidine Eye Drops", strength: "0.5%", form: "drops", drugClass: "antiglaucoma" },
          { key: "eye-nepafenac", brandName: "Nevanac", genericName: "Nepafenac Eye Drops", strength: "0.1%", form: "drops", drugClass: "nsaid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "eye-adv-1", groupName: "চোখের যত্ন", textBn: "হাত সাবান দিয়ে ধুয়ে চোখে ড্রপ দেবেন; ড্রপের বোতলের মুখ যেন চোখে স্পর্শ না করে।", sortOrder: 1 },
          { key: "eye-adv-2", groupName: "চোখের যত্ন", textBn: "দুইটি আলাদা চোখের ড্রপের মাঝখানে অন্তত ৫ মিনিট বিরতি দেবেন।", sortOrder: 2 },
          { key: "eye-adv-3", groupName: "চোখের যত্ন", textBn: "চোখ হাত দিয়ে কচলাবেন না; বাইরে রোদে ও ধুলাবালিতে সানগ্লাস ব্যবহার করবেন।", sortOrder: 3 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "eye",
          ["Dimness of vision (gradual / sudden)", "Redness, watering & gritty sensation in eyes", "Eye itching & discharge", "Eye strain & headache during screen use"],
          ["VA — OD: 6/__ , OS: 6/__", "Slit-lamp: Conjunctiva congested / Cornea clear, AC normal", "IOP: OD __ mmHg, OS __ mmHg", "Fundus: Media clear / Lens opacity"],
          ["Refractive Error / Presbyopia", "Dry Eye Disease", "Allergic / Bacterial Conjunctivitis", "Senile Cataract", "Primary Open-Angle Glaucoma", "Diabetic Retinopathy"],
          ["IOP Measurement (Applanation Tonometry)", "Dilated Fundoscopy", "OCT Macula / RNFL", "B-Scan Ultrasonography", "RBS & BP (Pre-Cataract Profile)"]
        ),
        procedureLogSuggestions: [
          "Visual Acuity (unaided & pinhole), Slit-Lamp & IOP documented",
          "Dilated fundus evaluation completed",
          "Eye drop instillation hygiene & 5-minute spacing explained",
        ],
      };
    }

    // 18. PSYCHIATRY & MENTAL HEALTH
    case "psychiatry": {
      const { categories, services } = buildServices(
        "psy",
        [{ key: "psy-cat-care", name: "Psychiatric Consultation & Counseling" }],
        [
          { key: "psy-svc-init", categoryKey: "psy-cat-care", name: "In-Depth Psychiatric Evaluation", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
          { key: "psy-svc-counsel", categoryKey: "psy-cat-care", name: "Psychotherapy & CBT Follow-up Session", durationMinutes: 30, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "psy-escita-10", brandName: "Lexapro / Esita", genericName: "Escitalopram", strength: "10 mg", form: "tablet", drugClass: "ssri" },
          { key: "psy-sertra-50", brandName: "Sertra / Zoloft", genericName: "Sertraline", strength: "50 mg", form: "tablet", drugClass: "ssri" },
          { key: "psy-fluox-20", brandName: "Prodep", genericName: "Fluoxetine", strength: "20 mg", form: "capsule", drugClass: "ssri" },
          { key: "psy-mirtaz-15", brandName: "Mirta", genericName: "Mirtazapine", strength: "15 mg", form: "tablet", drugClass: "antidepressant" },
          { key: "psy-clonaz-05", brandName: "Rivotril / Pase", genericName: "Clonazepam", strength: "0.5 mg", form: "tablet", drugClass: "benzodiazepine" },
          { key: "psy-propran-20", brandName: "Inderal", genericName: "Propranolol", strength: "20 mg", form: "tablet", drugClass: "beta_blocker" },
          { key: "psy-olanz-5", brandName: "Olanza", genericName: "Olanzapine", strength: "5 mg", form: "tablet", drugClass: "antipsychotic" },
          { key: "psy-risper-2", brandName: "Risperdal / Rispa", genericName: "Risperidone", strength: "2 mg", form: "tablet", drugClass: "antipsychotic" },
          { key: "psy-melatonin", brandName: "Filfresh / Melatonin", genericName: "Melatonin", strength: "3 mg", form: "tablet", drugClass: "sleep_aid" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "psy-adv-1", groupName: "মানসিক স্বাস্থ্য ও ঘুমের নিয়ম", textBn: "চিকিৎসকের পরামর্শ ছাড়া হঠাৎ ওষুধ বন্ধ করবেন না বা ঘুমের ওষুধের মাত্রা বাড়াবেন না।", sortOrder: 1 },
          { key: "psy-adv-2", groupName: "মানসিক স্বাস্থ্য ও ঘুমের নিয়ম", textBn: "প্রতিদিন নির্দিষ্ট সময়ে ঘুমাতে যাবেন; ঘুমানোর ১ ঘণ্টা আগে মোবাইল স্ক্রিন ও চা-কফি এড়িয়ে চলবেন।", sortOrder: 2 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "psy",
          ["Low mood, loss of interest & fatigue", "Excessive worry, palpitations & panic attacks", "Insomnia / fragmented sleep", "Repetitive intrusive thoughts & checking behavior", "Irritability & mood swings"],
          ["MSE: Cooperative, mood anxious/depressed, affect reactive", "Thought & perception assessed, Insight: Present"],
          ["Major Depressive Disorder (MDD)", "Generalized Anxiety Disorder (GAD)", "Panic Disorder", "Obsessive-Compulsive Disorder (OCD)", "Primary Insomnia", "Bipolar Affective Disorder"],
          ["TSH, Vitamin B12 & Vitamin D", "CBC, LFT & Serum Electrolytes", "12-Lead ECG"]
        ),
        procedureLogSuggestions: [
          "Mental Status Examination (MSE) & safety assessment documented",
          "Sleep hygiene & breathing relaxation exercise taught",
          "SSRI onset latency (2–3 weeks) & adherence counseled",
        ],
      };
    }

    // 19. UROLOGY
    case "urology": {
      const { categories, services } = buildServices(
        "uro",
        [{ key: "uro-cat-spec", name: "Kidney Stone, Prostate & Urinary Care" }],
        [
          { key: "uro-svc-bph", categoryKey: "uro-cat-spec", name: "Prostate (BPH) & Uroflowmetry Review", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
          { key: "uro-svc-stone", categoryKey: "uro-cat-spec", name: "Renal / Ureteric Stone Consultation", durationMinutes: 20, priceBdt: 0, bookableOnline: true },
        ]
      );
      return {
        specialty,
        categories,
        services,
        medicines: mergeMedicines([
          { key: "uro-uroflo", brandName: "Uromax / Prostacin", genericName: "Tamsulosin Hydrochloride", strength: "0.4 mg", form: "capsule", drugClass: "alpha_blocker" },
          { key: "uro-dutast", brandName: "Uromax-D", genericName: "Tamsulosin + Dutasteride", strength: "0.4/0.5 mg", form: "capsule", drugClass: "alpha_blocker" },
          { key: "uro-solifen", brandName: "Solifen / Vesicare", genericName: "Solifenacin", strength: "5 mg", form: "tablet", drugClass: "antimuscarinic" },
          { key: "uro-mirabegron", brandName: "Mirago", genericName: "Mirabegron", strength: "25 mg", form: "tablet", drugClass: "beta3_agonist" },
          { key: "uro-nintoin", brandName: "Nintoin SR", genericName: "Nitrofurantoin", strength: "100 mg", form: "capsule", drugClass: "nitrofuran" },
          { key: "uro-cefotil", brandName: "Cefotil", genericName: "Cefuroxime Axetil", strength: "500 mg", form: "tablet", drugClass: "cephalosporin" },
          { key: "uro-potcit", brandName: "Citralka / K-Cit", genericName: "Potassium Citrate Oral Solution", strength: "1100 mg/5 ml", form: "syrup", drugClass: "alkalinizer" },
        ]),
        dosagePatterns: MEDICAL_DOSAGE_PATTERNS,
        mealTimings: MASTER_MEAL_TIMINGS,
        durations: MASTER_DURATIONS,
        adviceTemplates: [
          { key: "uro-adv-1", groupName: "কিডনি পাথর ও ইউরোলজি পরামর্শ", textBn: "কিডনির পাথর প্রতিরোধে প্রতিদিন ২.৫–৩ লিটার পানি পান করবেন এবং প্রস্রাব আটকে রাখবেন না।", sortOrder: 1 },
          { key: "uro-adv-2", groupName: "প্রোস্টেট পরামর্শ", textBn: "প্রোস্টেটের সমস্যায় সন্ধ্যার পর চা-কফি ও অতিরিক্ত পানি পান কমিয়ে দেবেন।", sortOrder: 2 },
          ...COMMON_GENERAL_ADVICE,
        ],
        quickTexts: buildQuickTexts(
          "uro",
          ["Poor urinary stream, hesitancy & nocturia", "Colicky loin-to-groin pain & hematuria", "Burning micturition & increased frequency", "Urinary urgency & urge incontinence"],
          ["Abdomen: Soft, renal angle tenderness (+/-), Suprapubic: Non-distended", "IPSS symptom severity assessed"],
          ["Benign Prostatic Hyperplasia (BPH)", "Nephrolithiasis / Ureteric Calculus", "Lower Urinary Tract Infection (UTI)", "Overactive Bladder (OAB)"],
          ["USG of KUB with Prostate, MCC & PVR", "Urine R/M/E & Culture Sensitivity", "Serum Creatinine", "Serum PSA (Total)", "Uroflowmetry", "Non-Contrast CT KUB"]
        ),
        procedureLogSuggestions: [
          "PVR volume & uroflowmetry parameters documented",
          "Medical expulsive therapy (MET) & hydration explained",
        ],
      };
    }

    // 20. MULTI-SPECIALTY POLYCLINIC (Default comprehensive medical bundle)
    case "multi_specialty":
    default: {
      const gp = getSpecialtyPresetBundle("general_practice");
      return {
        ...gp,
        specialty: "multi_specialty",
      };
    }
  }
}
