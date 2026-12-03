import { ALL_PHENOTYPES, blendPhenotypes } from '../data/phenotypes';
import type {
  AvatarAppearance,
  MixtureEntry,
  MorphoTraits,
  PhenotypeProfile,
} from '../types/phenopicky';

export interface AdmixtureSuggestionResult {
  mixture: MixtureEntry[];
  traits: MorphoTraits;
  colors: { skinHex: string; hairHex: string; eyeHex: string };
  appearancePatch: Partial<AvatarAppearance>;
  rationale: string;
  matchedCues: string[];
  source: 'ai' | 'local';
}

interface LexiconRule {
  keywords: string[];
  preferredIds: string[];
  regionHints?: string[];
  taxonHints?: string[];
  label: string;
}

const REGION_LEXICON: LexiconRule[] = [
  {
    label: 'Scandinavian / Nordic',
    keywords: ['nordic', 'scandinavian', 'swedish', 'norwegian', 'danish', 'icelandic', 'finnish', 'viking', 'north european'],
    preferredIds: ['hallstatt-nordid', 'tronder', 'east-nordid', 'anglo-saxon'],
    regionHints: ['Europe'],
  },
  {
    label: 'British / Celtic / German',
    keywords: ['british', 'english', 'irish', 'scottish', 'celtic', 'welsh', 'german', 'dutch', 'western european'],
    preferredIds: ['anglo-saxon', 'north-atlantid', 'brunn', 'faelid', 'sub-nordid', 'keltic-nordid'],
    regionHints: ['Europe'],
  },
  {
    label: 'Iberian / Mediterranean',
    keywords: ['mediterranean', 'iberian', 'spanish', 'portuguese', 'italian', 'greek', 'french', 'sicilian', 'latin european'],
    preferredIds: ['atlanto-mediterranid', 'gracile-mediterranid', 'pontid', 'east-mediterranid', 'iberid', 'sicilid'],
    regionHints: ['Europe'],
  },
  {
    label: 'Balkan / Alpine / Slavic',
    keywords: ['slavic', 'polish', 'russian', 'ukrainian', 'balkan', 'serbian', 'croatian', 'alpine', 'central european', 'eastern european'],
    preferredIds: ['dinarid', 'neo-danubian', 'gorid', 'alpinid', 'north-pontid'],
    regionHints: ['Europe'],
  },
  {
    label: 'Middle Eastern / Arab / Levant / Persian',
    keywords: ['arab', 'levant', 'lebanese', 'syrian', 'palestinian', 'jordanian', 'saudi', 'yemeni', 'middle east', 'persian', 'iranian', 'turkish', 'anatolian', 'armenian', 'caucasus'],
    preferredIds: ['arabid', 'syro-arabid', 'east-mediterranid', 'iranid', 'anatolid', 'armenoid', 'assyroid'],
    regionHints: ['West & Central Asia'],
  },
  {
    label: 'North African / Berber / Egyptian',
    keywords: ['north african', 'berber', 'amazigh', 'moroccan', 'algerian', 'tunisian', 'egyptian', 'saharan', 'maghreb'],
    preferredIds: ['south-mediterranid', 'berberid', 'libyid', 'egyptid', 'trans-mediterranid'],
    regionHints: ['North Africa & Horn'],
  },
  {
    label: 'Horn of Africa / Ethiopian / Somali',
    keywords: ['ethiopian', 'somali', 'eritrean', 'horn of africa', 'habesha', 'oromo', 'amhara', 'cushitic', 'abyssinian'],
    preferredIds: ['ethiopid', 'north-ethiopid', 'oromo-ethiopid', 'somaliid'],
    regionHints: ['North Africa & Horn'],
  },
  {
    label: 'West African',
    keywords: ['west african', 'nigerian', 'yoruba', 'igbo', 'ghanaian', 'senegalese', 'malian', 'guinean', 'sudanid', 'akan'],
    preferredIds: ['yorubid', 'west-sudanid', 'sudanid', 'hausa-sudanid', 'fulani-sahelid'],
    regionHints: ['Sub-Saharan Africa'],
  },
  {
    label: 'East / Nilotic African',
    keywords: ['nilotic', 'kenyan', 'ugandan', 'sudanese', 'south sudanese', 'maasai', 'dinka', 'tutsi'],
    preferredIds: ['nilotid', 'dinka', 'shilluk', 'tutsi-hima', 'east-ethiopid'],
    regionHints: ['Sub-Saharan Africa'],
  },
  {
    label: 'Central / Southern African',
    keywords: ['central african', 'congolese', 'bantu', 'cameroonian', 'zulu', 'xhosa', 'south african', 'khoisan', 'san'],
    preferredIds: ['congolid', 'west-congolid', 'kongo-congolid', 'kafrid', 'zulu-nguni', 'sanid', 'nama-khoid'],
    regionHints: ['Sub-Saharan Africa'],
  },
  {
    label: 'South Asian / Indian',
    keywords: ['indian', 'south asian', 'pakistani', 'bengali', 'punjabi', 'tamil', 'dravidian', 'indo-aryan', 'nepali', 'sri lankan'],
    preferredIds: ['gracile-indid', 'indo-nordid', 'north-indid', 'keralid', 'indo-iranid', 'punjabid', 'bengalid'],
    regionHints: ['South Asia'],
  },
  {
    label: 'Chinese / East Asian',
    keywords: ['chinese', 'han', 'east asian', 'sinid', 'beijing', 'cantonese', 'taiwanese'],
    preferredIds: ['north-sinid', 'middle-sinid', 'south-sinid', 'chukiangid', 'cantonid'],
    regionHints: ['East & Southeast Asia'],
  },
  {
    label: 'Japanese',
    keywords: ['japanese', 'yamato', 'okinawan', 'ryukyuan', 'aomori', 'jomon'],
    preferredIds: ['yakonid', 'choshiu', 'satsuma', 'okinawan-ryukyuan', 'ainuid'],
    regionHints: ['East & Southeast Asia'],
  },
  {
    label: 'Korean',
    keywords: ['korean', 'seoul', 'manchu', 'kpop', 'k-pop'],
    preferredIds: ['manchu-korean', 'north-sinid', 'yakonid'],
    regionHints: ['East & Southeast Asia'],
  },
  {
    label: 'Southeast Asian',
    keywords: ['southeast asian', 'thai', 'vietnamese', 'filipino', 'indonesian', 'malay', 'javanese', 'burmese', 'cambodian', 'lao'],
    preferredIds: ['deutero-malay', 'proto-malay', 'shanid', 'annamid', 'dayakid', 'javanid', 'siamesid'],
    regionHints: ['East & Southeast Asia'],
  },
  {
    label: 'Central Asian / Turkic / Mongol',
    keywords: ['central asian', 'kazakh', 'uzbek', 'kyrgyz', 'turkmen', 'mongolian', 'mongol', 'siberian', 'uyghur', 'tatar'],
    preferredIds: ['aralid', 'pamirid', 'turanid', 'central-turanid', 'gobid', 'taiga-tungid'],
    regionHints: ['West & Central Asia', 'East & Southeast Asia'],
  },
  {
    label: 'Native North American / Arctic',
    keywords: ['native american', 'indigenous', 'inuit', 'eskimo', 'navajo', 'sioux', 'apache', 'cherokee', 'first nations'],
    preferredIds: ['silvid', 'centralid', 'pacifid', 'eskimid', 'planid'],
    regionHints: ['Americas'],
  },
  {
    label: 'Latin American / Mesoamerican / Andean',
    keywords: ['andean', 'quechua', 'inca', 'peruvian', 'bolivian', 'mexican', 'maya', 'aztec', 'mesoamerican', 'amazonian', 'native south american'],
    preferredIds: ['andid', 'quechua-highland', 'pueblid', 'isthmid', 'brasilid', 'patagonid'],
    regionHints: ['Americas'],
  },
  {
    label: 'Latino / Hispanic / Mestizo / Afro-Latino',
    keywords: ['latino', 'latina', 'hispanic', 'mestizo', 'pardo', 'colombian', 'brazilian', 'puerto rican', 'caribbean'],
    preferredIds: ['mestizo-balanced', 'atlanto-mediterranid', 'pueblid', 'mulatto-pardo', 'yorubid'],
    regionHints: ['Americas', 'Europe'],
  },
  {
    label: 'Pacific / Polynesian / Australid',
    keywords: ['polynesian', 'samoan', 'maori', 'hawaiian', 'tongan', 'fijian', 'melanesian', 'micronesian', 'aboriginal', 'papuan'],
    preferredIds: ['polynesid', 'micronesid', 'melanesid', 'australid', 'papuid', 'maori'],
    regionHints: ['Oceania'],
  },
];

