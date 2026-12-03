export type MacroRegion =
  | 'Europe'
  | 'West & Central Asia'
  | 'North Africa & Horn'
  | 'South Asia'
  | 'East & Southeast Asia'
  | 'Sub-Saharan Africa'
  | 'Americas'
  | 'Oceania';

export type OfficialTaxon =
  | 'Nordid'
  | 'Cromagnid & Alpinid'
  | 'Dinarid & Armenoid'
  | 'Mediterranid'
  | 'Orientalid'
  | 'Osteuropid & Uralid'
  | 'Sibirid & Tungid'
  | 'Turanid'
  | 'Indid & Veddoid'
  | 'Sinid'
  | 'Palaungid & Malayid'
  | 'Ainuid & Paleo-Siberian'
  | 'Ethiopid'
  | 'Sudanid & Nilotid'
  | 'Congolid & Kafrid (Bantuid)'
  | 'Bambutid & Khoisanid'
  | 'Eskimid & North Amerind'
  | 'Central & South Amerind'
  | 'Polynesid & Micronesid'
  | 'Melanesid, Negritid & Australid';

export type DrawingStyle =
  | 'zepeto'
  | 'atelier'
  | 'anime'
  | 'manhwa'
  | 'manhua'
  | 'comic'
  | 'disney'
  | 'cartoonNetwork'
  | 'nickelodeon'
  | 'indie'
  | 'chibi';

export type ViewAngle =
  | 'dual'
  | 'front'
  | 'threeQuarter'
  | 'threeQuarterRight'
  | 'profile'
  | 'profileRight';

export type AppSection = 'scanner' | 'atlas' | 'mixer' | 'studio';

export interface MorphoTraits {
  cephalicIndex: number;
  facialWidth: number;
  jawAngularity: number;
  chinProjection: number;
  cheekboneProminence: number;
  browRidge: number;
  eyeAperture: number;
  canthalTilt: number;
  epicanthicFold: number;
  interocularDistance: number;
  nasalBridgeHeight: number;
  nasalBridgeCurve: number;
  nasalWidth: number;
  nasalTipTilt: number;
  lipFullness: number;
  prognathism: number;
  hairCurl: number;
  skinToneIndex: number;
}

export type GenderPresentation =
  | 'Androgynous'
  | 'Feminine'
  | 'Masculine'
  | 'Non-Binary Soft'
  | 'Non-Binary Sharp';

export type HairLengthTier =
  | 'Short'
  | 'Short Medium'
  | 'Medium'
  | 'Medium Long'
  | 'Long';

export type HairstyleCategory = "Women's" | "Men's" | 'Unisex & Textured';

export type HairstylePreset =
  // Women's Hairstyles (26)
  | 'ZEPETO See-Through Bangs Long'
  | 'ZEPETO Tassel Layered Bob'
  | 'ZEPETO Ribbon Half-Up Waves'
  | 'ZEPETO Jelly Hippie Perm'
  | 'ZEPETO Chic Sleek Side-Tuck'
  | 'ZEPETO Fluffy Space Loops'
  | 'Sleek Long Straight'
  | 'Hime Cut (Princess)'
  | 'Layered Butterfly Cut'
  | 'Feathered Beach Waves'
  | 'Hollywood S-Wave Glamour'
  | 'Botticelli Spring Ringlets'
  | 'Long Curtained Lob'
  | 'Textured Wavy Bob'
  | 'Blunt Chin-Length Bob'
  | 'French Pixie Crop'
  | 'High Ponytail / Topknot'
  | 'Sleek Low Ponytail'
  | 'Low Chignon / Sleek Bun'
  | 'Half-Up Claw Clip Twist'
  | 'Space Buns / Half-Up'
  | 'Crown Milkmaid Braids'
  | 'Fishtail Single Braid'
  | 'Twin Braids / Pigtails'
  | 'Goddess Box Braids'
  | 'Twin Afro Puffs'
  // Men's Hairstyles (24)
  | 'ZEPETO K-Idol Comma Hair'
  | 'ZEPETO Fluffy Shadow Perm'
  | 'ZEPETO Soft Down-Perm Crop'
  | 'ZEPETO Messy Mullet Shag'
  | 'Classic Side Part / Fade'
  | 'Executive Comb-Over / Hard Part'
  | 'Side-Swept Gentleman Sweep'
  | 'Classic Businessman Taper'
  | 'Ivy League Crew Cut'
  | 'Caesar Cut (Micro Fringe)'
  | 'French Crop (Textured)'
  | 'Spiky Textured Crop'
  | 'Textured Quiff / Taper'
  | 'Modern Pompadour'
  | 'Faux Hawk / Burst Fade'
  | 'Messy Fringe / Edgar Taper'
  | 'Two-Block Korean Cut'
  | 'Curtain Mullet / Mod'
  | 'Bro Flow / Medium Surfer Sweep'
  | 'Slicked Back Undercut'
  | 'Man Bun / Top Knot Undercut'
  | 'Flat Top Hi-Top Fade'
  | '360 Waves / Low Taper'
  | 'Buzzcut / Shaved'
  // Unisex, Curly, Coily & Braided (12)
  | 'ZEPETO Air-Bangs Wolf Cut'
  | 'ZEPETO Wispy Messy Bun'
  | 'Soft Layered Crop'
  | 'K-Pop Curtain Fringe'
  | 'Wolf Cut / Shag'
  | 'Shoulder-Length Loose Curls'
  | 'Voluminous Curls / Afro'
  | 'Tapered Afro Fade'
  | 'Two-Strand Twists / Locs'
  | 'Cornrows / Stitch Braids'
  | 'Half-Shaved Side Undercut'
  | 'Wet-Look Slicked Waves';

