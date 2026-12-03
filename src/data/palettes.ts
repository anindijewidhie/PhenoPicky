import type {
  AvatarAppearance,
  BrowShapeOption,
  EarShapeOption,
  EyeShapeOption,
  EyelidShapeOption,
  EyewearOption,
  FaceShapeOption,
  GenderPresentation,
  HairLengthTier,
  HairstyleCategory,
  HairstylePreset,
  LipShapeOption,
  MorphoTraits,
  NoseShapeOption,
  TopCategory,
  TopPreset,
} from '../types/phenopicky';

export const GENDER_OPTIONS: { value: GenderPresentation; label: string }[] = [
  { value: 'Androgynous', label: 'Androgynous / Neutral' },
  { value: 'Feminine', label: 'Feminine' },
  { value: 'Masculine', label: 'Masculine' },
  { value: 'Non-Binary Soft', label: 'Non-Binary (Soft)' },
  { value: 'Non-Binary Sharp', label: 'Non-Binary (Sharp)' },
];

export const HAIR_LENGTH_TIERS: {
  tier: HairLengthTier;
  shortLabel: string;
  value: number;
}[] = [
  { tier: 'Short', shortLabel: 'Short', value: 12 },
  { tier: 'Short Medium', shortLabel: 'Short Med', value: 32 },
  { tier: 'Medium', shortLabel: 'Medium', value: 52 },
  { tier: 'Medium Long', shortLabel: 'Med Long', value: 74 },
  { tier: 'Long', shortLabel: 'Long', value: 96 },
];

export function getHairLengthTier(val: number): HairLengthTier {
  if (val < 22) return 'Short';
  if (val < 42) return 'Short Medium';
  if (val < 64) return 'Medium';
  if (val < 86) return 'Medium Long';
  return 'Long';
}

export interface HairstyleMeta {
  id: HairstylePreset;
  category: HairstyleCategory;
  defaultLength: number;
  counterpart?: HairstylePreset;
}

