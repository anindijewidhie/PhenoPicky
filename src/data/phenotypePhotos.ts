import type { OfficialTaxon, PhenotypeProfile } from '../types/phenopicky';

export interface PhenotypeRealPhoto {
  src: string;
  isCustom: boolean;
  gender: 'Male' | 'Female';
  regionLabel: string;
  sourceNote: string;
  alt: string;
}

export interface PhenotypeRealPhotoPair {
  male: PhenotypeRealPhoto;
  female: PhenotypeRealPhoto;
}

const TAXON_SERIES_META: Record<
  OfficialTaxon,
  { regionLabel: string; sourceNote: string }
> = {
  Nordid: {
    regionLabel: 'Plates · Northern & Northwestern Europe',
    sourceNote: 'Individual Somatological Plate · Nordid Series',
  },
  'Cromagnid & Alpinid': {
    regionLabel: 'Plates · Central, Alpine & Western Europe',
    sourceNote: 'Individual Somatological Plate · Cromagnid-Alpinid Series',
  },
  'Dinarid & Armenoid': {
    regionLabel: 'Plates · Adriatic, Balkan & Anatolian',
    sourceNote: 'Individual Somatological Plate · Dinaric-Armenoid Series',
  },
  Mediterranid: {
    regionLabel: 'Plates · Mediterranean & Atlantic Basin',
    sourceNote: 'Individual Somatological Plate · Mediterranid Series',
  },
  Orientalid: {
    regionLabel: 'Plates · Levant, Arabia & Iranian Plateau',
    sourceNote: 'Individual Somatological Plate · Orientalid Series',
  },
  'Osteuropid & Uralid': {
    regionLabel: 'Plates · Eastern Europe, Baltic & Ural',
    sourceNote: 'Individual Somatological Plate · Osteuropid-Uralid Series',
  },
  'Sibirid & Tungid': {
    regionLabel: 'Plates · North & Inner Asia',
    sourceNote: 'Individual Somatological Plate · Sibirid-Tungid Series',
  },
  Turanid: {
    regionLabel: 'Plates · Central Asian Steppe & Pamir',
    sourceNote: 'Individual Somatological Plate · Turanid Series',
  },
  'Indid & Veddoid': {
    regionLabel: 'Plates · South Asian Subcontinent',
    sourceNote: 'Individual Somatological Plate · Indid-Veddoid Series',
  },
  Sinid: {
    regionLabel: 'Plates · East Asia',
    sourceNote: 'Individual Somatological Plate · Sinid Series',
  },
  'Palaungid & Malayid': {
    regionLabel: 'Plates · Mainland & Maritime Southeast Asia',
    sourceNote: 'Individual Somatological Plate · Southeast Asian Series',
  },
  'Ainuid & Paleo-Siberian': {
    regionLabel: 'Plates · Hokkaido & Sakhalin Rim',
    sourceNote: 'Individual Somatological Plate · Ainuid Series',
  },
  Ethiopid: {
    regionLabel: 'Plates · Horn of Africa',
    sourceNote: 'Individual Somatological Plate · Ethiopid Series',
  },
  'Sudanid & Nilotid': {
    regionLabel: 'Plates · Sahel, West Africa & Upper Nile',
    sourceNote: 'Individual Somatological Plate · Sudanid-Nilotid Series',
  },
  'Congolid & Kafrid (Bantuid)': {
    regionLabel: 'Plates · Central, East & Southern Africa',
    sourceNote: 'Individual Somatological Plate · Bantuid Series',
  },
  'Bambutid & Khoisanid': {
    regionLabel: 'Plates · Equatorial Forest & Southern Kalahari',
    sourceNote: 'Individual Somatological Plate · Bambutid-Khoisanid Series',
  },
  'Eskimid & North Amerind': {
    regionLabel: 'Plates · Arctic & North America',
    sourceNote: 'Individual Somatological Plate · North Amerind Series',
  },
  'Central & South Amerind': {
    regionLabel: 'Plates · Mesoamerica, Andes & Pampas',
    sourceNote: 'Individual Somatological Plate · South Amerind Series',
  },
  'Polynesid & Micronesid': {
    regionLabel: 'Plates · Polynesia & Micronesia',
    sourceNote: 'Individual Somatological Plate · Oceanic Series',
  },
  'Melanesid, Negritid & Australid': {
    regionLabel: 'Plates · Melanesia, Australasia & Andaman',
    sourceNote: 'Individual Somatological Plate · Australo-Melanesian Series',
  },
};

export function getRealPhotosForPhenotype(
  profile: PhenotypeProfile,
  customOverrides?: Record<string, string>,
): PhenotypeRealPhotoPair {
  const meta = TAXON_SERIES_META[profile.officialTaxon];
  const regionLabel = meta?.regionLabel || `Plates · ${profile.macroRegion}`;
  const sourceNote = `${profile.name} · ${meta?.sourceNote || 'Anthropological Reference Plate'}`;

  const customMale = customOverrides?.[`${profile.id}:male`] || customOverrides?.[profile.id];
  const customFemale = customOverrides?.[`${profile.id}:female`];

  const male: PhenotypeRealPhoto = customMale
    ? {
        src: customMale,
        isCustom: true,
        gender: 'Male',
        regionLabel: `${profile.name} (Male) Custom Scan`,
        sourceNote: 'User-Uploaded Male Reference Photograph',
        alt: `Uploaded male portrait for ${profile.name} (${profile.officialTaxon})`,
      }
    : {
        src: '',
        isCustom: false,
        gender: 'Male',
        regionLabel,
        sourceNote,
        alt: `Unique male anthropological reference plate for ${profile.name} (${profile.officialTaxon})`,
      };

  const female: PhenotypeRealPhoto = customFemale
    ? {
        src: customFemale,
        isCustom: true,
        gender: 'Female',
        regionLabel: `${profile.name} (Female) Custom Scan`,
        sourceNote: 'User-Uploaded Female Reference Photograph',
        alt: `Uploaded female portrait for ${profile.name} (${profile.officialTaxon})`,
      }
    : {
        src: '',
        isCustom: false,
        gender: 'Female',
        regionLabel,
        sourceNote,
        alt: `Unique female anthropological reference plate for ${profile.name} (${profile.officialTaxon})`,
      };

  return { male, female };
}

export function getRealPhotoForPhenotype(
  profile: PhenotypeProfile,
  customOverrides?: Record<string, string>,
  preferredGender: 'Male' | 'Female' = 'Female',
): PhenotypeRealPhoto {
  const pair = getRealPhotosForPhenotype(profile, customOverrides);
  return preferredGender === 'Male' ? pair.male : pair.female;
}