function clamp100(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

function resolveProfileByIdOrKeyword(idOrName: string): PhenotypeProfile | undefined {
  const lower = idOrName.toLowerCase();
  return (
    ALL_PHENOTYPES.find((p) => p.id.toLowerCase() === lower) ||
    ALL_PHENOTYPES.find((p) => p.name.toLowerCase() === lower) ||
    ALL_PHENOTYPES.find((p) => p.name.toLowerCase().includes(lower))
  );
}

/**
 * Parse percentage numbers or fraction words preceding or near region/phenotype phrases like:
 * "50% West African, 30% Iberian, 20% Andean" or "half Korean and half Nordic"
 */
function extractExplicitWeightedClauses(text: string): { clause: string; weight: number }[] {
  const results: { clause: string; weight: number }[] = [];
  const regex = /(\d{1,3})\s*%\s*([^,.;+/\n]+)|([^,.;+/\n]+?)\s*(\d{1,3})\s*%/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const pct = Number(match[1] || match[4]);
    const clause = (match[2] || match[3] || '').trim();
    if (clause && pct > 0 && pct <= 100) {
      results.push({ clause, weight: pct });
    }
  }
  if (results.length > 0) return results;

  // Fallback: fraction keywords ("half Japanese and half Nordic", "mostly Brazilian, quarter West African")
  const segs = text
    .split(/\b(?:and|plus|with|&)\b|[,;+/]/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segs.length >= 2) {
    for (const seg of segs) {
      const sl = seg.toLowerCase();
      let w = 0;
      if (/\b(three quarters|3\/4)\b/.test(sl)) w = 75;
      else if (/\b(two thirds|2\/3|mostly|mainly|predominantly)\b/.test(sl)) w = 65;
      else if (/\b(half|1\/2)\b/.test(sl)) w = 50;
      else if (/\b(third|1\/3)\b/.test(sl)) w = 33;
      else if (/\b(quarter|fourth|1\/4)\b/.test(sl)) w = 25;
      else if (/\b(touch|hint|little|dash|bit)\b/.test(sl)) w = 15;
      if (w > 0) {
        results.push({ clause: seg, weight: w });
      }
    }
    // If at least one segment had a fraction cue, include sibling segments with reasonable default weight
    if (results.length > 0) {
      const usedClauses = new Set(results.map((r) => r.clause));
      for (const seg of segs) {
        if (!usedClauses.has(seg) && seg.length >= 3) {
          results.push({ clause: seg, weight: 30 });
        }
      }
    }
  }
  return results;
}