export const HAIRSTYLE_CATALOG: HairstyleMeta[] = [
  // Women's Hairstyles (26)
  { id: 'ZEPETO See-Through Bangs Long', category: "Women's", defaultLength: 88, counterpart: 'ZEPETO K-Idol Comma Hair' },
  { id: 'ZEPETO Tassel Layered Bob', category: "Women's", defaultLength: 42, counterpart: 'ZEPETO Soft Down-Perm Crop' },
  { id: 'ZEPETO Ribbon Half-Up Waves', category: "Women's", defaultLength: 78, counterpart: 'ZEPETO Fluffy Shadow Perm' },
  { id: 'ZEPETO Jelly Hippie Perm', category: "Women's", defaultLength: 76, counterpart: 'ZEPETO Messy Mullet Shag' },
  { id: 'ZEPETO Chic Sleek Side-Tuck', category: "Women's", defaultLength: 62, counterpart: 'ZEPETO K-Idol Comma Hair' },
  { id: 'ZEPETO Fluffy Space Loops', category: "Women's", defaultLength: 56, counterpart: 'ZEPETO Fluffy Shadow Perm' },
  { id: 'Sleek Long Straight', category: "Women's", defaultLength: 94, counterpart: 'Bro Flow / Medium Surfer Sweep' },
  { id: 'Hime Cut (Princess)', category: "Women's", defaultLength: 88, counterpart: 'Two-Block Korean Cut' },
  { id: 'Layered Butterfly Cut', category: "Women's", defaultLength: 78, counterpart: 'Curtain Mullet / Mod' },
  { id: 'Feathered Beach Waves', category: "Women's", defaultLength: 74, counterpart: 'Bro Flow / Medium Surfer Sweep' },
  { id: 'Hollywood S-Wave Glamour', category: "Women's", defaultLength: 82, counterpart: 'Side-Swept Gentleman Sweep' },
  { id: 'Botticelli Spring Ringlets', category: "Women's", defaultLength: 80, counterpart: 'Textured Quiff / Taper' },
  { id: 'Long Curtained Lob', category: "Women's", defaultLength: 58, counterpart: 'Two-Block Korean Cut' },
  { id: 'Textured Wavy Bob', category: "Women's", defaultLength: 42, counterpart: 'Classic Side Part / Fade' },
  { id: 'Blunt Chin-Length Bob', category: "Women's", defaultLength: 38, counterpart: 'Caesar Cut (Micro Fringe)' },
  { id: 'French Pixie Crop', category: "Women's", defaultLength: 16, counterpart: 'French Crop (Textured)' },
  { id: 'High Ponytail / Topknot', category: "Women's", defaultLength: 76, counterpart: 'Man Bun / Top Knot Undercut' },
  { id: 'Sleek Low Ponytail', category: "Women's", defaultLength: 72, counterpart: 'Slicked Back Undercut' },
  { id: 'Low Chignon / Sleek Bun', category: "Women's", defaultLength: 48, counterpart: 'Classic Businessman Taper' },
  { id: 'Half-Up Claw Clip Twist', category: "Women's", defaultLength: 76, counterpart: 'Executive Comb-Over / Hard Part' },
  { id: 'Space Buns / Half-Up', category: "Women's", defaultLength: 64, counterpart: 'Spiky Textured Crop' },
  { id: 'Crown Milkmaid Braids', category: "Women's", defaultLength: 56, counterpart: 'Ivy League Crew Cut' },
  { id: 'Fishtail Single Braid', category: "Women's", defaultLength: 88, counterpart: 'Man Bun / Top Knot Undercut' },
  { id: 'Twin Braids / Pigtails', category: "Women's", defaultLength: 82, counterpart: 'Messy Fringe / Edgar Taper' },
  { id: 'Goddess Box Braids', category: "Women's", defaultLength: 92, counterpart: 'Two-Strand Twists / Locs' },
  { id: 'Twin Afro Puffs', category: "Women's", defaultLength: 52, counterpart: 'Flat Top Hi-Top Fade' },

  // Men's Hairstyles (24)
  { id: 'ZEPETO K-Idol Comma Hair', category: "Men's", defaultLength: 28, counterpart: 'ZEPETO See-Through Bangs Long' },
  { id: 'ZEPETO Fluffy Shadow Perm', category: "Men's", defaultLength: 32, counterpart: 'ZEPETO Ribbon Half-Up Waves' },
  { id: 'ZEPETO Soft Down-Perm Crop', category: "Men's", defaultLength: 22, counterpart: 'ZEPETO Tassel Layered Bob' },
  { id: 'ZEPETO Messy Mullet Shag', category: "Men's", defaultLength: 50, counterpart: 'ZEPETO Jelly Hippie Perm' },
  { id: 'Classic Side Part / Fade', category: "Men's", defaultLength: 20, counterpart: 'Textured Wavy Bob' },
  { id: 'Executive Comb-Over / Hard Part', category: "Men's", defaultLength: 24, counterpart: 'Sleek Low Ponytail' },
  { id: 'Side-Swept Gentleman Sweep', category: "Men's", defaultLength: 26, counterpart: 'Hollywood S-Wave Glamour' },
  { id: 'Classic Businessman Taper', category: "Men's", defaultLength: 18, counterpart: 'Low Chignon / Sleek Bun' },
  { id: 'Ivy League Crew Cut', category: "Men's", defaultLength: 14, counterpart: 'French Pixie Crop' },
  { id: 'Caesar Cut (Micro Fringe)', category: "Men's", defaultLength: 14, counterpart: 'Blunt Chin-Length Bob' },
  { id: 'French Crop (Textured)', category: "Men's", defaultLength: 18, counterpart: 'French Pixie Crop' },
  { id: 'Spiky Textured Crop', category: "Men's", defaultLength: 20, counterpart: 'Textured Wavy Bob' },
  { id: 'Textured Quiff / Taper', category: "Men's", defaultLength: 26, counterpart: 'Layered Butterfly Cut' },
  { id: 'Modern Pompadour', category: "Men's", defaultLength: 30, counterpart: 'High Ponytail / Topknot' },
  { id: 'Faux Hawk / Burst Fade', category: "Men's", defaultLength: 24, counterpart: 'Space Buns / Half-Up' },
  { id: 'Messy Fringe / Edgar Taper', category: "Men's", defaultLength: 22, counterpart: 'Hime Cut (Princess)' },
  { id: 'Two-Block Korean Cut', category: "Men's", defaultLength: 32, counterpart: 'Long Curtained Lob' },
  { id: 'Curtain Mullet / Mod', category: "Men's", defaultLength: 52, counterpart: 'Feathered Beach Waves' },
  { id: 'Bro Flow / Medium Surfer Sweep', category: "Men's", defaultLength: 48, counterpart: 'Feathered Beach Waves' },
  { id: 'Slicked Back Undercut', category: "Men's", defaultLength: 28, counterpart: 'Sleek Low Ponytail' },
  { id: 'Man Bun / Top Knot Undercut', category: "Men's", defaultLength: 46, counterpart: 'High Ponytail / Topknot' },
  { id: 'Flat Top Hi-Top Fade', category: "Men's", defaultLength: 24, counterpart: 'Twin Afro Puffs' },
  { id: '360 Waves / Low Taper', category: "Men's", defaultLength: 10, counterpart: 'Goddess Box Braids' },
  { id: 'Buzzcut / Shaved', category: "Men's", defaultLength: 6, counterpart: 'French Pixie Crop' },

  // Unisex, Curly, Coily & Braided (12)
  { id: 'ZEPETO Air-Bangs Wolf Cut', category: 'Unisex & Textured', defaultLength: 60 },
  { id: 'ZEPETO Wispy Messy Bun', category: 'Unisex & Textured', defaultLength: 52 },
  { id: 'Soft Layered Crop', category: 'Unisex & Textured', defaultLength: 36 },
  { id: 'K-Pop Curtain Fringe', category: 'Unisex & Textured', defaultLength: 44 },
  { id: 'Wolf Cut / Shag', category: 'Unisex & Textured', defaultLength: 62 },
  { id: 'Shoulder-Length Loose Curls', category: 'Unisex & Textured', defaultLength: 56 },
  { id: 'Voluminous Curls / Afro', category: 'Unisex & Textured', defaultLength: 52 },
  { id: 'Tapered Afro Fade', category: 'Unisex & Textured', defaultLength: 24 },
  { id: 'Two-Strand Twists / Locs', category: 'Unisex & Textured', defaultLength: 72 },
  { id: 'Cornrows / Stitch Braids', category: 'Unisex & Textured', defaultLength: 66 },
  { id: 'Half-Shaved Side Undercut', category: 'Unisex & Textured', defaultLength: 58 },
  { id: 'Wet-Look Slicked Waves', category: 'Unisex & Textured', defaultLength: 46 },
];

