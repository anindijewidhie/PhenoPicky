import { HAIRSTYLE_CATALOG } from './palettes';
import { classifyPhenotypeOfficial } from './officialClassification';
import { getPhenotypeById } from './phenotypes';
import type {
  AvatarAppearance,
  GenderPresentation,
  HairstylePreset,
  MixtureEntry,
  PhenotypeProfile,
} from '../types/phenopicky';

export interface ResolvedPhenotypeHairSpec {
  hairstyle: HairstylePreset;
  hairLength: number;
  hairVolume: number;
  hairBangs: number;
}

interface BranchHairPool {
  female: HairstylePreset[];
  male: HairstylePreset[];
  neutral: HairstylePreset[];
  lengthBias?: number;
  volumeBias?: number;
  bangsBias?: number;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const VALID_HAIRSTYLE_SET = new Set<HairstylePreset>(HAIRSTYLE_CATALOG.map((h) => h.id));

const BRANCH_HAIR_POOLS: Record<string, BranchHairPool> = {
  // 1. Capoid
  khoid: {
    female: ['Tapered Afro Fade', 'Twin Afro Puffs', 'Voluminous Curls / Afro', 'Cornrows / Stitch Braids'],
    male: ['Tapered Afro Fade', 'Buzzcut / Shaved', '360 Waves / Low Taper'],
    neutral: ['Tapered Afro Fade', 'Voluminous Curls / Afro', 'Buzzcut / Shaved'],
    volumeBias: 58,
    bangsBias: 4,
  },
  sanid: {
    female: ['Tapered Afro Fade', 'Twin Afro Puffs', 'Voluminous Curls / Afro'],
    male: ['Tapered Afro Fade', 'Buzzcut / Shaved', '360 Waves / Low Taper'],
    neutral: ['Tapered Afro Fade', 'Voluminous Curls / Afro'],
    volumeBias: 52,
    bangsBias: 0,
  },

  // 2. Negroid
  bantuid: {
    female: ['Goddess Box Braids', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs', 'Cornrows / Stitch Braids', 'Twin Afro Puffs'],
    male: ['Tapered Afro Fade', '360 Waves / Low Taper', 'Two-Strand Twists / Locs', 'Flat Top Hi-Top Fade', 'Cornrows / Stitch Braids'],
    neutral: ['Two-Strand Twists / Locs', 'Voluminous Curls / Afro', 'Tapered Afro Fade', 'Cornrows / Stitch Braids'],
    volumeBias: 68,
    bangsBias: 6,
  },
  bambutid: {
    female: ['Tapered Afro Fade', 'Twin Afro Puffs', 'Voluminous Curls / Afro'],
    male: ['Tapered Afro Fade', 'Buzzcut / Shaved', 'Flat Top Hi-Top Fade'],
    neutral: ['Tapered Afro Fade', 'Voluminous Curls / Afro'],
    volumeBias: 62,
    bangsBias: 4,
  },
  congolid: {
    female: ['Cornrows / Stitch Braids', 'Goddess Box Braids', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs'],
    male: ['Flat Top Hi-Top Fade', '360 Waves / Low Taper', 'Tapered Afro Fade', 'Two-Strand Twists / Locs'],
    neutral: ['Voluminous Curls / Afro', 'Cornrows / Stitch Braids', 'Two-Strand Twists / Locs'],
    volumeBias: 70,
    bangsBias: 4,
  },
  sudanid: {
    female: ['Goddess Box Braids', 'Cornrows / Stitch Braids', 'Twin Afro Puffs', 'Two-Strand Twists / Locs', 'Voluminous Curls / Afro'],
    male: ['360 Waves / Low Taper', 'Flat Top Hi-Top Fade', 'Tapered Afro Fade', 'Cornrows / Stitch Braids'],
    neutral: ['Cornrows / Stitch Braids', 'Tapered Afro Fade', 'Two-Strand Twists / Locs'],
    volumeBias: 68,
    bangsBias: 4,
  },
  nilotid: {
    female: ['Cornrows / Stitch Braids', 'Tapered Afro Fade', 'Goddess Box Braids', 'Two-Strand Twists / Locs'],
    male: ['Buzzcut / Shaved', 'Tapered Afro Fade', '360 Waves / Low Taper', 'Flat Top Hi-Top Fade'],
    neutral: ['Tapered Afro Fade', 'Cornrows / Stitch Braids', 'Two-Strand Twists / Locs'],
    volumeBias: 56,
    bangsBias: 0,
  },

  // 3. Caucasoid
  ethiopid: {
    female: ['Botticelli Spring Ringlets', 'Shoulder-Length Loose Curls', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs', 'Cornrows / Stitch Braids'],
    male: ['Tapered Afro Fade', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs', 'Faux Hawk / Burst Fade', '360 Waves / Low Taper'],
    neutral: ['Shoulder-Length Loose Curls', 'Voluminous Curls / Afro', 'Tapered Afro Fade'],
    volumeBias: 66,
    bangsBias: 8,
  },
  orientalid: {
    female: ['Hollywood S-Wave Glamour', 'Feathered Beach Waves', 'Botticelli Spring Ringlets', 'Sleek Long Straight', 'Low Chignon / Sleek Bun'],
    male: ['Side-Swept Gentleman Sweep', 'Slicked Back Undercut', 'Classic Side Part / Fade', 'Textured Quiff / Taper', 'Modern Pompadour'],
    neutral: ['Shoulder-Length Loose Curls', 'Wet-Look Slicked Waves', 'Soft Layered Crop'],
    volumeBias: 56,
    bangsBias: 12,
  },
  indid: {
    female: ['Sleek Long Straight', 'Feathered Beach Waves', 'Fishtail Single Braid', 'Low Chignon / Sleek Bun', 'Hollywood S-Wave Glamour'],
    male: ['Classic Side Part / Fade', 'Side-Swept Gentleman Sweep', 'Executive Comb-Over / Hard Part', 'Slicked Back Undercut', 'Bro Flow / Medium Surfer Sweep'],
    neutral: ['Wet-Look Slicked Waves', 'Soft Layered Crop', 'Shoulder-Length Loose Curls'],
    volumeBias: 54,
    bangsBias: 10,
  },
  'indo-melanid': {
    female: ['Shoulder-Length Loose Curls', 'Botticelli Spring Ringlets', 'Fishtail Single Braid', 'Feathered Beach Waves'],
    male: ['Textured Quiff / Taper', 'Classic Side Part / Fade', 'Slicked Back Undercut', 'Tapered Afro Fade'],
    neutral: ['Shoulder-Length Loose Curls', 'Wet-Look Slicked Waves'],
    volumeBias: 60,
    bangsBias: 8,
  },
  mediterranid: {
    female: ['Feathered Beach Waves', 'Hollywood S-Wave Glamour', 'ZEPETO Chic Sleek Side-Tuck', 'Textured Wavy Bob', 'Botticelli Spring Ringlets', 'Low Chignon / Sleek Bun'],
    male: ['Bro Flow / Medium Surfer Sweep', 'Classic Side Part / Fade', 'Textured Quiff / Taper', 'ZEPETO K-Idol Comma Hair', 'Slicked Back Undercut', 'Caesar Cut (Micro Fringe)'],
    neutral: ['Shoulder-Length Loose Curls', 'Soft Layered Crop', 'Wet-Look Slicked Waves', 'ZEPETO Wispy Messy Bun'],
    volumeBias: 56,
    bangsBias: 14,
  },
  nordid: {
    female: ['Feathered Beach Waves', 'Long Curtained Lob', 'ZEPETO Ribbon Half-Up Waves', 'Crown Milkmaid Braids', 'Sleek Long Straight', 'French Pixie Crop'],
    male: ['Side-Swept Gentleman Sweep', 'Ivy League Crew Cut', 'Classic Businessman Taper', 'Executive Comb-Over / Hard Part', 'Bro Flow / Medium Surfer Sweep'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag', 'K-Pop Curtain Fringe', 'ZEPETO Air-Bangs Wolf Cut'],
    volumeBias: 48,
    bangsBias: 16,
  },
  'east-europid': {
    female: ['Crown Milkmaid Braids', 'Blunt Chin-Length Bob', 'Sleek Long Straight', 'Fishtail Single Braid', 'Long Curtained Lob'],
    male: ['French Crop (Textured)', 'Ivy League Crew Cut', 'Classic Businessman Taper', 'Caesar Cut (Micro Fringe)', 'Buzzcut / Shaved'],
    neutral: ['Soft Layered Crop', 'K-Pop Curtain Fringe'],
    volumeBias: 46,
    bangsBias: 20,
  },
  lappid: {
    female: ['Twin Braids / Pigtails', 'Blunt Chin-Length Bob', 'Crown Milkmaid Braids', 'Sleek Low Ponytail'],
    male: ['French Crop (Textured)', 'Classic Businessman Taper', 'Caesar Cut (Micro Fringe)', 'Buzzcut / Shaved'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 46,
    bangsBias: 22,
  },
  alpinid: {
    female: ['Textured Wavy Bob', 'ZEPETO Tassel Layered Bob', 'French Pixie Crop', 'Half-Up Claw Clip Twist', 'Long Curtained Lob', 'Crown Milkmaid Braids'],
    male: ['French Crop (Textured)', 'Classic Side Part / Fade', 'ZEPETO Soft Down-Perm Crop', 'Textured Quiff / Taper', 'Ivy League Crew Cut'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 50,
    bangsBias: 22,
  },
  dinarid: {
    female: ['Low Chignon / Sleek Bun', 'Sleek Low Ponytail', 'Hollywood S-Wave Glamour', 'Textured Wavy Bob'],
    male: ['Slicked Back Undercut', 'Modern Pompadour', 'Classic Businessman Taper', 'Caesar Cut (Micro Fringe)'],
    neutral: ['Wet-Look Slicked Waves', 'Soft Layered Crop'],
    volumeBias: 50,
    bangsBias: 10,
  },
  armenoid: {
    female: ['Hollywood S-Wave Glamour', 'Low Chignon / Sleek Bun', 'Botticelli Spring Ringlets', 'Feathered Beach Waves'],
    male: ['Slicked Back Undercut', 'Modern Pompadour', 'Executive Comb-Over / Hard Part', 'Textured Quiff / Taper'],
    neutral: ['Wet-Look Slicked Waves', 'Shoulder-Length Loose Curls'],
    volumeBias: 58,
    bangsBias: 8,
  },
  turanid: {
    female: ['Twin Braids / Pigtails', 'Sleek Long Straight', 'Fishtail Single Braid', 'Low Chignon / Sleek Bun', 'Sleek Low Ponytail'],
    male: ['Slicked Back Undercut', 'Classic Businessman Taper', 'Man Bun / Top Knot Undercut', 'French Crop (Textured)'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 48,
    bangsBias: 12,
  },

  // 4. Australoid
  veddid: {
    female: ['Botticelli Spring Ringlets', 'Shoulder-Length Loose Curls', 'Fishtail Single Braid', 'Feathered Beach Waves'],
    male: ['Bro Flow / Medium Surfer Sweep', 'Textured Quiff / Taper', 'Man Bun / Top Knot Undercut', 'Classic Side Part / Fade'],
    neutral: ['Shoulder-Length Loose Curls', 'Wolf Cut / Shag'],
    volumeBias: 62,
    bangsBias: 10,
  },
  negritid: {
    female: ['Tapered Afro Fade', 'Twin Afro Puffs', 'Voluminous Curls / Afro'],
    male: ['Tapered Afro Fade', 'Buzzcut / Shaved', '360 Waves / Low Taper'],
    neutral: ['Tapered Afro Fade', 'Voluminous Curls / Afro'],
    volumeBias: 64,
    bangsBias: 4,
  },
  australid: {
    female: ['Shoulder-Length Loose Curls', 'Feathered Beach Waves', 'Botticelli Spring Ringlets', 'Wolf Cut / Shag'],
    male: ['Bro Flow / Medium Surfer Sweep', 'Curtain Mullet / Mod', 'Tapered Afro Fade', 'Man Bun / Top Knot Undercut'],
    neutral: ['Shoulder-Length Loose Curls', 'Wolf Cut / Shag'],
    volumeBias: 62,
    bangsBias: 14,
  },
  melanesid: {
    female: ['Voluminous Curls / Afro', 'Twin Afro Puffs', 'Tapered Afro Fade', 'Two-Strand Twists / Locs'],
    male: ['Voluminous Curls / Afro', 'Tapered Afro Fade', 'Flat Top Hi-Top Fade', 'Faux Hawk / Burst Fade'],
    neutral: ['Voluminous Curls / Afro', 'Tapered Afro Fade'],
    volumeBias: 76,
    bangsBias: 4,
  },

  // 5. Mongoloid
  polynesid: {
    female: ['Feathered Beach Waves', 'Shoulder-Length Loose Curls', 'ZEPETO Jelly Hippie Perm', 'High Ponytail / Topknot', 'Sleek Long Straight', 'Fishtail Single Braid'],
    male: ['Man Bun / Top Knot Undercut', 'Bro Flow / Medium Surfer Sweep', 'Wet-Look Slicked Waves', 'Faux Hawk / Burst Fade', 'Modern Pompadour'],
    neutral: ['Wet-Look Slicked Waves', 'Shoulder-Length Loose Curls', 'Wolf Cut / Shag'],
    volumeBias: 62,
    bangsBias: 10,
  },
  ainuid: {
    female: ['Feathered Beach Waves', 'Layered Butterfly Cut', 'ZEPETO Air-Bangs Wolf Cut', 'Textured Wavy Bob', 'Wolf Cut / Shag'],
    male: ['Bro Flow / Medium Surfer Sweep', 'Curtain Mullet / Mod', 'ZEPETO Messy Mullet Shag', 'Wolf Cut / Shag', 'Slicked Back Undercut'],
    neutral: ['Wolf Cut / Shag', 'ZEPETO Air-Bangs Wolf Cut', 'Soft Layered Crop'],
    volumeBias: 58,
    bangsBias: 20,
  },
  'south-mongolid': {
    female: ['ZEPETO See-Through Bangs Long', 'ZEPETO Tassel Layered Bob', 'Sleek Long Straight', 'Long Curtained Lob', 'Blunt Chin-Length Bob', 'Half-Up Claw Clip Twist', 'Sleek Low Ponytail'],
    male: ['ZEPETO K-Idol Comma Hair', 'ZEPETO Soft Down-Perm Crop', 'Two-Block Korean Cut', 'Spiky Textured Crop', 'Classic Side Part / Fade', 'K-Pop Curtain Fringe'],
    neutral: ['K-Pop Curtain Fringe', 'ZEPETO Air-Bangs Wolf Cut', 'ZEPETO Wispy Messy Bun', 'Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 50,
    bangsBias: 24,
  },
  sinid: {
    female: ['ZEPETO Tassel Layered Bob', 'ZEPETO See-Through Bangs Long', 'ZEPETO Ribbon Half-Up Waves', 'ZEPETO Fluffy Space Loops', 'ZEPETO Chic Sleek Side-Tuck', 'Hime Cut (Princess)', 'Layered Butterfly Cut', 'Long Curtained Lob'],
    male: ['ZEPETO K-Idol Comma Hair', 'ZEPETO Fluffy Shadow Perm', 'ZEPETO Soft Down-Perm Crop', 'ZEPETO Messy Mullet Shag', 'Two-Block Korean Cut', 'K-Pop Curtain Fringe'],
    neutral: ['ZEPETO Air-Bangs Wolf Cut', 'ZEPETO Wispy Messy Bun', 'K-Pop Curtain Fringe', 'Wolf Cut / Shag', 'Soft Layered Crop'],
    volumeBias: 48,
    bangsBias: 32,
  },
  tungid: {
    female: ['Twin Braids / Pigtails', 'Sleek Long Straight', 'Low Chignon / Sleek Bun', 'Sleek Low Ponytail', 'Fishtail Single Braid'],
    male: ['Classic Businessman Taper', 'Buzzcut / Shaved', 'Man Bun / Top Knot Undercut', 'Slicked Back Undercut'],
    neutral: ['Soft Layered Crop', 'K-Pop Curtain Fringe'],
    volumeBias: 44,
    bangsBias: 14,
  },
  sibirid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Sleek Low Ponytail', 'Low Chignon / Sleek Bun'],
    male: ['Buzzcut / Shaved', 'Classic Businessman Taper', 'French Crop (Textured)', 'Man Bun / Top Knot Undercut'],
    neutral: ['Soft Layered Crop'],
    volumeBias: 44,
    bangsBias: 16,
  },

  // 6. Amerindian
  eskimid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Low Chignon / Sleek Bun', 'Blunt Chin-Length Bob'],
    male: ['Caesar Cut (Micro Fringe)', 'French Crop (Textured)', 'Classic Businessman Taper', 'Buzzcut / Shaved'],
    neutral: ['Soft Layered Crop'],
    volumeBias: 44,
    bangsBias: 24,
  },
  pacifid: {
    female: ['Twin Braids / Pigtails', 'Sleek Long Straight', 'Fishtail Single Braid', 'Sleek Low Ponytail'],
    male: ['Man Bun / Top Knot Undercut', 'Bro Flow / Medium Surfer Sweep', 'Slicked Back Undercut', 'Classic Businessman Taper'],
    neutral: ['Wolf Cut / Shag', 'Soft Layered Crop'],
    volumeBias: 48,
    bangsBias: 12,
  },
  silvid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Sleek Long Straight', 'Sleek Low Ponytail'],
    male: ['Man Bun / Top Knot Undercut', 'Slicked Back Undercut', 'Bro Flow / Medium Surfer Sweep', 'Classic Side Part / Fade'],
    neutral: ['Wolf Cut / Shag', 'Soft Layered Crop'],
    volumeBias: 50,
    bangsBias: 10,
  },
  margid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Sleek Long Straight', 'High Ponytail / Topknot'],
    male: ['Messy Fringe / Edgar Taper', 'Classic Businessman Taper', 'Slicked Back Undercut', 'Caesar Cut (Micro Fringe)'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 48,
    bangsBias: 18,
  },
  centralid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Low Chignon / Sleek Bun', 'Sleek Long Straight'],
    male: ['Messy Fringe / Edgar Taper', 'Classic Side Part / Fade', 'Caesar Cut (Micro Fringe)', 'Slicked Back Undercut'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 50,
    bangsBias: 18,
  },
  amazonid: {
    female: ['Sleek Long Straight', 'Twin Braids / Pigtails', 'Blunt Chin-Length Bob', 'Fishtail Single Braid'],
    male: ['Caesar Cut (Micro Fringe)', 'Bro Flow / Medium Surfer Sweep', 'Man Bun / Top Knot Undercut', 'French Crop (Textured)'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 48,
    bangsBias: 28,
  },
  lagid: {
    female: ['Sleek Long Straight', 'Twin Braids / Pigtails', 'Feathered Beach Waves', 'Low Chignon / Sleek Bun'],
    male: ['Bro Flow / Medium Surfer Sweep', 'French Crop (Textured)', 'Man Bun / Top Knot Undercut', 'Buzzcut / Shaved'],
    neutral: ['Wolf Cut / Shag', 'Soft Layered Crop'],
    volumeBias: 52,
    bangsBias: 18,
  },
  patagonid: {
    female: ['Twin Braids / Pigtails', 'Sleek Long Straight', 'Sleek Low Ponytail', 'Fishtail Single Braid'],
    male: ['Man Bun / Top Knot Undercut', 'Slicked Back Undercut', 'Classic Businessman Taper', 'Bro Flow / Medium Surfer Sweep'],
    neutral: ['Soft Layered Crop', 'Wolf Cut / Shag'],
    volumeBias: 48,
    bangsBias: 12,
  },
  andid: {
    female: ['Twin Braids / Pigtails', 'Fishtail Single Braid', 'Low Chignon / Sleek Bun', 'Sleek Low Ponytail'],
    male: ['Classic Businessman Taper', 'Caesar Cut (Micro Fringe)', 'French Crop (Textured)', 'Slicked Back Undercut'],
    neutral: ['Soft Layered Crop'],
    volumeBias: 46,
    bangsBias: 14,
  },
};

const COILY_POOLS: BranchHairPool = {
  female: ['Voluminous Curls / Afro', 'Goddess Box Braids', 'Twin Afro Puffs', 'Cornrows / Stitch Braids', 'Tapered Afro Fade', 'Two-Strand Twists / Locs'],
  male: ['Tapered Afro Fade', '360 Waves / Low Taper', 'Flat Top Hi-Top Fade', 'Two-Strand Twists / Locs', 'Cornrows / Stitch Braids', 'Voluminous Curls / Afro'],
  neutral: ['Voluminous Curls / Afro', 'Tapered Afro Fade', 'Two-Strand Twists / Locs', 'Cornrows / Stitch Braids'],
  volumeBias: 70,
  bangsBias: 4,
};

const CURLY_POOLS: BranchHairPool = {
  female: ['Botticelli Spring Ringlets', 'Shoulder-Length Loose Curls', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs'],
  male: ['Voluminous Curls / Afro', 'Tapered Afro Fade', 'Textured Quiff / Taper', 'Two-Strand Twists / Locs', 'Faux Hawk / Burst Fade'],
  neutral: ['Shoulder-Length Loose Curls', 'Voluminous Curls / Afro', 'Two-Strand Twists / Locs'],
  volumeBias: 64,
  bangsBias: 8,
};

function sanitizeStyle(candidate: HairstylePreset): HairstylePreset {
  return VALID_HAIRSTYLE_SET.has(candidate) ? candidate : 'Soft Layered Crop';
}

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function resolveCurlCompatiblePool(
  pool: BranchHairPool,
  hairCurl: number,
  branchId: string,
): BranchHairPool {
  if (hairCurl >= 82) {
    // Strictly coiled/afro/braided styles unless branch is already specialized (e.g. khoid/sanid/bambutid/nilotid)
    const alreadyCoily = ['khoid', 'sanid', 'bantuid', 'bambutid', 'congolid', 'sudanid', 'nilotid', 'negritid', 'melanesid'].includes(branchId);
    return alreadyCoily ? pool : COILY_POOLS;
  }
  if (hairCurl >= 60) {
    const naturallyCurlyBranch = ['ethiopid', 'indo-melanid', 'australid', 'melanesid', 'khoid', 'sanid', 'bantuid', 'congolid', 'sudanid', 'nilotid', 'negritid'].includes(branchId);
    return naturallyCurlyBranch ? pool : CURLY_POOLS;
  }
  return pool;
}

export function resolvePhenotypeHairAppearance(
  profile: PhenotypeProfile,
  gender: GenderPresentation,
): ResolvedPhenotypeHairSpec {
  const official = classifyPhenotypeOfficial(profile);
  const basePool = BRANCH_HAIR_POOLS[official.branchId] || BRANCH_HAIR_POOLS.mediterranid;
  const effectivePool = resolveCurlCompatiblePool(basePool, profile.traits.hairCurl, official.branchId);

  const isMasc = gender === 'Masculine' || gender === 'Non-Binary Sharp';
  const isFem = gender === 'Feminine';
  const list = isMasc
    ? effectivePool.male
    : isFem
    ? effectivePool.female
    : effectivePool.neutral;

  const h = hashString(`${profile.id}:${official.branchId}:${gender}`);
  const picked = sanitizeStyle(list[h % list.length]);
  const meta = HAIRSTYLE_CATALOG.find((m) => m.id === picked);
  const baseLen = meta?.defaultLength ?? 48;

  // Modulate slightly per phenotype ID so each phenotype has crisp silhouette personality
  const lenJitter = ((h >> 3) % 9) - 4;
  const volBias = effectivePool.volumeBias ?? (profile.traits.hairCurl > 60 ? 64 : 50);
  const bangsBias = effectivePool.bangsBias ?? 14;

  return {
    hairstyle: picked,
    hairLength: clampPct(baseLen + lenJitter),
    hairVolume: clampPct(volBias + (((h >> 5) % 9) - 4)),
    hairBangs: clampPct(bangsBias + (((h >> 7) % 7) - 3)),
  };
}

export function resolveMixtureHairAppearance(
  entries: MixtureEntry[],
  gender: GenderPresentation,
  blendedHairCurl?: number,
): ResolvedPhenotypeHairSpec {
  const sorted = [...entries]
    .filter((e) => e.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const dominant = sorted
    .map((e) => getPhenotypeById(e.phenotypeId))
    .find((p): p is PhenotypeProfile => Boolean(p));

  if (!dominant) {
    const fallbackPool =
      (blendedHairCurl ?? 24) >= 80
        ? COILY_POOLS
        : (blendedHairCurl ?? 24) >= 58
        ? CURLY_POOLS
        : BRANCH_HAIR_POOLS.mediterranid;
    const picked =
      gender === 'Masculine' || gender === 'Non-Binary Sharp'
        ? fallbackPool.male[0]
        : gender === 'Feminine'
        ? fallbackPool.female[0]
        : fallbackPool.neutral[0];
    const meta = HAIRSTYLE_CATALOG.find((m) => m.id === picked);
    return {
      hairstyle: sanitizeStyle(picked),
      hairLength: meta?.defaultLength ?? 48,
      hairVolume: fallbackPool.volumeBias ?? 52,
      hairBangs: fallbackPool.bangsBias ?? 12,
    };
  }

  // If blended curl exceeds dominant phenotype's curl significantly (e.g. mixed curly+straight or dominant Afro ancestry),
  // compute using effective blended curl so mixed phenotypes render true blended texture.
  const effectiveProfile: PhenotypeProfile =
    typeof blendedHairCurl === 'number'
      ? {
          ...dominant,
          traits: {
            ...dominant.traits,
            hairCurl: Math.round(dominant.traits.hairCurl * 0.4 + blendedHairCurl * 0.6),
          },
        }
      : dominant;

  return resolvePhenotypeHairAppearance(effectiveProfile, gender);
}

export function applyPhenotypeHairToAppearance(
  base: AvatarAppearance,
  spec: ResolvedPhenotypeHairSpec,
): AvatarAppearance {
  return {
    ...base,
    hairstyle: spec.hairstyle,
    hairLength: spec.hairLength,
    hairVolume: spec.hairVolume,
    hairBangs: spec.hairBangs,
  };
}