function scorePhenotypeForText(profile: PhenotypeProfile, textLower: string): number {
  let score = 0;
  const nameLower = profile.name.toLowerCase();
  const subgroupLower = profile.subgroup.toLowerCase();
  const distLower = profile.distribution.toLowerCase();
  const regionLower = profile.macroRegion.toLowerCase();
  const taxonLower = profile.officialTaxon.toLowerCase();
  const summaryLower = profile.summary.toLowerCase();

  if (textLower.includes(nameLower)) score += 120;
  const nameWords = nameLower.split(/[\s\-()/]+/).filter((w) => w.length >= 4);
  for (const w of nameWords) {
    if (textLower.includes(w)) score += 45;
  }

  const distWords = distLower.split(/[\s,;()/-]+/).filter((w) => w.length >= 4);
  for (const w of distWords) {
    if (textLower.includes(w)) score += 34;
  }

  if (textLower.includes(subgroupLower)) score += 35;
  if (textLower.includes(regionLower)) score += 28;
  const taxonWords = taxonLower.split(/[\s&/()-]+/).filter((w) => w.length >= 4);
  for (const w of taxonWords) {
    if (textLower.includes(w)) score += 30;
  }

  // Direct lexicon hits
  for (const rule of REGION_LEXICON) {
    const hit = rule.keywords.some((kw) => textLower.includes(kw));
    if (hit) {
      const prefIdx = rule.preferredIds.indexOf(profile.id);
      if (prefIdx >= 0) {
        score += 95 - prefIdx * 10;
      } else if (rule.regionHints?.includes(profile.macroRegion)) {
        score += 14;
      }
    }
  }

  // Facial / pigmentation / hair alignment clues from description
  if (/(fair|pale|ivory|porcelain|light skin)/.test(textLower) && profile.traits.skinToneIndex <= 28) score += 14;
  if (/(olive|tan|golden|wheat|medium skin|bronze)/.test(textLower) && profile.traits.skinToneIndex >= 28 && profile.traits.skinToneIndex <= 58) score += 14;
  if (/(brown skin|caramel|umber)/.test(textLower) && profile.traits.skinToneIndex >= 48 && profile.traits.skinToneIndex <= 78) score += 14;
  if (/(dark skin|deep skin|ebony|rich melanin)/.test(textLower) && profile.traits.skinToneIndex >= 72) score += 16;

  if (/(epicanthic|monolid|almond eyes|east asian eyes)/.test(textLower) && profile.traits.epicanthicFold >= 50) score += 18;
  if (/(aquiline|roman|hooked|high bridge)/.test(textLower) && profile.traits.nasalBridgeHeight >= 72) score += 15;
  if (/(broad nose|wide nose|platyrrhine)/.test(textLower) && profile.traits.nasalWidth >= 68) score += 16;
  if (/(high cheekbone|prominent cheekbone|sculpted cheek)/.test(textLower) && profile.traits.cheekboneProminence >= 70) score += 14;
  if (/(curly hair|coily|afro|kinky)/.test(textLower) && profile.traits.hairCurl >= 65) score += 14;
  if (/(straight hair|sleek hair)/.test(textLower) && profile.traits.hairCurl <= 30) score += 10;

  const tokens = textLower
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);
  for (const tok of tokens) {
    if (summaryLower.includes(tok)) score += 6;
  }

  return score;
}