export const HAIRSTYLE_OPTIONS: HairstylePreset[] = HAIRSTYLE_CATALOG.map((h) => h.id);

export function resolveGenderPairHairstyle(
  hairstyle: HairstylePreset,
  targetGender: GenderPresentation,
): HairstylePreset {
  const meta = HAIRSTYLE_CATALOG.find((h) => h.id === hairstyle);
  if (!meta) return hairstyle;
  if (targetGender === 'Masculine' && meta.category === "Women's") {
    return meta.counterpart || 'Classic Side Part / Fade';
  }
  if (targetGender === 'Feminine' && meta.category === "Men's") {
    return meta.counterpart || 'Feathered Beach Waves';
  }
  return hairstyle;
}

export interface TopMeta {
  id: TopPreset;
  category: TopCategory;
  counterpart?: TopPreset;
}

export const TOP_CATALOG: TopMeta[] = [
  // Women's Tops (8)
  { id: 'Striped Tee + Draped Sweater', category: "Women's", counterpart: 'Collared Polo Shirt' },
  { id: 'Scoop Neck Blouse', category: "Women's", counterpart: 'Henley Three-Button Tee' },
  { id: 'Sweetheart Knit Top', category: "Women's", counterpart: 'V-Neck Sweater' },
  { id: 'Off-Shoulder Ribbed Top', category: "Women's", counterpart: 'Classic Crewneck Tee' },
  { id: 'Peter Pan Collar Blouse', category: "Women's", counterpart: 'Classic Button-Down Shirt' },
  { id: 'Square-Neck Puffed Top', category: "Women's", counterpart: 'Structured Blazer + Tee' },
  { id: 'Cropped Tank + Cardigan', category: "Women's", counterpart: 'Open Cardigan + Inner Tee' },
  { id: 'Silk Halter Top', category: "Women's", counterpart: 'Athletic Tank / Singlet' },

  // Men's Tops (8)
  { id: 'Classic Button-Down Shirt', category: "Men's", counterpart: 'Peter Pan Collar Blouse' },
  { id: 'Structured Blazer + Tee', category: "Men's", counterpart: 'Square-Neck Puffed Top' },
  { id: 'Varsity Bomber Jacket', category: "Men's", counterpart: 'Cropped Tank + Cardigan' },
  { id: 'Henley Three-Button Tee', category: "Men's", counterpart: 'Scoop Neck Blouse' },
  { id: 'Mandarin Collar Tunic', category: "Men's", counterpart: 'Scoop Neck Blouse' },
  { id: 'Denim Collar Shirt', category: "Men's", counterpart: 'Peter Pan Collar Blouse' },
  { id: 'Athletic Tank / Singlet', category: "Men's", counterpart: 'Silk Halter Top' },
  { id: 'Quarter-Zip Pullover', category: "Men's", counterpart: 'Sweetheart Knit Top' },

  // Unisex Tops (8)
  { id: 'Classic Crewneck Tee', category: 'Unisex' },
  { id: 'Striped Breton Tee', category: 'Unisex' },
  { id: 'Pullover Hoodie', category: 'Unisex' },
  { id: 'V-Neck Sweater', category: 'Unisex' },
  { id: 'Cosy Turtleneck', category: 'Unisex' },
  { id: 'Collared Polo Shirt', category: 'Unisex' },
  { id: 'Zip Track Jacket', category: 'Unisex' },
  { id: 'Open Cardigan + Inner Tee', category: 'Unisex' },
];