export type FaceShapeOption =
  | 'Auto'
  | 'Oval'
  | 'Round'
  | 'Square'
  | 'Heart / V-Line'
  | 'Diamond'
  | 'Oblong';

export type EarShapeOption =
  | 'Standard'
  | 'Small / Compact'
  | 'Elongated'
  | 'Prominent / Flared'
  | 'Pointed / Elfin';

export type BrowShapeOption =
  | 'Natural Soft'
  | 'Straight Korean'
  | 'High Arched'
  | 'Thick / Bushy'
  | 'Thin / Tapered'
  | 'Angled Sharp';

export type EyeShapeOption =
  | 'Almond'
  | 'Round / Doe'
  | 'Upturned / Fox'
  | 'Downturned / Puppy'
  | 'Deep-Set Narrow';

export type EyelidShapeOption =
  | 'Auto'
  | 'Parallel Double'
  | 'Tapered Double'
  | 'Monolid / Epicanthic'
  | 'Hooded';

export type NoseShapeOption =
  | 'Auto'
  | 'Straight / Grecian'
  | 'Button / Upturned'
  | 'Aquiline / Roman'
  | 'Broad / Platyrrhine'
  | 'Refined Narrow';

export type LipShapeOption =
  | 'Balanced Natural'
  | "Cupid's Bow"
  | 'Full / Plump'
  | 'Heart / Pouty'
  | 'Thin / Subtle'
  | 'Wide Smile';

export type EyewearOption =
  | 'None'
  | 'Thin Wire Glasses'
  | 'Round Metal Glasses'
  | 'Classic Acetate Glasses';

export type TopCategory = "Women's" | "Men's" | 'Unisex';

export type TopPreset =
  // Women's Tops (8)
  | 'Striped Tee + Draped Sweater'
  | 'Scoop Neck Blouse'
  | 'Sweetheart Knit Top'
  | 'Off-Shoulder Ribbed Top'
  | 'Peter Pan Collar Blouse'
  | 'Square-Neck Puffed Top'
  | 'Cropped Tank + Cardigan'
  | 'Silk Halter Top'
  // Men's Tops (8)
  | 'Classic Button-Down Shirt'
  | 'Structured Blazer + Tee'
  | 'Varsity Bomber Jacket'
  | 'Henley Three-Button Tee'
  | 'Mandarin Collar Tunic'
  | 'Denim Collar Shirt'
  | 'Athletic Tank / Singlet'
  | 'Quarter-Zip Pullover'
  // Unisex Tops (8)
  | 'Classic Crewneck Tee'
  | 'Striped Breton Tee'
  | 'Pullover Hoodie'
  | 'V-Neck Sweater'
  | 'Cosy Turtleneck'
  | 'Collared Polo Shirt'
  | 'Zip Track Jacket'
  | 'Open Cardigan + Inner Tee';