function normalizeMixtureWeights(entries: MixtureEntry[]): MixtureEntry[] {
  const valid = entries.filter((e) => e.weight > 0);
  if (valid.length === 0) return [{ phenotypeId: ALL_PHENOTYPES[0].id, weight: 100 }];
  const sum = valid.reduce((a, b) => a + b.weight, 0);
  const rounded = valid.map((e) => ({
    phenotypeId: e.phenotypeId,
    weight: Math.max(1, Math.round((e.weight / sum) * 100)),
  }));
  const diff = 100 - rounded.reduce((a, b) => a + b.weight, 0);
  rounded[0].weight = Math.max(1, rounded[0].weight + diff);
  return rounded;
}

export function applyMorphologicalPromptCues(
  text: string,
  baseTraits: MorphoTraits,
  baseColors: { skinHex: string; hairHex: string; eyeHex: string },
): {
  traits: MorphoTraits;
  colors: { skinHex: string; hairHex: string; eyeHex: string };
  appearancePatch: Partial<AvatarAppearance>;
  cues: string[];
} {
  const lower = text.toLowerCase();
  const traits = { ...baseTraits };
  const colors = { ...baseColors };
  const appearancePatch: Partial<AvatarAppearance> = {};
  const cues: string[] = [];

  // Gender / presentation
  if (/\b(woman|female|girl|feminine)\b/.test(lower)) {
    appearancePatch.gender = 'Feminine';
    cues.push('Feminine structure');
  } else if (/\b(man|male|boy|masculine)\b/.test(lower)) {
    appearancePatch.gender = 'Masculine';
    cues.push('Masculine structure');
  } else if (/\bandrogynous|non-binary\b/.test(lower)) {
    appearancePatch.gender = 'Non-Binary Soft';
  }

  // Face shape
  if (/\b(round face|chubby cheeks|soft round)\b/.test(lower)) {
    appearancePatch.faceShape = 'Round';
    traits.facialWidth = clamp100(traits.facialWidth + 14);
    cues.push('Round face frame');
  } else if (/\b(square jaw|strong jaw|chiseled jaw|angular jaw)\b/.test(lower)) {
    appearancePatch.faceShape = 'Square';
    traits.jawAngularity = clamp100(Math.max(traits.jawAngularity, 78));
    cues.push('Strong squared jaw');
  } else if (/\b(v-line|heart face|pointed chin|delicate chin)\b/.test(lower)) {
    appearancePatch.faceShape = 'Heart / V-Line';
    traits.jawAngularity = clamp100(Math.min(traits.jawAngularity, 38));
    cues.push('Heart / V-Line jaw');
  } else if (/\b(diamond face|high cheekbones)\b/.test(lower)) {
    appearancePatch.faceShape = 'Diamond';
    traits.cheekboneProminence = clamp100(Math.max(traits.cheekboneProminence, 80));
    cues.push('High cheekbone contour');
  } else if (/\b(long face|narrow face|oblong|tall face)\b/.test(lower)) {
    appearancePatch.faceShape = 'Oblong';
    traits.facialWidth = clamp100(Math.min(traits.facialWidth, 34));
    cues.push('Elongated narrow proportions');
  }

  // Nose
  if (/\b(aquiline|roman nose|hawk nose|hooked nose|convex nose)\b/.test(lower)) {
    appearancePatch.noseShape = 'Aquiline / Roman';
    traits.nasalBridgeHeight = clamp100(Math.max(traits.nasalBridgeHeight, 82));
    traits.nasalBridgeCurve = clamp100(Math.max(traits.nasalBridgeCurve, 78));
    cues.push('Aquiline high bridge');
  } else if (/\b(button nose|upturned nose|petite nose)\b/.test(lower)) {
    appearancePatch.noseShape = 'Button / Upturned';
    traits.nasalTipTilt = clamp100(Math.max(traits.nasalTipTilt, 74));
    traits.nasalBridgeCurve = clamp100(Math.min(traits.nasalBridgeCurve, 34));
    cues.push('Upturned button tip');
  } else if (/\b(broad nose|wide nose|flat bridge)\b/.test(lower)) {
    appearancePatch.noseShape = 'Broad / Platyrrhine';
    traits.nasalWidth = clamp100(Math.max(traits.nasalWidth, 78));
    cues.push('Broad alar width');
  } else if (/\b(narrow nose|slender nose|thin nose|grecian nose)\b/.test(lower)) {
    appearancePatch.noseShape = 'Refined Narrow';
    traits.nasalWidth = clamp100(Math.min(traits.nasalWidth, 28));
    cues.push('Refined narrow nose');
  }

  // Eyes
  if (/\b(monolid|epicanthic)\b/.test(lower)) {
    appearancePatch.eyelidShape = 'Monolid / Epicanthic';
    traits.epicanthicFold = clamp100(Math.max(traits.epicanthicFold, 76));
    cues.push('Monolid / epicanthic fold');
  } else if (/\b(fox eyes|upturned eyes|cat eyes)\b/.test(lower)) {
    appearancePatch.eyeShape = 'Upturned / Fox';
    traits.canthalTilt = clamp100(Math.max(traits.canthalTilt, 74));
    cues.push('Upward canthal tilt');
  } else if (/\b(round eyes|large eyes|doe eyes|big eyes)\b/.test(lower)) {
    appearancePatch.eyeShape = 'Round / Doe';
    traits.eyeAperture = clamp100(Math.max(traits.eyeAperture, 80));
    cues.push('Wide round aperture');
  } else if (/\b(deep-set|hooded eyes)\b/.test(lower)) {
    appearancePatch.eyeShape = 'Deep-Set Narrow';
    traits.browRidge = clamp100(Math.max(traits.browRidge, 68));
  }

  // Lips
  if (/\b(full lips|plump lips|thick lips)\b/.test(lower)) {
    traits.lipFullness = clamp100(Math.max(traits.lipFullness, 82));
    cues.push('Full vermilion lips');
  } else if (/\b(thin lips|delicate lips)\b/.test(lower)) {
    traits.lipFullness = clamp100(Math.min(traits.lipFullness, 32));
  }

  // Skin colors
  if (/\b(very fair|porcelain|pale skin)\b/.test(lower)) {
    colors.skinHex = '#f5d9c6';
    traits.skinToneIndex = 10;
    cues.push('Fair porcelain tone');
  } else if (/\b(olive skin|mediterranean skin)\b/.test(lower)) {
    colors.skinHex = '#d8ae87';
    traits.skinToneIndex = 38;
    cues.push('Warm olive tone');
  } else if (/\b(tan|golden brown|caramel|honey skin)\b/.test(lower)) {
    colors.skinHex = '#c58b62';
    traits.skinToneIndex = 52;
    cues.push('Golden caramel tone');
  } else if (/\b(deep brown|rich brown|dark brown|ebony|melanin)\b/.test(lower)) {
    colors.skinHex = '#6c422c';
    traits.skinToneIndex = 86;
    cues.push('Deep rich melanin');
  }

  // Hair colors
  if (/\b(blonde|blond|golden hair)\b/.test(lower)) {
    colors.hairHex = '#d5b26c';
    cues.push('Blonde hair');
  } else if (/\b(red hair|ginger|auburn|copper hair)\b/.test(lower)) {
    colors.hairHex = '#9c4324';
    cues.push('Auburn / copper hair');
  } else if (/\b(chestnut|medium brown hair|warm brown hair)\b/.test(lower)) {
    colors.hairHex = '#5d3b27';
    cues.push('Chestnut brown hair');
  } else if (/\b(black hair|jet black|dark hair)\b/.test(lower)) {
    colors.hairHex = '#191414';
    cues.push('Jet black hair');
  }

  // Eye colors
  if (/\b(blue eyes|icy blue)\b/.test(lower)) {
    colors.eyeHex = '#4b86b4';
    cues.push('Blue iris');
  } else if (/\b(green eyes|emerald eyes)\b/.test(lower)) {
    colors.eyeHex = '#4c8056';
    cues.push('Green iris');
  } else if (/\b(hazel eyes|amber eyes|golden eyes)\b/.test(lower)) {
    colors.eyeHex = '#8c6b36';
    cues.push('Hazel / amber iris');
  } else if (/\b(dark brown eyes|dark eyes)\b/.test(lower)) {
    colors.eyeHex = '#2c1c14';
  }

  // Hairstyles & curl
  if (/\b(afro puffs|twin puffs)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Twin Afro Puffs';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
    traits.hairCurl = 92;
  } else if (/\b(flat top|hi-top|high top)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Flat Top Hi-Top Fade';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
    traits.hairCurl = 90;
  } else if (/\b(afro|tightly coiled|4c hair|coily)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Voluminous Curls / Afro';
    traits.hairCurl = 92;
    cues.push('Coiled natural texture');
  } else if (/\b(box braids|braids)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Goddess Box Braids';
    cues.push('Braided silhouette');
  } else if (/\b(fishtail)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Fishtail Single Braid';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
  } else if (/\b(milkmaid|halo braid|crown braid)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Crown Milkmaid Braids';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
  } else if (/\b(cornrows)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Cornrows / Stitch Braids';
  } else if (/\b(twists|locs|dreadlocks)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Two-Strand Twists / Locs';
  } else if (/\b(ringlets|botticelli)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Botticelli Spring Ringlets';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
    traits.hairCurl = Math.max(traits.hairCurl, 72);
  } else if (/\b(hollywood wave|s-wave|glamour wave)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Hollywood S-Wave Glamour';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
  } else if (/\b(wavy|beach waves|curly hair)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Feathered Beach Waves';
    traits.hairCurl = Math.max(traits.hairCurl, 55);
    cues.push('Wavy layered texture');
  } else if (/\b(blunt bob|chin bob)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Blunt Chin-Length Bob';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
  } else if (/\b(bob cut|short bob|wavy bob)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Textured Wavy Bob';
  } else if (/\b(pixie)\b/.test(lower)) {
    appearancePatch.hairstyle = 'French Pixie Crop';
    appearancePatch.gender = appearancePatch.gender || 'Feminine';
  } else if (/\b(man bun|top knot undercut)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Man Bun / Top Knot Undercut';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(ponytail)\b/.test(lower)) {
    appearancePatch.hairstyle = 'High Ponytail / Topknot';
  } else if (/\b(bun|chignon)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Low Chignon / Sleek Bun';
  } else if (/\b(buzzcut|shaved head)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Buzzcut / Shaved';
  } else if (/\b(faux hawk|burst fade)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Faux Hawk / Burst Fade';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(spiky)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Spiky Textured Crop';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(caesar|micro fringe)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Caesar Cut (Micro Fringe)';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(edgar|messy fringe)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Messy Fringe / Edgar Taper';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(comb-over|hard part|executive)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Executive Comb-Over / Hard Part';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(bro flow|surfer)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Bro Flow / Medium Surfer Sweep';
    appearancePatch.gender = appearancePatch.gender || 'Masculine';
  } else if (/\b(pompadour)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Modern Pompadour';
  } else if (/\b(fade|side part)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Classic Side Part / Fade';
  } else if (/\b(long straight|sleek straight)\b/.test(lower)) {
    appearancePatch.hairstyle = 'Sleek Long Straight';
    appearancePatch.hairLength = 78;
  } else if (/\b(curtain bangs|curtain fringe|k-pop hair)\b/.test(lower)) {
    appearancePatch.hairstyle = 'K-Pop Curtain Fringe';
    appearancePatch.hairBangs = 65;
  }

  return { traits, colors, appearancePatch, cues };
}