export const TOP_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Hot Pink', hex: '#ec4899' },
  { name: 'Blush', hex: '#f472b6' },
  { name: 'Coral', hex: '#fb7185' },
  { name: 'Tangerine', hex: '#f97316' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Sunburst', hex: '#eab308' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Forest', hex: '#15803d' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Navy', hex: '#1e3a8a' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Plum', hex: '#9333ea' },
  { name: 'Burgundy', hex: '#7f1d1d' },
  { name: 'Espresso', hex: '#5c3a21' },
  { name: 'Camel', hex: '#c29b6c' },
  { name: 'Ivory', hex: '#f5f5f4' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Slate', hex: '#64748b' },
  { name: 'Charcoal', hex: '#27272a' },
  { name: 'Jet Black', hex: '#111115' },
];

export function resolveGenderPairTop(
  topStyle: TopPreset | undefined,
  targetGender: GenderPresentation,
): TopPreset {
  const safeStyle = topStyle || 'Striped Tee + Draped Sweater';
  const meta = TOP_CATALOG.find((t) => t.id === safeStyle);
  if (!meta) return safeStyle;
  if (targetGender === 'Masculine' && meta.category === "Women's") {
    return meta.counterpart || 'Collared Polo Shirt';
  }
  if (targetGender === 'Feminine' && meta.category === "Men's") {
    return meta.counterpart || 'Striped Tee + Draped Sweater';
  }
  return safeStyle;
}

export const FACE_SHAPE_OPTIONS: FaceShapeOption[] = [
  'Auto',
  'Oval',
  'Round',
  'Square',
  'Heart / V-Line',
  'Diamond',
  'Oblong',
];

export const EAR_SHAPE_OPTIONS: EarShapeOption[] = [
  'Standard',
  'Small / Compact',
  'Elongated',
  'Prominent / Flared',
  'Pointed / Elfin',
];

export const BROW_SHAPE_OPTIONS: BrowShapeOption[] = [
  'Natural Soft',
  'Straight Korean',
  'High Arched',
  'Thick / Bushy',
  'Thin / Tapered',
  'Angled Sharp',
];

export const EYE_SHAPE_OPTIONS: EyeShapeOption[] = [
  'Almond',
  'Round / Doe',
  'Upturned / Fox',
  'Downturned / Puppy',
  'Deep-Set Narrow',
];

export const EYELID_SHAPE_OPTIONS: EyelidShapeOption[] = [
  'Auto',
  'Parallel Double',
  'Tapered Double',
  'Monolid / Epicanthic',
  'Hooded',
];

export const NOSE_SHAPE_OPTIONS: NoseShapeOption[] = [
  'Auto',
  'Straight / Grecian',
  'Button / Upturned',
  'Aquiline / Roman',
  'Broad / Platyrrhine',
  'Refined Narrow',
];

export const LIP_SHAPE_OPTIONS: LipShapeOption[] = [
  'Balanced Natural',
  "Cupid's Bow",
  'Full / Plump',
  'Heart / Pouty',
  'Thin / Subtle',
  'Wide Smile',
];

export const EYEWEAR_OPTIONS: EyewearOption[] = [
  'None',
  'Thin Wire Glasses',
  'Round Metal Glasses',
  'Classic Acetate Glasses',
];

export const MAC_SKIN_DEPTH_LIST: { code: string; label: string }[] = [
  { code: 'auto', label: 'Auto (From Phenotype Mix)' },
  { code: '01', label: '01 - 00 (Porcelain)' },
  { code: '02', label: '02 - 05 (Ivory)' },
  { code: '03', label: '03 - 10 (Fair)' },
  { code: '04', label: '04 - 15 (Light)' },
  { code: '05', label: '05 - 20 (Light Medium)' },
  { code: '06', label: '06 - 25 (Medium Light)' },
  { code: '07', label: '07 - 30 (Medium)' },
  { code: '08', label: '08 - 35 (Medium Tan)' },
  { code: '09', label: '09 - 40 (Tan)' },
  { code: '10', label: '10 - 45 (Medium Deep)' },
  { code: '11', label: '11 - 50 (Deep Tan)' },
  { code: '12', label: '12 - 55 (Rich Deep)' },
  { code: '13', label: '13 - 60 (Deep)' },
  { code: '14', label: '14 - 65 (Very Deep)' },
  { code: '15', label: '15 - 70 (Ebony Deep)' },
];

export const SKIN_UNDERTONE_LIST = [
  'Warm',
  'Neutral Warm',
  'Neutral',
  'Neutral Cool',
  'Cool',
  'Cool Olive',
  'Neutral Olive',
  'Warm Olive',
];

export const MAC_SKIN_DEPTHS: Record<string, { r: number; g: number; b: number }> = {
  '01': { r: 249, g: 229, b: 214 },
  '02': { r: 245, g: 221, b: 202 },
  '03': { r: 241, g: 212, b: 189 },
  '04': { r: 235, g: 201, b: 174 },
  '05': { r: 228, g: 189, b: 158 },
  '06': { r: 219, g: 176, b: 141 },
  '07': { r: 209, g: 162, b: 124 },
  '08': { r: 196, g: 147, b: 108 },
  '09': { r: 182, g: 132, b: 94 },
  '10': { r: 164, g: 114, b: 78 },
  '11': { r: 143, g: 96, b: 64 },
  '12': { r: 121, g: 78, b: 51 },
  '13': { r: 99, g: 61, b: 40 },
  '14': { r: 79, g: 47, b: 31 },
  '15': { r: 60, g: 35, b: 23 },
};

export const SKIN_UNDERTONE_SHIFTS: Record<string, { r: number; g: number; b: number }> = {
  Warm: { r: 8, g: 4, b: -10 },
  'Neutral Warm': { r: 4, g: 2, b: -5 },
  Neutral: { r: 0, g: 0, b: 0 },
  'Neutral Cool': { r: 4, g: -3, b: 5 },
  Cool: { r: 8, g: -6, b: 10 },
  'Cool Olive': { r: -4, g: 5, b: 4 },
  'Neutral Olive': { r: -3, g: 6, b: -3 },
  'Warm Olive': { r: 2, g: 7, b: -9 },
};

export const HAIR_BASE_COLORS: Record<string, { r: number; g: number; b: number }> = {
  'Black - Jet': { r: 16, g: 15, b: 17 },
  'Black - Soft': { r: 34, g: 30, b: 29 },
  'Brown - Deep': { r: 48, g: 33, b: 26 },
  'Brown - Dark': { r: 68, g: 46, b: 34 },
  'Brown - Medium Dark': { r: 92, g: 63, b: 45 },
  'Brown - Medium': { r: 118, g: 83, b: 58 },
  'Brown - Light Medium': { r: 144, g: 104, b: 73 },
  'Brown - Light': { r: 168, g: 126, b: 89 },
  'Red - Deep': { r: 92, g: 32, b: 24 },
  'Red - Dark': { r: 122, g: 44, b: 30 },
  'Red - Medium Dark': { r: 152, g: 58, b: 36 },
  'Red - Medium': { r: 180, g: 76, b: 44 },
  'Red - Light Medium': { r: 202, g: 98, b: 58 },
  'Red - Light': { r: 219, g: 122, b: 78 },
  'Blonde - Dark': { r: 164, g: 132, b: 88 },
  'Blonde - Medium Dark': { r: 188, g: 154, b: 104 },
  'Blonde - Medium': { r: 208, g: 176, b: 122 },
  'Blonde - Light Medium': { r: 224, g: 196, b: 142 },
  'Blonde - Light': { r: 236, g: 214, b: 164 },
  'Blonde - Pale': { r: 245, g: 230, b: 192 },
  'Gray - Salt & Pepper': { r: 120, g: 124, b: 132 },
  'Gray - Silver': { r: 206, g: 211, b: 218 },
};

export const EYE_BASE_COLORS: Record<string, { r: number; g: number; b: number }> = {
  Black: { r: 22, g: 18, b: 18 },
  'Brown - Dark': { r: 46, g: 29, b: 20 },
  'Brown - Medium Dark': { r: 74, g: 46, b: 30 },
  'Brown - Medium': { r: 106, g: 68, b: 42 },
  'Brown - Light Medium': { r: 136, g: 90, b: 52 },
  'Brown - Light': { r: 164, g: 114, b: 66 },
  'Green - Dark': { r: 44, g: 76, b: 54 },
  'Green - Medium Dark': { r: 62, g: 104, b: 74 },
  'Green - Medium': { r: 84, g: 132, b: 94 },
  'Green - Light Medium': { r: 112, g: 160, b: 118 },
  'Green - Light': { r: 142, g: 186, b: 146 },
  'Hazel - Dark': { r: 82, g: 68, b: 38 },
  'Hazel - Medium Dark': { r: 106, g: 88, b: 48 },
  'Hazel - Medium': { r: 130, g: 110, b: 60 },
  'Hazel - Light Medium': { r: 154, g: 134, b: 78 },
  'Hazel - Light': { r: 176, g: 156, b: 98 },
  'Blue - Dark': { r: 38, g: 68, b: 112 },
  'Blue - Medium Dark': { r: 54, g: 94, b: 146 },
  'Blue - Medium': { r: 74, g: 124, b: 178 },
  'Blue - Light Medium': { r: 104, g: 154, b: 204 },
  'Blue - Light': { r: 138, g: 184, b: 224 },
  'Gray - Dark': { r: 68, g: 76, b: 82 },
  'Gray - Medium Dark': { r: 94, g: 104, b: 110 },
  'Gray - Medium': { r: 122, g: 132, b: 138 },
  'Gray - Light Medium': { r: 152, g: 162, b: 168 },
  'Gray - Light': { r: 180, g: 190, b: 196 },
  Violet: { r: 114, g: 84, b: 158 },
  Amber: { r: 196, g: 132, b: 42 },
};

export const LIP_BASE_COLORS: Record<string, { r: number; g: number; b: number }> = {
  'Red - Dark': { r: 122, g: 24, b: 32 },
  'Red - Medium Dark': { r: 154, g: 34, b: 44 },
  'Red - Medium': { r: 186, g: 46, b: 56 },
  'Red - Light Medium': { r: 210, g: 68, b: 76 },
  'Red - Light': { r: 228, g: 94, b: 100 },
  'Pink - Dark': { r: 156, g: 64, b: 88 },
  'Pink - Medium Dark': { r: 184, g: 84, b: 110 },
  'Pink - Medium': { r: 212, g: 108, b: 134 },
  'Pink - Light Medium': { r: 230, g: 136, b: 160 },
  'Pink - Light': { r: 242, g: 166, b: 186 },
  'Purple - Dark': { r: 94, g: 36, b: 76 },
  'Purple - Medium Dark': { r: 124, g: 52, b: 102 },
  'Purple - Medium': { r: 154, g: 72, b: 128 },
  'Purple - Light Medium': { r: 180, g: 98, b: 154 },
  'Purple - Light': { r: 204, g: 128, b: 180 },
  'Orange - Dark': { r: 168, g: 66, b: 32 },
  'Orange - Medium Dark': { r: 196, g: 84, b: 44 },
  'Orange - Medium': { r: 222, g: 106, b: 58 },
  'Orange - Light Medium': { r: 236, g: 132, b: 82 },
  'Orange - Light': { r: 246, g: 158, b: 110 },
  'Brown - Dark': { r: 98, g: 54, b: 44 },
  'Brown - Medium Dark': { r: 126, g: 72, b: 58 },
  'Brown - Medium': { r: 154, g: 92, b: 76 },
  'Brown - Light Medium': { r: 178, g: 116, b: 98 },
  'Brown - Light': { r: 198, g: 140, b: 122 },
  'Nude - Dark': { r: 146, g: 96, b: 84 },
  'Nude - Medium Dark': { r: 172, g: 118, b: 104 },
  'Nude - Medium': { r: 196, g: 142, b: 128 },
  'Nude - Light Medium': { r: 214, g: 164, b: 150 },
  'Nude - Light': { r: 228, g: 184, b: 172 },
};

export const GENERAL_UNDERTONE_SHIFTS: Record<string, { r: number; g: number; b: number }> = {
  Warm: { r: 10, g: 5, b: -12 },
  Neutral: { r: 0, g: 0, b: 0 },
  Cool: { r: -6, g: -2, b: 12 },
};

export const DEFAULT_APPEARANCE: AvatarAppearance = {
  gender: 'Feminine',
  hairstyle: 'Feathered Beach Waves',
  hairLength: 84,
  hairVolume: 48,
  hairBangs: 10,
  topStyle: 'Striped Tee + Draped Sweater',
  topColor: '#2563eb',
  topAccentColor: '#ec4899',
  faceShape: 'Auto',
  earShape: 'Standard',
  browShape: 'Natural Soft',
  eyeShape: 'Almond',
  eyelidShape: 'Auto',
  noseShape: 'Auto',
  lipShape: 'Full / Plump',
  eyewear: 'None',
  skinDepth: 'auto',
  skinUndertone: 'Neutral',
  hairPreset: 'auto',
  hairUndertone: 'Neutral',
  eyePreset: 'auto',
  eyeUndertone: 'Neutral',
  lipPreset: 'auto',
  lipUndertone: 'Neutral',
};

function clampByte(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v)));
}

