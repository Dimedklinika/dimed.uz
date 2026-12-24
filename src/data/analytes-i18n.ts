import { analysisTitle } from './analyses-i18n.ts';
import type { Lang } from './i18n.ts';

/**
 * Natija blankidagi ma'lumotlarning ru/en tarjimasi: ko'rsatkich nomlari,
 * matnli qiymatlar ("manfiy"), birliklar, biomaterial va tahlil nomi.
 *
 * Server (`netlify/functions/lib/analysis-dict.ts`) hamma nomni o'zbekcha
 * rasmiy atamaga keltirib yuboradi — bu yerda o'sha o'zbekcha nom tanlangan
 * tilga o'giriladi. Tarjima brauzerda: til almashsa natija qayta so'ralmaydi.
 *
 * Qoida: faqat aniq moslik. Lug'atda yo'q nom yoki qiymat 1C yozganidek
 * qoladi — tibbiy hujjatda taxminiy tarjima bo'sh joydan ham yomon.
 */
type Entry = { uz: readonly string[]; ru: string; en: string };

/* Kirill harfi lotinnikiga o'xshab yozilgan nomlar ("СRP", "МНО") ham topilsin. */
const LOOKALIKE: Record<string, string> = {
  а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x',
};

/** Taqqoslash uchun: kichik harf, apostrof, bo'shliq va tinish belgilarisiz. */
const norm = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[ʻʼ’‘`´′']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .replace(/[авекмнорстух]/g, (c) => LOOKALIKE[c] ?? c);

/** [o'zbekcha nom(lar), ruscha, inglizcha] */
type Row = readonly [uz: string | readonly string[], ru: string, en: string];

/** Lug'at: o'zbekcha nomlar, shuningdek ruscha va inglizcha nomning o'zi ham kalit. */
function dictionary(rows: readonly Row[]): Map<string, Entry> {
  const map = new Map<string, Entry>();
  const entries = rows.map(([uz, ru, en]): Entry => ({ uz: typeof uz === 'string' ? [uz] : uz, ru, en }));
  for (const e of entries) for (const name of e.uz) map.set(norm(name), e);
  // Ikkinchi navbatda: o'zbekcha kalitni hech qachon bosib ketmaydi.
  for (const e of entries) for (const name of [e.ru, e.en]) if (!map.has(norm(name))) map.set(norm(name), e);
  return map;
}

const ANALYTES = dictionary([
  // --- umumiy qon tahlili ---
  ['Gemoglobin', 'Гемоглобин', 'Haemoglobin'],
  ['Eritrotsitlar', 'Эритроциты', 'Red blood cells'],
  ['Eritrotsitlar oʻrtacha hajmi', 'Средний объём эритроцитов (MCV)', 'Mean cell volume (MCV)'],
  ['1 dona Eritrotsitdagi gemoglobin miqdori', 'Среднее содержание гемоглобина в эритроците (MCH)', 'Mean cell haemoglobin (MCH)'],
  ['Eritrotsitdagi gemoglobin konsentratsiyasi', 'Средняя концентрация гемоглобина в эритроците (MCHC)', 'Mean cell haemoglobin concentration (MCHC)'],
  ['Eritrotsitlar anizotsitozi', 'Анизоцитоз эритроцитов (RDW)', 'Red cell distribution width (RDW)'],
  [
    ['Eritrotsitlar hajmining stantart chetlanishi', 'Eritrotsitlar hajmining standart chetlanishi'],
    'Стандартное отклонение объёма эритроцитов (RDW-SD)',
    'Red cell volume standard deviation (RDW-SD)',
  ],
  ['Gematokrit', 'Гематокрит', 'Haematocrit'],
  ['Trombotsitlar', 'Тромбоциты', 'Platelets'],
  ['Trombotsitlar oʻrtacha hajmi', 'Средний объём тромбоцитов (MPV)', 'Mean platelet volume (MPV)'],
  ['Trombotsitlar anizotsitozi', 'Анизоцитоз тромбоцитов (PDW)', 'Platelet distribution width (PDW)'],
  ['Trombokrit', 'Тромбокрит (PCT)', 'Plateletcrit (PCT)'],
  ['Leykotsitlar', 'Лейкоциты', 'White blood cells'],
  ['Segment yadroli neytrofil', 'Сегментоядерные нейтрофилы', 'Segmented neutrophils'],
  ['Tayoqcha yadroli neytrofil', 'Палочкоядерные нейтрофилы', 'Band neutrophils'],
  [['Neytrofillar', 'Neytrofil'], 'Нейтрофилы', 'Neutrophils'],
  ['Eozinofillar', 'Эозинофилы', 'Eosinophils'],
  ['Bazofillar', 'Базофилы', 'Basophils'],
  ['Monotsitlar', 'Моноциты', 'Monocytes'],
  ['Limfotsitlar', 'Лимфоциты', 'Lymphocytes'],
  [
    ['Eritrotsitlar choʻkish tezligi', 'EChT'],
    'Скорость оседания эритроцитов (СОЭ)',
    'Erythrocyte sedimentation rate (ESR)',
  ],
  ['Rangli koʻrsatkich', 'Цветовой показатель', 'Colour index'],
  ['Plazmatik hujayralar', 'Плазматические клетки', 'Plasma cells'],
  ['Anizotsitoz', 'Анизоцитоз', 'Anisocytosis'],
  ['Poykilotsitoz', 'Пойкилоцитоз', 'Poikilocytosis'],
  ['Miyelotsitlar', 'Миелоциты', 'Myelocytes'],
  ['Metamiyelotsitlar', 'Метамиелоциты', 'Metamyelocytes'],
  [['Qon ivish vaqti', 'Qon ivish vaqti (VSK)'], 'Время свёртывания крови (ВСК)', 'Blood clotting time'],

  // --- biokimyo ---
  [['Glyukoza', 'Qondagi qand'], 'Глюкоза', 'Glucose'],
  ['Mochevina', 'Мочевина', 'Urea'],
  ['Kreatinin', 'Креатинин', 'Creatinine'],
  ['Umumiy oqsil', 'Общий белок', 'Total protein'],
  ['Albumin', 'Альбумин', 'Albumin'],
  ['Mikro albumin', 'Микроальбумин', 'Microalbumin'],
  // "Bilirubun" — 1C dagi imlo xatosi.
  [['Bilirubin', 'Bilirubun'], 'Билирубин', 'Bilirubin'],
  [['Umumiy bilirubin', 'Bilirubin umumiy'], 'Общий билирубин', 'Total bilirubin'],
  ['Bogʻlangan bilirubin', 'Прямой (связанный) билирубин', 'Direct (conjugated) bilirubin'],
  ['Bogʻlanmagan bilirubin', 'Непрямой (несвязанный) билирубин', 'Indirect (unconjugated) bilirubin'],
  [['Xolesterin', 'Umumiy xolesterin'], 'Холестерин', 'Cholesterol'],
  [['Triglitserid', 'Triglitseridlar'], 'Триглицериды', 'Triglycerides'],
  [
    ['ALT', 'ALT (alaninaminotransferaza)', 'ALT (alaninaminotrasferaza)'],
    'АЛТ (аланинаминотрансфераза)',
    'ALT (alanine aminotransferase)',
  ],
  [
    ['AST', 'AST (aspartataminotransferaza)', 'AST (aspartatamnotrasferaza)'],
    'АСТ (аспартатаминотрансфераза)',
    'AST (aspartate aminotransferase)',
  ],
  ['Ishqoriy fosfataza', 'Щелочная фосфатаза', 'Alkaline phosphatase'],
  ['Amilaza', 'Амилаза', 'Amylase'],
  ['Kalsiy', 'Кальций', 'Calcium'],
  ['Kaliy', 'Калий', 'Potassium'],
  ['Natriy', 'Натрий', 'Sodium'],
  ['Magniy', 'Магний', 'Magnesium'],
  ['Temir', 'Железо', 'Iron'],
  ['Ferritin', 'Ферритин', 'Ferritin'],
  ['Siydik kislotasi', 'Мочевая кислота', 'Uric acid'],

  // --- revmoproba ---
  [
    ['C-reaktiv oqsil', 'C-reaktiv oqsili', 'CRP', 'CRP C-reaktiv oqsil'],
    'С-реактивный белок (СРБ)',
    'C-reactive protein (CRP)',
  ],
  ['Revmatoid faktor', 'Ревматоидный фактор', 'Rheumatoid factor'],
  ['Antistreptolizin-O', 'Антистрептолизин-О (АСЛО)', 'Antistreptolysin O (ASO)'],

  // --- koagulogramma ---
  ['Fibrinogen', 'Фибриноген', 'Fibrinogen'],
  [
    ['Protrombin indeksi', 'Protrombin indeksi (ПТИ)', 'Protrombin indeksi (PTI)'],
    'Протромбиновый индекс (ПТИ)',
    'Prothrombin index (PTI)',
  ],
  ['Protrombin indeksi (Kvik boʻyicha vaqti)', 'Протромбиновый индекс (по Квику)', 'Prothrombin index (Quick)'],
  ['Protrombin vaqti', 'Протромбиновое время', 'Prothrombin time'],
  [
    ['Qisman tromboplastin faollanish vaqti', 'Qisman tromboplastin faollanish vaqti (АЧТВ)'],
    'АЧТВ (активированное частичное тромбопластиновое время)',
    'Activated partial thromboplastin time (aPTT)',
  ],
  ['Qisman tromboplastin faollanish vaqti (Nisbat)', 'АЧТВ (отношение)', 'aPTT (ratio)'],
  ['MHO', 'МНО', 'INR'],
  ['Trombin vaqti', 'Тромбиновое время', 'Thrombin time'],
  ['Trombin vaqti (nisbat)', 'Тромбиновое время (отношение)', 'Thrombin time (ratio)'],

  // --- siydik ---
  ['Hajmi', 'Объём', 'Volume'],
  ['Rangi', 'Цвет', 'Colour'],
  ['Tiniqligi', 'Прозрачность', 'Clarity'],
  ['Nisbiy zichligi', 'Относительная плотность', 'Specific gravity'],
  ['Siydik kislotalilik darajasi', 'Кислотность мочи (pH)', 'Urine acidity (pH)'],
  ['Oqsil', 'Белок', 'Protein'],
  ['Qon', 'Кровь', 'Blood'],
  ['Nitritlar', 'Нитриты', 'Nitrites'],
  ['Urobilinogen', 'Уробилиноген', 'Urobilinogen'],
  ['Atseton', 'Ацетон (кетоновые тела)', 'Acetone (ketones)'],
  ['Askorbin kislotasi', 'Аскорбиновая кислота', 'Ascorbic acid'],
  ['Askorbin/Kreatinin', 'Аскорбин/креатинин', 'Ascorbic acid/creatinine'],
  ['Epiteliy', 'Эпителий', 'Epithelium'],
  ['Epiteliy yassi', 'Эпителий плоский', 'Squamous epithelium'],
  ['Epiteliy oʻtuvchi', 'Эпителий переходный', 'Transitional epithelium'],
  ['Epiteliy buyrak', 'Эпителий почечный', 'Renal epithelium'],
  ['Eritrotsitlar oʻzgarmagan', 'Эритроциты неизменённые', 'Red blood cells, unaltered'],
  ['Eritrotsitlar oʻzgargan', 'Эритроциты изменённые', 'Red blood cells, altered'],
  ['Silindrlar', 'Цилиндры', 'Casts'],
  ['Shilliq', 'Слизь', 'Mucus'],
  [['Shilliq mikroskopda', 'Shilliq Siydikda mikroskopda'], 'Слизь (микроскопия)', 'Mucus (microscopy)'],
  ['Bakteriyalar', 'Бактерии', 'Bacteria'],
  ['Bakteriyalar Siydikda mikroskopda', 'Бактерии (микроскопия)', 'Bacteria (microscopy)'],
  ['Tuzlar', 'Соли', 'Salts'],
  [['Zamburugʻlar', 'Zamburugʻlar siydikda'], 'Грибы', 'Fungi'],
  ['Eyakulyat elementlari', 'Элементы эякулята', 'Ejaculate elements'],

  // --- najas ---
  ['Shakli', 'Форма', 'Form'],
  ['Hazm boʻlmagan ovqat qoldigʻi', 'Остатки непереваренной пищи', 'Undigested food residue'],
  ['Biriktiruvchi toʻqima', 'Соединительная ткань', 'Connective tissue'],
  ['Biriktruvchi toʻqima', 'Соединительная ткань', 'Connective tissue'],
  ['Neytral yogʻ', 'Нейтральный жир', 'Neutral fat'],
  ['Yogʻ kislotalari', 'Жирные кислоты', 'Fatty acids'],
  ['Sovun', 'Мыла', 'Soaps'],
  ['Hazm boʻlmagan oʻsimlik tolasi', 'Непереваренная растительная клетчатка', 'Undigested plant fibre'],
  ['Kraxmal', 'Крахмал', 'Starch'],
  ['Yodofil flora', 'Йодофильная флора', 'Iodophilic flora'],
  ['Kristallar', 'Кристаллы', 'Crystals'],
  ['Sodda hayvonlar', 'Простейшие', 'Protozoa'],
  ['Gijja tuxumlari', 'Яйца гельминтов', 'Helminth eggs'],

  // --- gormonlar ---
  ['TTG', 'ТТГ (тиреотропный гормон)', 'TSH (thyroid-stimulating hormone)'],
  ['Erkin T4', 'Свободный Т4', 'Free T4'],
  ['Erkin T3', 'Свободный Т3', 'Free T3'],
  ['Umumiy tiroksin (T4)', 'Тироксин общий (Т4)', 'Total thyroxine (T4)'],
  ['Umumiy triyodtironin (T3)', 'Трийодтиронин общий (Т3)', 'Total triiodothyronine (T3)'],

  // --- infeksiyalar ---
  ['Gepatit B ekspress test HBs Ag', 'Экспресс-тест на гепатит B (HBsAg)', 'Hepatitis B rapid test (HBsAg)'],
  ['Gepatit C ekspress test HCV Ab', 'Экспресс-тест на гепатит C (anti-HCV)', 'Hepatitis C rapid test (anti-HCV)'],
  [['Sifilis', 'Sifilis (RW)', 'RW'], 'Сифилис (RW)', 'Syphilis (RW)'],
  ['Toksoplazmoz', 'Токсоплазмоз', 'Toxoplasmosis'],
  ['Sitomegalovirus', 'Цитомегаловирус', 'Cytomegalovirus'],
  ['Xlamidiya', 'Хламидия', 'Chlamydia'],
  ['Krasnuxa', 'Краснуха', 'Rubella'],
  /*
    "Qizamiq" ataylab yo'q: so'zma-so'z bu — корь (measles), TORCH
    panelida esa odatda краснуха (rubella) tekshiriladi. Laboratoriya
    aniqlashtirmaguncha nom o'zbekcha qoladi.
  */
]);

/** Nomdagi qavs ichidagi izohlar: "Leykotsitlar (siydikda)". */
const NOTES = dictionary([
  ['siydikda', 'в моче', 'in urine'],
  ['qonda', 'в крови', 'in blood'],
  ['najasda', 'в кале', 'in stool'],
  ['och qoringa', 'натощак', 'fasting'],
  ['nisbat', 'отношение', 'ratio'],
]);

const VALUES = dictionary([
  [['manfiy', 'salbiy', 'отрицательно', 'отриц', 'negative'], 'отрицательный', 'negative'],
  [['musbat', 'ijobiy', 'положительно', 'полож', 'positive'], 'положительный', 'positive'],
  [['topilmadi', 'aniqlanmadi', 'не обнаружены', 'не обнаружена'], 'не обнаружено', 'not detected'],
  [['topildi', 'aniqlandi', 'обнаружены', 'обнаружена'], 'обнаружено', 'detected'],
  ['yoʻq', 'нет', 'absent'],
  [['bor', 'mavjud'], 'есть', 'present'],
  [['normal', 'meʼyorda', 'meʼyor', 'norma'], 'норма', 'normal'],
  ['koʻp miqdorda', 'в большом количестве', 'large amount'],
  ['oz miqdorda', 'в небольшом количестве', 'small amount'],
  // Rang. "toʻq sariq" yo'q: "тёмно-жёлтый" ham, "оранжевый" ham bo'lishi mumkin.
  ['sariq', 'жёлтый', 'yellow'],
  ['och sariq', 'светло-жёлтый', 'light yellow'],
  [['somon rang', 'somonrang', 'somon sariq'], 'соломенно-жёлтый', 'straw yellow'],
  ['qizil', 'красный', 'red'],
  ['jigarrang', 'коричневый', 'brown'],
  ['rangsiz', 'бесцветный', 'colourless'],
  // Tiniqlik
  ['tiniq', 'прозрачная', 'clear'],
  ['loyqa', 'мутная', 'cloudy'],
  ['biroz loyqa', 'слегка мутная', 'slightly cloudy'],
  // Najas shakli
  ['shakllangan', 'оформленный', 'formed'],
  ['suyuq', 'жидкий', 'liquid'],
  ['yumshoq', 'мягкий', 'soft'],
  // Muhit
  ['kislotali', 'кислая', 'acidic'],
  ['neytral', 'нейтральная', 'neutral'],
  ['ishqoriy', 'щелочная', 'alkaline'],
]);

/** Sondan keyingi so'zlar: "0-2 koʻrish maydonida". */
const VALUE_TAILS = dictionary([
  [['koʻrish maydonida', 'в п/зр', 'в п/з'], 'в поле зрения', 'per field of view'],
]);

const BIOMATERIALS = dictionary([
  ['Qon', 'Кровь', 'Blood'],
  [['Venoz qon', 'Vena qoni'], 'Венозная кровь', 'Venous blood'],
  [['Kapillyar qon', 'Barmoq qoni'], 'Капиллярная кровь', 'Capillary blood'],
  [['Zardob', 'Qon zardobi'], 'Сыворотка крови', 'Blood serum'],
  [['Plazma', 'Qon plazmasi'], 'Плазма крови', 'Blood plasma'],
  ['Siydik', 'Моча', 'Urine'],
  ['Najas', 'Кал', 'Stool'],
  ['Surtma', 'Мазок', 'Smear'],
  ['Ajralma', 'Отделяемое', 'Discharge'],
  [['Sperma', 'Eyakulyat'], 'Эякулят', 'Semen'],
]);

/*
  1C yuboradigan tahlil nomlari — klinika katalogidagi (`analyses.json`)
  nomning o'zi. Tarjimasi kod bo'yicha `analyses-i18n.ts` da turadi.
  To'liqligini scripts/test-analytes-i18n.mjs tekshiradi.
*/
const CATALOG = new Map<string, string>(
  Object.entries({
    "Erkaklar siydik chiqarish yo'lidan ajralma tahlili": '76',
    'Ginikologik surtma (1 nuqtadan)': '78',
    'Ginikologik surtma (3 nuqtadan)': '77',
    Spermogramma: '75',
    'Biokimyoviy qon tahlillari': '687',
    'SARS-COV-2 koronovirusiga antigenni aniqlash': '60',
    'SARS-COV-2 koronovirusiga Antitana IgG/IgM': '657',
    "Koagulogramma 4 ko'rsatkichda": '798',
    'Trombin Vaqti Tahlili': '413',
    "Revmoproba Umumiy 3 ko'rsatkich": '40',
    'TORCH 10 tasi 1 da IgG IgM': '691',
    'Najas tahlili': '141',
    'Najas tahlili Parazitlarga Mikroskopiya bilan': '84',
    'Siydik tahlili Mikroskopiya bilan': '29',
    "Siydik tahlili, Nechiporenko bo'yicha": '662',
    "Umumiy qon tahlili 14 ko'rsatkichli": '19',
    'Umumiy qon tahlili Leykoformula bilan': '57',
  }).map(([name, code]) => [norm(name), code]),
);

/** Katalogdan tashqari sarlavhalar (server biomaterialdan yasaydi). */
const TITLES = dictionary([
  ['Qon tahlili', 'Анализ крови', 'Blood test'],
  ['Siydik tahlili', 'Анализ мочи', 'Urine test'],
]);

/*
  Birliklar. Katta-kichik harf saqlanadi: "g/L" — gramm, "G/L" esa
  10⁹/L degani, ularni aralashtirib bo'lmaydi. Faqat litr harfi (L/l) va
  mikro belgisi (µ/μ/mk/mc) bir xil hisoblanadi.
*/
const unitKey = (unit: string): string =>
  unit
    .replace(/\s+/g, '')
    .replace(/L/g, 'l')
    .replace(/^(?:µ|μ|mc)(?=mol|g|l)/, 'mk');

const UNITS: Record<string, { ru: string; en: string }> = {
  'g/l': { ru: 'г/л', en: 'g/L' },
  'g/dl': { ru: 'г/дл', en: 'g/dL' },
  'mg/l': { ru: 'мг/л', en: 'mg/L' },
  'mg/dl': { ru: 'мг/дл', en: 'mg/dL' },
  'ng/ml': { ru: 'нг/мл', en: 'ng/mL' },
  'pg/ml': { ru: 'пг/мл', en: 'pg/mL' },
  'mkg/ml': { ru: 'мкг/мл', en: 'µg/mL' },
  'mkg/l': { ru: 'мкг/л', en: 'µg/L' },
  'mmol/l': { ru: 'ммоль/л', en: 'mmol/L' },
  'mkmol/l': { ru: 'мкмоль/л', en: 'µmol/L' },
  'nmol/l': { ru: 'нмоль/л', en: 'nmol/L' },
  'pmol/l': { ru: 'пмоль/л', en: 'pmol/L' },
  'U/l': { ru: 'Ед/л', en: 'U/L' },
  'IU/l': { ru: 'МЕ/л', en: 'IU/L' },
  'IU/ml': { ru: 'МЕ/мл', en: 'IU/mL' },
  '10^9/l': { ru: '10^9/л', en: '10^9/L' },
  '10^12/l': { ru: '10^12/л', en: '10^12/L' },
  fl: { ru: 'фл', en: 'fL' },
  pg: { ru: 'пг', en: 'pg' },
  ml: { ru: 'мл', en: 'mL' },
  'mm/h': { ru: 'мм/ч', en: 'mm/h' },
  'mm/soat': { ru: 'мм/ч', en: 'mm/h' },
  sek: { ru: 'сек', en: 's' },
  soniya: { ru: 'сек', en: 's' },
};

/** Birlikni tanlangan tilda ("mmol/L" → "ммоль/л"); noma'lumi o'zgarmaydi. */
export function unitText(unit: string, lang: Lang): string {
  return lang === 'uz' ? unit : (UNITS[unitKey(unit)]?.[lang] ?? unit);
}

const find = (map: Map<string, Entry>, text: string, lang: 'ru' | 'en'): string | null =>
  map.get(norm(text))?.[lang] ?? null;

/** Ko'rsatkich nomi; tarjimasi yo'q bo'lsa null. */
function findAnalyte(title: string, lang: 'ru' | 'en'): string | null {
  const exact = find(ANALYTES, title, lang);
  if (exact) return exact;

  // "Toksoplazmoz IgG" — antitana turi hamma tilda bir xil yoziladi.
  const ig = title.match(/^(.+?)\s*(Ig[GMAE](?:\s*[/+,]\s*Ig[GMAE])*)$/i);
  if (ig) {
    const base = find(ANALYTES, ig[1]!, lang);
    if (base) return `${base} ${ig[2]}`;
  }

  // "Leykotsitlar (siydikda)" — izoh noma'lum bo'lsa ham tashlab yuborilmaydi.
  const note = title.match(/^(.+?)\s*\(([^()]+)\)$/);
  if (note) {
    const base = find(ANALYTES, note[1]!, lang);
    if (base) return `${base} (${find(NOTES, note[2]!, lang) ?? note[2]})`;
  }
  return null;
}

/** Ko'rsatkich nomini tanlangan tilda beradi; lug'atda bo'lmasa — asl nom. */
export function analyteName(title: string, lang: Lang): string {
  return lang === 'uz' ? title : (findAnalyte(title, lang) ?? title);
}

/**
 * Matnli qiymat yoki me'yor: "manfiy", "musbat (++)", "0-2 koʻrish
 * maydonida", "120 – 160 g/L". Sonlar o'zgarmaydi; ibora to'liq mos
 * kelmasa ("manfiy emas") matn 1C yozganidek qoladi.
 */
export function valueText(value: string, lang: Lang): string {
  if (lang === 'uz') return value;
  const text = value.trim();

  // "(++)", "+", "1+" kabi daraja belgisi — qoladi.
  const graded = text.match(/^(\p{L}.*?)(\s*\(?\s*\d?\s*[+\-–−]+\s*\)?)$/u);
  const phrase = find(VALUES, graded ? graded[1]! : text, lang);
  if (phrase) return graded ? `${phrase}${graded[2]}` : phrase;

  const numeric = text.match(/^([\d\s.,<>≤≥=–—−-]*\d)(\s*)(\D.*)$/);
  if (numeric) {
    const [, number, gap, tail] = numeric as unknown as [string, string, string, string];
    const words = find(VALUE_TAILS, tail, lang) ?? UNITS[unitKey(tail)]?.[lang];
    if (words) return `${number}${gap}${words}`;
  }
  return value;
}

export function biomaterialText(biomaterial: string, lang: Lang): string {
  return lang === 'uz' ? biomaterial : (find(BIOMATERIALS, biomaterial, lang) ?? biomaterial);
}

/** Bitta nom: katalogdagi tahlil, sarlavha yoki ko'rsatkich. */
function findTitle(title: string, lang: 'ru' | 'en'): string | null {
  const code = CATALOG.get(norm(title));
  if (code) return analysisTitle(code, title, lang);
  return find(TITLES, title, lang) ?? findAnalyte(title, lang);
}

/**
 * Lug'at kaliti (`panel.cbc`) bo'lmagan sarlavha: 1C bergan nom yoki
 * vergul bilan yozilgan 2–3 ko'rsatkich ("Kalsiy, Temir"). Ro'yxatda bittasi
 * noma'lum bo'lsa butun sarlavha asl holida — yarmi ruscha chiqmasin.
 */
export function titleText(title: string, lang: Lang): string {
  if (lang === 'uz') return title;
  const whole = findTitle(title, lang);
  if (whole) return whole;
  const parts = title.split(', ').map((part) => findTitle(part, lang));
  return parts.every((part) => part !== null) ? parts.join(', ') : title;
}