export function suggestAdmixtureFromDescription(description: string): AdmixtureSuggestionResult {
  const clean = description.trim();
  const lower = clean.toLowerCase();

  if (!clean) {
    const fallback: MixtureEntry[] = [
      { phenotypeId: 'atlanto-mediterranid', weight: 50 },
      { phenotypeId: 'north-sinid', weight: 30 },
      { phenotypeId: 'ethiopid', weight: 20 },
    ];
    const blended = blendPhenotypes(fallback);
    return {
      mixture: fallback,
      traits: blended.traits,
      colors: { skinHex: blended.skinHex, hairHex: blended.hairHex, eyeHex: blended.eyeHex },
      appearancePatch: {},
      rationale: 'Balanced cosmopolitan default admixture.',
      matchedCues: ['Mediterranean', 'East Asian', 'Horn of Africa'],
      source: 'local',
    };
  }

  const chosen: MixtureEntry[] = [];
  const usedIds = new Set<string>();
  const matchedLabels: string[] = [];

  // 1) Check explicit percentage clauses first (e.g. "50% West African, 30% Nordic, 20% Japanese")
  const explicitClauses = extractExplicitWeightedClauses(clean);
  for (const { clause, weight } of explicitClauses) {
    const clauseLower = clause.toLowerCase();
    let best: PhenotypeProfile | null = null;
    let bestScore = -1;
    for (const p of ALL_PHENOTYPES) {
      if (usedIds.has(p.id)) continue;
      const s = scorePhenotypeForText(p, clauseLower);
      if (s > bestScore) {
        bestScore = s;
        best = p;
      }
    }
    if (best && bestScore >= 14) {
      usedIds.add(best.id);
      chosen.push({ phenotypeId: best.id, weight });
      matchedLabels.push(`${best.name} (${weight}%)`);
    }
  }

  // 2) If fewer than 2 explicit clauses, scan lexicon rules mentioned anywhere in description
  if (chosen.length === 0) {
    const hitRules = REGION_LEXICON.filter((r) => r.keywords.some((kw) => lower.includes(kw)));
    for (const rule of hitRules.slice(0, 4)) {
      const candidate = rule.preferredIds
        .map((id) => resolveProfileByIdOrKeyword(id))
        .find((p) => p && !usedIds.has(p.id));
      if (candidate) {
        usedIds.add(candidate.id);
        chosen.push({
          phenotypeId: candidate.id,
          weight: chosen.length === 0 ? 50 : chosen.length === 1 ? 30 : 20,
        });
        matchedLabels.push(rule.label);
      }
    }
  }

  // 3) Direct catalog scoring fallback across all 200+ phenotypes
  if (chosen.length === 0) {
    const ranked = ALL_PHENOTYPES.map((p) => ({
      profile: p,
      score: scorePhenotypeForText(p, lower),
    }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const hasHits = ranked.some((r) => r.score > 10);
    if (hasHits) {
      const weights = [55, 30, 15];
      ranked.forEach((r, idx) => {
        if (r.score > 6 && !usedIds.has(r.profile.id)) {
          usedIds.add(r.profile.id);
          chosen.push({ phenotypeId: r.profile.id, weight: weights[idx] || 15 });
          matchedLabels.push(r.profile.name);
        }
      });
    }
  }

  // 4) If only 1 region was asked (e.g. "Brazilian" / "Indian"), keep 1 primary or add secondary subgroup if multi-ancestry words appear
  if (chosen.length === 0) {
    chosen.push(
      { phenotypeId: 'atlanto-mediterranid', weight: 50 },
      { phenotypeId: 'north-sinid', weight: 50 },
    );
    matchedLabels.push('General morphological match');
  }

  const normalized = normalizeMixtureWeights(chosen.slice(0, 5));
  const blended = blendPhenotypes(normalized);
  const refined = applyMorphologicalPromptCues(clean, blended.traits, {
    skinHex: blended.skinHex,
    hairHex: blended.hairHex,
    eyeHex: blended.eyeHex,
  });

  const mixSummary = normalized
    .map((m) => {
      const prof = ALL_PHENOTYPES.find((p) => p.id === m.phenotypeId);
      return `${m.weight}% ${prof?.name || m.phenotypeId}`;
    })
    .join(' + ');

  return {
    mixture: normalized,
    traits: refined.traits,
    colors: refined.colors,
    appearancePatch: refined.appearancePatch,
    rationale: `Matched admixture formula: ${mixSummary}.`,
    matchedCues: [...matchedLabels, ...refined.cues].slice(0, 6),
    source: 'local',
  };
}