export function parseCssColorToRgb(colorStr: string): { r: number; g: number; b: number } {
  if (!colorStr) return { r: 215, g: 170, b: 140 };
  if (colorStr.startsWith('#')) {
    const clean = colorStr.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return { r: 215, g: 170, b: 140 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }
  const nums = colorStr.match(/\d+/g);
  if (nums && nums.length >= 3) {
    return { r: parseInt(nums[0], 10), g: parseInt(nums[1], 10), b: parseInt(nums[2], 10) };
  }
  return { r: 215, g: 170, b: 140 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function shiftRgbToHex(
  rgb: { r: number; g: number; b: number },
  shift: { r: number; g: number; b: number },
): string {
  return rgbToHex(rgb.r + shift.r, rgb.g + shift.g, rgb.b + shift.b);
}

export function shadeHexColor(colorStr: string, percent: number): string {
  const rgb = parseCssColorToRgb(colorStr);
  const amt = Math.round(2.55 * percent);
  return rgbToHex(rgb.r + amt, rgb.g + amt, rgb.b + amt);
}

export function resolveAppearancePalette(
  autoColors: { skinHex: string; hairHex: string; eyeHex: string },
  appearance: AvatarAppearance,
): { skinHex: string; hairHex: string; eyeHex: string; lipHex: string } {
  const skinShift = SKIN_UNDERTONE_SHIFTS[appearance.skinUndertone] || SKIN_UNDERTONE_SHIFTS.Neutral;
  let skinHex = autoColors.skinHex;
  if (appearance.skinDepth !== 'auto' && MAC_SKIN_DEPTHS[appearance.skinDepth]) {
    skinHex = shiftRgbToHex(MAC_SKIN_DEPTHS[appearance.skinDepth], skinShift);
  } else if (appearance.skinUndertone !== 'Neutral') {
    skinHex = shiftRgbToHex(parseCssColorToRgb(autoColors.skinHex), skinShift);
  }

  const hairShift = GENERAL_UNDERTONE_SHIFTS[appearance.hairUndertone] || GENERAL_UNDERTONE_SHIFTS.Neutral;
  let hairHex = autoColors.hairHex;
  if (appearance.hairPreset !== 'auto' && HAIR_BASE_COLORS[appearance.hairPreset]) {
    hairHex = shiftRgbToHex(HAIR_BASE_COLORS[appearance.hairPreset], hairShift);
  } else if (appearance.hairUndertone !== 'Neutral') {
    hairHex = shiftRgbToHex(parseCssColorToRgb(autoColors.hairHex), hairShift);
  }

  const effectiveEyeUnder = appearance.eyePreset === 'Amber' ? 'Warm' : appearance.eyeUndertone;
  const eyeShift = GENERAL_UNDERTONE_SHIFTS[effectiveEyeUnder] || GENERAL_UNDERTONE_SHIFTS.Neutral;
  let eyeHex = autoColors.eyeHex;
  if (appearance.eyePreset !== 'auto' && EYE_BASE_COLORS[appearance.eyePreset]) {
    eyeHex = shiftRgbToHex(EYE_BASE_COLORS[appearance.eyePreset], eyeShift);
  } else if (effectiveEyeUnder !== 'Neutral') {
    eyeHex = shiftRgbToHex(parseCssColorToRgb(autoColors.eyeHex), eyeShift);
  }

  const effectiveLipUnder = appearance.lipPreset.startsWith('Orange') ? 'Warm' : appearance.lipUndertone;
  const lipShift = GENERAL_UNDERTONE_SHIFTS[effectiveLipUnder] || GENERAL_UNDERTONE_SHIFTS.Neutral;
  let lipHex = '#c34e52';
  if (appearance.lipPreset !== 'auto' && LIP_BASE_COLORS[appearance.lipPreset]) {
    lipHex = shiftRgbToHex(LIP_BASE_COLORS[appearance.lipPreset], lipShift);
  } else {
    const sRgb = parseCssColorToRgb(skinHex);
    const lum = (sRgb.r * 0.299 + sRgb.g * 0.587 + sRgb.b * 0.114) / 255;
    if (lum < 0.42) {
      // Rich plum-terracotta natural lip for deep skin tones
      lipHex = shiftRgbToHex(
        {
          r: Math.min(255, Math.round(sRgb.r * 1.18 + 24)),
          g: Math.max(18, Math.round(sRgb.g * 0.82 + 6)),
          b: Math.max(20, Math.round(sRgb.b * 0.9 + 12)),
        },
        lipShift,
      );
    } else if (lum < 0.68) {
      // Warm mauve-nude natural lip for olive, golden, and tan skin tones
      lipHex = shiftRgbToHex(
        {
          r: Math.min(255, Math.round(sRgb.r * 0.92 + 16)),
          g: Math.max(28, Math.round(sRgb.g * 0.72 + 4)),
          b: Math.max(32, Math.round(sRgb.b * 0.84 + 6)),
        },
        lipShift,
      );
    } else {
      // Soft rose-pink natural lip for fair and porcelain skin tones
      lipHex = shiftRgbToHex(
        {
          r: Math.min(255, Math.round(sRgb.r * 0.88 + 14)),
          g: Math.max(40, Math.round(sRgb.g * 0.62)),
          b: Math.max(46, Math.round(sRgb.b * 0.68)),
        },
        lipShift,
      );
    }
  }

  return { skinHex, hairHex, eyeHex, lipHex };
}

export const ZEPETO_ALLOWED_FACE_SHAPES: FaceShapeOption[] = [
  'Auto',
  'Oval',
  'Round',
  'Heart / V-Line',
  'Diamond',
];

export const ZEPETO_MODE_CONSTRAINTS_SUMMARY = [
  'Balanced 3D craniofacial aspect & tapered V-oval jaw bounds',
  'Phenotype-locked eyelids, bridge & alar proportions',
  'Luminous 3D subsurface skin, silk hair & satin lip mapping',
] as const;

export function applyZepetoFeatureConstraints(
  appearance: AvatarAppearance,
  traits?: Partial<MorphoTraits>,
  options?: { resetMorphsToAuto?: boolean },
): AvatarAppearance {
  const isMasc = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';
  const resetAuto = Boolean(options?.resetMorphsToAuto);

  const faceShape: FaceShapeOption = resetAuto
    ? 'Auto'
    : ZEPETO_ALLOWED_FACE_SHAPES.includes(appearance.faceShape)
    ? appearance.faceShape
    : 'Auto';

  const earShape: EarShapeOption =
    appearance.earShape === 'Prominent / Flared' ||
    appearance.earShape === 'Elongated' ||
    appearance.earShape === 'Pointed / Elfin'
      ? isMasc
        ? 'Standard'
        : 'Small / Compact'
      : appearance.earShape;

  const browRidge = traits?.browRidge ?? 50;
  const browShape: BrowShapeOption =
    appearance.browShape === 'Angled Sharp' || appearance.browShape === 'Thin / Tapered'
      ? isMasc && browRidge >= 60
        ? 'Thick / Bushy'
        : 'Natural Soft'
      : appearance.browShape;

  const canthalTilt = traits?.canthalTilt ?? 50;
  const eyeAperture = traits?.eyeAperture ?? 50;
  const eyeShape: EyeShapeOption =
    resetAuto || appearance.eyeShape === 'Deep-Set Narrow'
      ? canthalTilt >= 58
        ? 'Upturned / Fox'
        : eyeAperture >= 68
        ? 'Round / Doe'
        : 'Almond'
      : appearance.eyeShape;

  const eyelidShape: EyelidShapeOption = 'Auto';
  const noseShape: NoseShapeOption =
    resetAuto ||
    appearance.noseShape === 'Aquiline / Roman' ||
    appearance.noseShape === 'Broad / Platyrrhine'
      ? 'Auto'
      : appearance.noseShape;

  const lipFullness = traits?.lipFullness ?? 50;
  const lipShape: LipShapeOption =
    resetAuto || appearance.lipShape === 'Thin / Subtle' || appearance.lipShape === 'Wide Smile'
      ? lipFullness >= 64
        ? 'Full / Plump'
        : 'Balanced Natural'
      : appearance.lipShape;

  return {
    ...appearance,
    faceShape,
    earShape,
    browShape,
    eyeShape,
    eyelidShape,
    noseShape,
    lipShape,
    hairVolume: Math.min(72, Math.max(38, appearance.hairVolume)),
    hairBangs: Math.min(68, Math.max(0, appearance.hairBangs)),
  };
}

export function resolveZepetoPaletteColors(
  palette: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string },
  appearance: AvatarAppearance,
): { skinHex: string; hairHex: string; eyeHex: string; lipHex: string } {
  const s = parseCssColorToRgb(palette.skinHex);
  const sLum = (s.r * 0.299 + s.g * 0.587 + s.b * 0.114) / 255;

  // ZEPETO 3D studio skin mapping: warm clay subsurface sheen without altering phenotype melanin depth
  const warmLift = sLum < 0.35 ? 6 : sLum < 0.65 ? 5 : 3;
  const skinRgb = {
    r: clampByte(Math.max(54, s.r + warmLift)),
    g: clampByte(Math.max(34, s.g + (sLum < 0.4 ? 3 : 1))),
    b: clampByte(Math.max(24, s.b - (sLum > 0.65 ? 2 : 0))),
  };
  const skinHex = rgbToHex(skinRgb.r, skinRgb.g, skinRgb.b);

  // ZEPETO hair mapping: preserve dark depth while avoiding flat #000 void so specular silk arcs read cleanly
  const h = parseCssColorToRgb(palette.hairHex);
  const hLum = (h.r * 0.299 + h.g * 0.587 + h.b * 0.114) / 255;
  const hairHex =
    hLum < 0.14
      ? rgbToHex(Math.max(26, h.r + 8), Math.max(22, h.g + 6), Math.max(23, h.b + 6))
      : rgbToHex(Math.min(248, h.r + 4), Math.min(244, h.g + 3), h.b);

  // ZEPETO iris mapping: boost jewel clarity and prevent muddy dark irises
  const e = parseCssColorToRgb(palette.eyeHex);
  const eAvg = (e.r + e.g + e.b) / 3;
  const eyeSatBoost = 1.14;
  const eyeLift = eAvg < 60 ? 10 : 4;
  const eyeHex = rgbToHex(
    eAvg + (e.r - eAvg) * eyeSatBoost + eyeLift,
    eAvg + (e.g - eAvg) * eyeSatBoost + eyeLift * 0.85,
    eAvg + (e.b - eAvg) * eyeSatBoost + eyeLift * 0.75,
  );

  // ZEPETO lip mapping: harmonized satin rose/berry for Feminine/Soft vs natural warm-rose matte for Masculine
  let lipHex = palette.lipHex;
  if (appearance.lipPreset === 'auto') {
    const base = parseCssColorToRgb(palette.lipHex);
    const isFem = appearance.gender === 'Feminine' || appearance.gender === 'Non-Binary Soft';
    const isMasc = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';
    if (isFem) {
      const target =
        sLum < 0.38
          ? { r: 158, g: 52, b: 68 }
          : sLum < 0.65
          ? { r: 192, g: 56, b: 74 }
          : { r: 210, g: 72, b: 88 };
      const mix = 0.56;
      lipHex = rgbToHex(
        base.r * (1 - mix) + target.r * mix,
        base.g * (1 - mix) + target.g * mix,
        base.b * (1 - mix) + target.b * mix,
      );
    } else if (isMasc) {
      lipHex = rgbToHex(
        Math.min(255, base.r * 0.96 + 8),
        base.g * 0.95 + 2,
        base.b * 0.94 + 2,
      );
    }
  }

  return { skinHex, hairHex, eyeHex, lipHex };
}

export function resolveAppearancePaletteWithZepeto(
  autoColors: { skinHex: string; hairHex: string; eyeHex: string },
  appearance: AvatarAppearance,
  zepetoMode = false,
): { skinHex: string; hairHex: string; eyeHex: string; lipHex: string } {
  const base = resolveAppearancePalette(autoColors, appearance);
  return zepetoMode ? resolveZepetoPaletteColors(base, appearance) : base;
}