export interface AvatarAppearance {
  gender: GenderPresentation;
  hairstyle: HairstylePreset;
  hairLength: number; // 0-100 continuous mapped across Short / Short Medium / Medium / Medium Long / Long
  hairVolume: number;
  hairBangs: number;
  topStyle: TopPreset;
  topColor: string;
  topAccentColor: string;
  faceShape: FaceShapeOption;
  earShape: EarShapeOption;
  browShape: BrowShapeOption;
  eyeShape: EyeShapeOption;
  eyelidShape: EyelidShapeOption;
  noseShape: NoseShapeOption;
  lipShape: LipShapeOption;
  eyewear?: EyewearOption;
  skinDepth: string; // 'auto' | '01'..'15'
  skinUndertone: string;
  hairPreset: string; // 'auto' | key
  hairUndertone: 'Warm' | 'Neutral' | 'Cool';
  eyePreset: string; // 'auto' | key
  eyeUndertone: 'Warm' | 'Neutral' | 'Cool';
  lipPreset: string; // 'auto' | key
  lipUndertone: 'Warm' | 'Neutral' | 'Cool';
}

export interface PhenotypeProfile {
  id: string;
  name: string;
  macroRegion: MacroRegion;
  officialTaxon: OfficialTaxon;
  subgroup: string;
  distribution: string;
  cephalicLabel: string;
  facialLabel: string;
  nasalLabel: string;
  hairTextureLabel: string;
  summary: string;
  drawingCues: string[];
  relatedIds: string[];
  skinHex: string;
  hairHex: string;
  eyeHex: string;
  traits: MorphoTraits;
}

export interface MixtureEntry {
  phenotypeId: string;
  weight: number;
}

export interface UploadedPhoto {
  id: string;
  source: 'camera' | 'file' | 'web';
  angle: 'Front' | '3/4 View' | 'Side Profile' | 'Natural';
  dataUrl: string;
  mimeType: string;
  label: string;
  mixWeight: number;
  extractedPalette?: {
    skin: string;
    hair: string;
    eye: string;
  };
  extractedMetrics?: Partial<MorphoTraits>;
  detectedPose?: {
    yaw: number;
    pitch: number;
    roll: number;
    cxNorm: number;
    cyNorm: number;
    label: string;
  };
}

export interface DetectedPhenotypeMatch {
  phenotypeId: string;
  name: string;
  region: string;
  confidencePct: number;
  visualCues: string;
}

export interface AnalysisResult {
  detectedPhenotypes: DetectedPhenotypeMatch[];
  traits: MorphoTraits;
  skinHex: string;
  hairHex: string;
  eyeHex: string;
  faceShapeLabel: string;
  hairTextureLabel: string;
  artisticSummary: string;
  multiPhotoNotes: string;
  analyzedAt: string;
}

export interface GuideOverlays {
  cranialSphere: boolean;
  thirdsAndFifths: boolean;
  calipers: boolean;
  landmarkPins: boolean;
  jawPlanes: boolean;
  subsurfacePlanes: boolean;
}

export interface DrawingGuideResponse {
  styleTitle: string;
  constructionSteps: {
    stepNumber: number;
    title: string;
    instruction: string;
    anatomicalFocus: string;
  }[];
  proportionRatios: {
    label: string;
    value: string;
  }[];
  shadingNotes: string;
}

export interface SavedCharacter {
  id: string;
  name: string;
  createdAt: string;
  mixture: MixtureEntry[];
  traits: MorphoTraits;
  appearance: AvatarAppearance;
  skinHex: string;
  hairHex: string;
  eyeHex: string;
  lipHex: string;
  style: DrawingStyle;
  notes: string;
  thumbnailDataUrl?: string;
}

export interface SavedPicture {
  id: string;
  title: string;
  createdAt: string;
  dataUrl: string;
  style: DrawingStyle;
  summary: string;
}

export type ThemeMode = 'noir' | 'paper' | 'crimson' | 'ochre';

export type PerformanceMode = 'auto' | 'high' | 'balanced' | 'lite';

export interface CustomStudioConfig {
  themeMode: ThemeMode;
  accentColor: string;
  secondaryColor: string;
  guideLineColor: 'red' | 'yellow' | 'contrast';
  guideOpacity: number;
  inkStrokeWidth: number;
  cornerRadius: number;
  gridVisible: boolean;
  compactControls: boolean;
  fontScale: number;
  liveAnimation: boolean;
  performanceMode?: PerformanceMode;
  zepetoMode?: boolean;
}

export interface LandmarkNode {
  x: number;
  y: number;
  label: string;
}

export type ScannerLandmarks = Record<
  | 'forehead'
  | 'chin'
  | 'leftCheek'
  | 'rightCheek'
  | 'leftJaw'
  | 'rightJaw'
  | 'noseTop'
  | 'noseBase'
  | 'noseLeft'
  | 'noseRight'
  | 'leftEye'
  | 'rightEye',
  LandmarkNode
>;
