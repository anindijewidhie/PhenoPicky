import type { OfficialTaxon, PhenotypeProfile } from '../types/phenopicky';

export type OfficialMacroGroupId =
  | 'capoid'
  | 'negroid'
  | 'caucasoid'
  | 'australoid'
  | 'mongoloid'
  | 'amerindian';

export interface OfficialBranchSpec {
  id: string;
  name: string;
  macroGroupId: OfficialMacroGroupId;
  orderIndex: number;
  phenotypes: string[];
}

export interface OfficialMacroGroupSpec {
  id: OfficialMacroGroupId;
  code: string;
  name: string;
  desc: string;
  branches: OfficialBranchSpec[];
}

export const OFFICIAL_CLASSIFICATION_TREE: OfficialMacroGroupSpec[] = [
  {
    id: 'capoid',
    code: '1',
    name: 'Capoid',
    desc: 'Southern African Khoid & Sanid lineages with high malar breadth and spiral hair.',
    branches: [
      {
        id: 'khoid',
        name: 'Khoid',
        macroGroupId: 'capoid',
        orderIndex: 0,
        phenotypes: ['khoid', 'nama-khoid', 'strandlooper', 'sandawe'],
      },
      {
        id: 'sanid',
        name: 'Sanid',
        macroGroupId: 'capoid',
        orderIndex: 1,
        phenotypes: ['kalaharid', 'karroid', 'sanid'],
      },
    ],
  },
  {
    id: 'negroid',
    code: '2',
    name: 'Negroid',
    desc: 'Sub-Saharan Bantuid, Bambutid, Congolid, Sudanid, and Nilotid morphological branches.',
    branches: [
      {
        id: 'bantuid',
        name: 'Bantuid',
        macroGroupId: 'negroid',
        orderIndex: 0,
        phenotypes: [
          'north-bantuid',
          'central-bantuid',
          'chopi-tswana',
          'south-bantuid',
          'fengu-pondo',
          'katangid',
          'hadza',
          'xhosaid',
          'xhosid',
          'malagasid',
          'kafrid',
          'zulu-nguni',
          'east-african-bantuid',
          'swahili-bantuid',
          'tutsi-hima',
        ],
      },
      {
        id: 'bambutid',
        name: 'Bambutid',
        macroGroupId: 'negroid',
        orderIndex: 1,
        phenotypes: ['east-bambutid', 'west-bambutid', 'twa-cwa', 'bambutid'],
      },
      {
        id: 'congolid',
        name: 'Congolid',
        macroGroupId: 'negroid',
        orderIndex: 2,
        phenotypes: [
          'mountain-dama',
          'congolesid',
          'mundu-mangbeto',
          'west-congolid',
          'guineo-camerunian',
          'guinesid',
          'sudano-guinesid',
          'equatorial-sudanid',
          'casamance',
          'congolid',
          'kongo-congolid',
          'yorubid',
        ],
      },
      {
        id: 'sudanid',
        name: 'Sudanid',
        macroGroupId: 'negroid',
        orderIndex: 3,
        phenotypes: [
          'sudanid',
          'east-sudanid',
          'bobo',
          'senegalid',
          'middle-nile',
          'fezzanid',
          'shari',
          'west-sudanid',
          'fulani-sahelid',
          'hausa-sudanid',
          'moors',
        ],
      },
      {
        id: 'nilotid',
        name: 'Nilotid',
        macroGroupId: 'negroid',
        orderIndex: 4,
        phenotypes: [
          'pre-nilotid',
          'dinkaid',
          'dinka',
          'shillukid',
          'shilluk',
          'south-nilotid',
          'nilo-hamitic',
          'nilotid',
        ],
      },
    ],
  },
  {
    id: 'caucasoid',
    code: '3',
    name: 'Caucasoid',
    desc: 'Horn of Africa, West Eurasia, North Africa, South Asia, and European branches.',
    branches: [
      {
        id: 'ethiopid',
        name: 'Ethiopid',
        macroGroupId: 'caucasoid',
        orderIndex: 0,
        phenotypes: [
          'proto-ethiopid',
          'omotic',
          'east-ethiopid',
          'north-ethiopid',
          'south-ethiopid',
          'central-ethiopid',
          'saharan-ethiopid',
          'west-ethiopid',
          'danakil',
          'moorish',
          'siwa',
          'ethiopid',
          'somaliid',
          'oromo-ethiopid',
          'tigray-highland',
        ],
      },
      {
        id: 'orientalid',
        name: 'Orientalid',
        macroGroupId: 'caucasoid',
        orderIndex: 1,
        phenotypes: [
          'arabid',
          'iranid',
          'libyid',
          'targid',
          'egyptid',
          'trans-caspid',
          'yemenid',
          'assyroid',
          'indo-iranid',
          'proto-iranid',
          'hejazid',
          'hedjazid',
          'syro-arabid',
          'bedouin',
          'farsid',
          'persid',
          'khorasanid',
          'khorasani',
          'afghano-iranid',
          'kurdish',
          'levantine',
          'mesopotamid',
          'samaritanid',
          'arachid',
        ],
      },
      {
        id: 'indid',
        name: 'Indid',
        macroGroupId: 'caucasoid',
        orderIndex: 2,
        phenotypes: [
          'gracile-indid',
          'mountain-indid',
          'sinhalesid',
          'keralid',
          'north-indid',
          'toda',
          'indo-brachid',
          'central-brachid',
          'east-brachid',
          'indo-nordid',
          'indo-nordic',
          'tibetid',
          'malabarese',
          'punjabid',
          'kashmirid',
          'rajput',
          'central-indid',
          'gangetic-indid',
          'bengalid',
          'sindhid',
          'gujaratid',
          'dardic',
          'kafiri',
        ],
      },
      {
        id: 'indo-melanid',
        name: 'Indo Melanid',
        macroGroupId: 'caucasoid',
        orderIndex: 3,
        phenotypes: ['karnatid', 'kolid', 'indo-melanid'],
      },
      {
        id: 'mediterranid',
        name: 'Mediterranid',
        macroGroupId: 'caucasoid',
        orderIndex: 4,
        phenotypes: [
          'paleo-sardinian',
          'canarid',
          'berberid',
          'eurafricanid',
          'trans-mediterranid',
          'gracile-mediterranid',
          'pontid',
          'north-pontid',
          'paleo-atlantid',
          'north-atlantid',
          'atlantid',
          'atlanto-mediterranid',
          'west-mediterranid',
          'east-mediterranid',
          'south-mediterranid',
          'aegean-mediterranid',
          'iberid',
          'berid',
          'saharid',
          'sicilid',
          'caspid',
          'galician-asturid',
          'tuscanid',
          'provencalid',
          'thracid',
          'maltesid',
          'nord-mediterranid',
        ],
      },
      {
        id: 'nordid',
        name: 'Nordid',
        macroGroupId: 'caucasoid',
        orderIndex: 5,
        phenotypes: [
          'proto-nordid',
          'aisto-nordid',
          'hallstatt-nordid',
          'anglo-saxon',
          'tronder-official',
          'tronder',
          'dalofaelid',
          'faelid',
          'fenno-nordid',
          'borreby',
          'scando-nordid',
          'east-nordid',
          'keltic-nordid',
          'danubian-nordid',
          'brunn',
          'frisid',
          'island-frisian',
          'faelid-atlantid',
          'baltic-nordid',
          'tydal',
          'balkan-borreby',
        ],
      },
      {
        id: 'east-europid',
        name: 'East Europid',
        macroGroupId: 'caucasoid',
        orderIndex: 6,
        phenotypes: [
          'tavastid',
          'savolaxid',
          'neo-danubian',
          'pre-slavic',
          'volgid',
          'ladogan',
          'east-europid',
          'east-baltid',
          'west-baltid',
          'karelid',
          'vepsian',
          'volga-finnic',
          'permic',
          'sub-uralid',
        ],
      },
      {
        id: 'lappid',
        name: 'Lappid',
        macroGroupId: 'caucasoid',
        orderIndex: 7,
        phenotypes: ['lappid', 'north-lappid', 'east-lappid'],
      },
      {
        id: 'alpinid',
        name: 'Alpinid',
        macroGroupId: 'caucasoid',
        orderIndex: 8,
        phenotypes: [
          'alpinid',
          'strandid',
          'east-alpinid',
          'gorid',
          'african-alpinoid',
          'baskid',
          'sub-nordid',
          'savoyan-alpinid',
          'walloonid',
          'bohemiid',
          'celtid',
        ],
      },
      {
        id: 'dinarid',
        name: 'Dinarid',
        macroGroupId: 'caucasoid',
        orderIndex: 9,
        phenotypes: [
          'dinarid',
          'norid',
          'litorid',
          'mtebid',
          'carpathid',
          'adriatid',
          'appenzeller',
          'silesid',
          'armenoid-dinarid',
          'baskid-nordid',
          'lombardid',
          'podolid',
          'epirotid',
          'dinaro-mediterranid',
        ],
      },
      {
        id: 'armenoid',
        name: 'Armenoid',
        macroGroupId: 'caucasoid',
        orderIndex: 10,
        phenotypes: [
          'armenid',
          'armenoid',
          'anatolid',
          'cappadocian',
          'pontic-caucasid',
          'taurid-pontic',
          'caucasian-albanid',
          'georgid',
          'caucasid',
        ],
      },
      {
        id: 'turanid',
        name: 'Turanid',
        macroGroupId: 'caucasoid',
        orderIndex: 11,
        phenotypes: [
          'east-pamirid',
          'central-pamirid',
          'plains-pamirid',
          'andronovo-turanid',
          'alfold',
          'turanid',
          'pamirid',
          'mountain-pamirid',
          'central-turanid',
          'fergana',
          'kypchak',
          'uzbekid',
        ],
      },
    ],
  },
  {
    id: 'australoid',
    code: '4',
    name: 'Australoid',
    desc: 'Veddoid, Negritid, Australid, and Melanesid morphotypes of South Asia & Oceania.',
    branches: [
      {
        id: 'veddid',
        name: 'Veddid',
        macroGroupId: 'australoid',
        orderIndex: 0,
        phenotypes: [
          'malid',
          'vedda',
          'north-gondid',
          'south-gondid',
          'toalid',
          'senoid',
          'arabian-veddoid',
          'khmerid',
          'veddid',
          'gondid',
          'munda-veddid',
        ],
      },
      {
        id: 'negritid',
        name: 'Negritid',
        macroGroupId: 'australoid',
        orderIndex: 1,
        phenotypes: [
          'north-andamanid',
          'south-andamanid',
          'andamanid',
          'negritid',
          'semangid',
          'jahai-semangid',
        ],
      },
      {
        id: 'australid',
        name: 'Australid',
        macroGroupId: 'australoid',
        orderIndex: 2,
        phenotypes: [
          'barrinean',
          'north-australid',
          'desert-australid',
          'south-australid',
          'tasmanid',
          'australid',
          'carpentarian',
          'murrayian',
        ],
      },
      {
        id: 'melanesid',
        name: 'Melanesid',
        macroGroupId: 'australoid',
        orderIndex: 3,
        phenotypes: [
          'paleo-melanesid',
          'insular-melanesid',
          'neo-melanesid',
          'mountain-melanesid',
          'tapirid',
          'bukaid',
          'brachio-melanesid',
          'fijid',
          'melanesid',
          'papuid',
          'solomonid',
        ],
      },
    ],
  },
  {
    id: 'mongoloid',
    code: '5',
    name: 'Mongoloid',
    desc: 'Polynesid, Ainuid, South Mongolid, Sinid, Tungid, and Sibirid branches.',
    branches: [
      {
        id: 'polynesid',
        name: 'Polynesid',
        macroGroupId: 'mongoloid',
        orderIndex: 0,
        phenotypes: [
          'maori',
          'nesiotid',
          'micronesid',
          'robust-polynesid',
          'polynesid',
          'samoan-tongan',
          'hawaiid',
          'marquesan',
          'chamorrid',
        ],
      },
      {
        id: 'ainuid',
        name: 'Ainuid',
        macroGroupId: 'mongoloid',
        orderIndex: 1,
        phenotypes: [
          'aoshima',
          'chikuzen',
          'ishikawa',
          'ainuid',
          'hokkaido-ainuid',
          'sakhalin-ainuid',
          'kuril-ainuid',
        ],
      },
      {
        id: 'south-mongolid',
        name: 'South Mongolid',
        macroGroupId: 'mongoloid',
        orderIndex: 2,
        phenotypes: [
          'palaungid',
          'south-palaungid',
          'east-palaungid',
          'proto-malay',
          'dayakid',
          'kachinid',
          'shanid',
          'east-shanid',
          'deutero-malay',
          'satsuma',
          'siamesid',
          'cham-annamid',
          'javanid',
          'sundid',
          'minangkabau',
          'toraja',
          'minahasan',
          'bugis-makassar',
          'tagalid',
        ],
      },
      {
        id: 'sinid',
        name: 'Sinid',
        macroGroupId: 'mongoloid',
        orderIndex: 3,
        phenotypes: [
          'huanghoid',
          'manchu-korean',
          'changkiangid',
          'chukiangid',
          'tonkinesid',
          'annamid',
          'khams',
          'choshiu',
          'yakonin',
          'yakonid',
          'north-sinid',
          'middle-sinid',
          'south-sinid',
          'cantonid',
          'kiangnanid',
          'szechuanid',
          'dongbei-sinid',
          'tibetan',
          'okinawan-ryukyuan',
        ],
      },
      {
        id: 'tungid',
        name: 'Tungid',
        macroGroupId: 'mongoloid',
        orderIndex: 4,
        phenotypes: [
          'gobid',
          'baykal',
          'amur-sakhalin',
          'katanga',
          'mountain-aralid',
          'aralid',
          'taiga-tungid',
          'manchu-tungid',
          'altai-sayan',
          'kumandin',
        ],
      },
      {
        id: 'sibirid',
        name: 'Sibirid',
        macroGroupId: 'mongoloid',
        orderIndex: 5,
        phenotypes: [
          'uralid',
          'yenisey',
          'samoyedic',
          'chukchid',
          'ob-ugric',
          'koryak',
        ],
      },
    ],
  },
  {
    id: 'amerindian',
    code: '6',
    name: 'Amerindian',
    desc: 'Indigenous Arctic, North, Central & South American branches (consecutively indexed under Mongoloid).',
    branches: [
      {
        id: 'eskimid',
        name: 'Eskimid',
        macroGroupId: 'amerindian',
        orderIndex: 0,
        phenotypes: ['eskimid', 'inuid', 'bering-sea', 'greenland-eskimid', 'greenlandid', 'aleutid'],
      },
      {
        id: 'pacifid',
        name: 'Pacifid',
        macroGroupId: 'amerindian',
        orderIndex: 1,
        phenotypes: ['pacifid', 'california-pacifid', 'athabaskid', 'arizonid'],
      },
      {
        id: 'silvid',
        name: 'Silvid',
        macroGroupId: 'amerindian',
        orderIndex: 2,
        phenotypes: [
          'planid',
          'appalacid',
          'appalachid',
          'silvid',
          'algonkid',
          'algid',
          'dakotid',
          'haida-tsimshian',
          'salishid',
          'cherokid',
          'navajid',
        ],
      },
      {
        id: 'margid',
        name: 'Margid',
        macroGroupId: 'amerindian',
        orderIndex: 3,
        phenotypes: ['mexicid', 'sonorid', 'californid', 'margid'],
      },
      {
        id: 'centralid',
        name: 'Centralid',
        macroGroupId: 'amerindian',
        orderIndex: 4,
        phenotypes: [
          'isthmid',
          'maya',
          'pueblid',
          'centralid',
          'oaxacid',
          'yucatecid',
          'mestizo-balanced',
          'harnizo-castizo',
        ],
      },
      {
        id: 'amazonid',
        name: 'Amazonid',
        macroGroupId: 'amerindian',
        orderIndex: 5,
        phenotypes: [
          'north-amazonid',
          'south-amazonid',
          'west-amazonid',
          'choco-motilon',
          'brasilid',
          'guarani-amazonid',
          'arawakid',
          'caribid',
          'chibchid',
          'tupi-guaranid',
        ],
      },
      {
        id: 'lagid',
        name: 'Lagid',
        macroGroupId: 'amerindian',
        orderIndex: 6,
        phenotypes: ['lagoa-santa', 'south-fuegid', 'huarpid', 'botocudo', 'fuegid', 'lagid', 'yaghan-alakaluf'],
      },
      {
        id: 'patagonid',
        name: 'Patagonid',
        macroGroupId: 'amerindian',
        orderIndex: 7,
        phenotypes: ['patagonid', 'bororo', 'araucanid', 'tehuelchid'],
      },
      {
        id: 'andid',
        name: 'Andid',
        macroGroupId: 'amerindian',
        orderIndex: 8,
        phenotypes: ['north-andid', 'central-andid', 'quechua-highland', 'south-andid', 'andid', 'aymarid', 'quechuid', 'chilid'],
      },
    ],
  },
];

export interface ResolvedOfficialClass {
  macroGroupId: OfficialMacroGroupId;
  macroGroupCode: string;
  macroGroupName: string;
  macroGroupRank: number;
  branchId: string;
  branchName: string;
  branchRank: number;
  phenotypeRank: number;
}

const EXACT_CLASS_BY_ID = new Map<string, ResolvedOfficialClass>();
const BRANCH_META_BY_ID = new Map<
  string,
  { macroGroupId: OfficialMacroGroupId; macroGroupCode: string; macroGroupName: string; macroGroupRank: number; branchName: string; branchRank: number }
>();

OFFICIAL_CLASSIFICATION_TREE.forEach((group, groupRank) => {
  group.branches.forEach((branch, branchRank) => {
    BRANCH_META_BY_ID.set(branch.id, {
      macroGroupId: group.id,
      macroGroupCode: group.code,
      macroGroupName: group.name,
      macroGroupRank: groupRank,
      branchName: branch.name,
      branchRank,
    });
    branch.phenotypes.forEach((pid, pRank) => {
      EXACT_CLASS_BY_ID.set(pid, {
        macroGroupId: group.id,
        macroGroupCode: group.code,
        macroGroupName: group.name,
        macroGroupRank: groupRank,
        branchId: branch.id,
        branchName: branch.name,
        branchRank,
        phenotypeRank: pRank,
      });
    });
  });
});

const EXTRA_BRANCH_BY_ID: Record<string, string> = {
  // Ethiopid regional
  amharid: 'ethiopid',
  'beja-hadendoa': 'ethiopid',
  eritreid: 'ethiopid',
  'galla-borana': 'ethiopid',
  oromid: 'ethiopid',
  tigrinyid: 'ethiopid',
  karimojong: 'nilotid',
  turkanid: 'nilotid',
  // Sudanid & Nilotid regional
  ashantid: 'sudanid',
  'fulani-fulbid': 'sudanid',
  hausid: 'sudanid',
  iboid: 'sudanid',
  kanurid: 'sudanid',
  kroid: 'sudanid',
  mandingid: 'sudanid',
  mossid: 'sudanid',
  songhaid: 'sudanid',
  'temne-mendid': 'sudanid',
  wolofid: 'sudanid',
  'zambo-garifuna': 'sudanid',
  luo: 'nilotid',
  sarid: 'nilotid',
  'sudanid-nilotid': 'nilotid',
  // Congolid & Bantuid regional
  bakongoid: 'congolid',
  'bantu-central': 'congolid',
  cameroonid: 'congolid',
  'fang-gabonesid': 'congolid',
  lubid: 'congolid',
  mangbetuid: 'congolid',
  azandid: 'bantuid',
  bagandid: 'bantuid',
  chaggid: 'bantuid',
  hereroid: 'bantuid',
  kikuyuid: 'bantuid',
  makondid: 'bantuid',
  merina: 'bantuid',
  'mulatto-pardo': 'bantuid',
  ovambid: 'bantuid',
  sakalava: 'bantuid',
  shonid: 'bantuid',
  swahilid: 'bantuid',
  'tswana-sotho': 'bantuid',
  zuluid: 'bantuid',
  // Caucasoid regional
  sinaitid: 'orientalid',
  kabylid: 'mediterranid',
  riffian: 'mediterranid',
  'tuareg-targuid': 'mediterranid',
  'nile-delta': 'mediterranid',
  saidid: 'mediterranid',
  yeniseid: 'east-europid',
  bactrid: 'turanid',
  kumandid: 'turanid',
  'mountain-tajik': 'turanid',
  sogdid: 'turanid',
  tarimid: 'turanid',
  assamid: 'indid',
  bengali: 'indid',
  gujarati: 'indid',
  kalashid: 'indid',
  marathid: 'indid',
  rajputid: 'indid',
  tamilid: 'indid',
  // Australoid regional
  munda: 'veddid',
  monid: 'veddid',
  arandid: 'australid',
  kimberleyid: 'australid',
  'negritid-papuid': 'negritid',
  'melanesid-papuid': 'melanesid',
  'new-caledonid': 'melanesid',
  sepikid: 'melanesid',
  vanuatuid: 'melanesid',
  // Mongoloid regional
  gilbertid: 'polynesid',
  maorid: 'polynesid',
  palauid: 'polynesid',
  rapanuid: 'polynesid',
  tahitid: 'polynesid',
  jomonid: 'ainuid',
  acehid: 'south-mongolid',
  ambonesid: 'south-mongolid',
  balid: 'south-mongolid',
  banjarid: 'south-mongolid',
  batakid: 'south-mongolid',
  'formosan-plains': 'south-mongolid',
  formosid: 'south-mongolid',
  halmaherid: 'south-mongolid',
  ifugaoid: 'south-mongolid',
  karenid: 'south-mongolid',
  laotid: 'south-mongolid',
  madurid: 'south-mongolid',
  'moro-sulu': 'south-mongolid',
  niasid: 'south-mongolid',
  palawanid: 'south-mongolid',
  sasakid: 'south-mongolid',
  timorid: 'south-mongolid',
  torajid: 'south-mongolid',
  visayid: 'south-mongolid',
  hainandid: 'sinid',
  'hakka-min': 'sinid',
  himalayid: 'sinid',
  kansuid: 'sinid',
  kanto: 'sinid',
  khamid: 'sinid',
  ladakhid: 'sinid',
  ordosid: 'sinid',
  pekingid: 'sinid',
  shensi: 'sinid',
  tohoku: 'sinid',
  yayoid: 'sinid',
  amurid: 'tungid',
  buryatid: 'tungid',
  evenkid: 'tungid',
  gilyakid: 'tungid',
  sayanid: 'tungid',
  yakutid: 'tungid',
  chukotkid: 'sibirid',
  itelmenid: 'sibirid',
  koryakid: 'sibirid',
};

const FALLBACK_BRANCH_BY_TAXON: Record<OfficialTaxon, string> = {
  Nordid: 'nordid',
  'Cromagnid & Alpinid': 'alpinid',
  'Dinarid & Armenoid': 'dinarid',
  Mediterranid: 'mediterranid',
  Orientalid: 'orientalid',
  'Osteuropid & Uralid': 'east-europid',
  'Sibirid & Tungid': 'tungid',
  Turanid: 'turanid',
  'Indid & Veddoid': 'indid',
  Sinid: 'sinid',
  'Palaungid & Malayid': 'south-mongolid',
  'Ainuid & Paleo-Siberian': 'ainuid',
  Ethiopid: 'ethiopid',
  'Sudanid & Nilotid': 'sudanid',
  'Congolid & Kafrid (Bantuid)': 'bantuid',
  'Bambutid & Khoisanid': 'khoid',
  'Eskimid & North Amerind': 'silvid',
  'Central & South Amerind': 'amazonid',
  'Polynesid & Micronesid': 'polynesid',
  'Melanesid, Negritid & Australid': 'melanesid',
};

function inferBranchIdFromProfile(p: PhenotypeProfile): string {
  if (EXTRA_BRANCH_BY_ID[p.id]) return EXTRA_BRANCH_BY_ID[p.id];

  const hay = `${p.id} ${p.name}`.toLowerCase();
  const sub = p.subgroup === 'Baltic Nordid' && p.officialTaxon !== 'Nordid' ? '' : p.subgroup.toLowerCase();
  const combined = `${hay} ${sub}`;

  if (/\bkhoid\b|\bkhoisan/.test(combined)) return 'khoid';
  if (/\bsanid\b/.test(combined)) return 'sanid';
  if (/\bbambutid\b/.test(combined)) return 'bambutid';
  if (/\bcongolid\b/.test(combined)) return 'congolid';
  if (/\bnilot|\bdinka|\bshilluk/.test(combined)) return 'nilotid';
  if (/\bsudanid\b|\bsahel/.test(combined)) return 'sudanid';
  if (/\bbantuid\b|\bkafrid\b|\bnguni/.test(combined)) return 'bantuid';

  if (/\bethiopid\b/.test(combined)) return 'ethiopid';
  if (/\bindo[- ]melanid\b/.test(combined)) return 'indo-melanid';
  if (/\bvedd|\bgondid/.test(combined)) return 'veddid';
  if (/\bnegritid|\bsemangid|\bandamanid|\baetid/.test(combined)) return 'negritid';
  if (/\baustralid\b/.test(combined)) return 'australid';
  if (/\bmelanesid|\bpapuid/.test(combined)) return 'melanesid';

  if (/\blappid\b/.test(combined)) return 'lappid';
  if (/\barmen|\bcaucas/.test(combined)) return 'armenoid';
  if (/\bdinarid|\bnorid/.test(combined)) return 'dinarid';
  if (/\balpin/.test(combined)) return 'alpinid';
  if (/\bnordid|\bfaelid|\bborreby/.test(combined)) return 'nordid';
  if (/\beast europ|\bosteurop|\bbaltid|\buralid|\bvolg|\bfinn/.test(combined)) return 'east-europid';
  if (/\bmediterranid\b/.test(combined)) return 'mediterranid';
  if (/\borientalid|\barabid|\biranid/.test(combined)) return 'orientalid';
  if (/\bturanid|\bpamirid/.test(combined)) return 'turanid';
  if (/\bindid|\bbrachid/.test(combined)) return 'indid';

  if (/\bpolynesid|\bmicronesid/.test(combined)) return 'polynesid';
  if (/\bainuid\b/.test(combined)) return 'ainuid';
  if (/\bsibirid|\bkoryak|\bugric/.test(combined)) return 'sibirid';
  if (/\btungid\b/.test(combined)) return 'tungid';
  if (/\bmalayid|\bpalaung|\bshanid|\bsouth mongolid|\bformosan/.test(combined)) return 'south-mongolid';
  if (/\bsinid\b/.test(combined)) return 'sinid';

  if (/\beskimid|\binuid/.test(combined)) return 'eskimid';
  if (/\bpacifid\b/.test(combined)) return 'pacifid';
  if (/\bsilvid\b/.test(combined)) return 'silvid';
  if (/\bmargid\b/.test(combined)) return 'margid';
  if (/\bcentralid|\bpueblid|\bisthmid|\bmestizo|\bharnizo/.test(combined)) return 'centralid';
  if (/\blagid|\bfuegid/.test(combined)) return 'lagid';
  if (/\bpatagonid|\bpampid/.test(combined)) return 'patagonid';
  if (/\bandid\b/.test(combined)) return 'andid';
  if (/\bamazonid|\bbrasilid/.test(combined)) return 'amazonid';

  return FALLBACK_BRANCH_BY_TAXON[p.officialTaxon] || 'mediterranid';
}

export function classifyPhenotypeOfficial(p: PhenotypeProfile): ResolvedOfficialClass {
  const exact = EXACT_CLASS_BY_ID.get(p.id);
  if (exact) return exact;

  const branchId = inferBranchIdFromProfile(p);
  const meta = BRANCH_META_BY_ID.get(branchId) || BRANCH_META_BY_ID.get('mediterranid')!;
  return {
    macroGroupId: meta.macroGroupId,
    macroGroupCode: meta.macroGroupCode,
    macroGroupName: meta.macroGroupName,
    macroGroupRank: meta.macroGroupRank,
    branchId,
    branchName: meta.branchName,
    branchRank: meta.branchRank,
    phenotypeRank: 900,
  };
}

export function compareOfficialClassification(a: PhenotypeProfile, b: PhenotypeProfile): number {
  const ca = classifyPhenotypeOfficial(a);
  const cb = classifyPhenotypeOfficial(b);

  if (ca.macroGroupRank !== cb.macroGroupRank) {
    return ca.macroGroupRank - cb.macroGroupRank;
  }
  if (ca.branchRank !== cb.branchRank) {
    return ca.branchRank - cb.branchRank;
  }
  if (ca.phenotypeRank !== cb.phenotypeRank) {
    return ca.phenotypeRank - cb.phenotypeRank;
  }
  return a.name.localeCompare(b.name);
}

export interface OfficialBranchCatalogItem {
  code: string;
  groupId: OfficialMacroGroupId;
  groupCode: string;
  groupName: string;
  branchId: string;
  branchName: string;
  label: string;
}

const OFFICIAL_BRANCH_CATALOG: OfficialBranchCatalogItem[] = OFFICIAL_CLASSIFICATION_TREE.flatMap((group) =>
  group.branches.map((branch) => {
    const code = `${group.code}.${branch.orderIndex + 1}`;
    return {
      code,
      groupId: group.id,
      groupCode: group.code,
      groupName: group.name,
      branchId: branch.id,
      branchName: branch.name,
      label: `${code} ${group.name} › ${branch.name}`,
    };
  }),
);

export function getOfficialBranchCatalog(): OfficialBranchCatalogItem[] {
  return OFFICIAL_BRANCH_CATALOG;
}

export function formatOfficialCode(p: PhenotypeProfile): string {
  const cls = classifyPhenotypeOfficial(p);
  return `${cls.macroGroupCode}.${cls.branchRank + 1}`;
}

export function formatOfficialClassLabel(p: PhenotypeProfile): string {
  const cls = classifyPhenotypeOfficial(p);
  return `${cls.macroGroupCode}.${cls.branchRank + 1} ${cls.macroGroupName} › ${cls.branchName}`;
}

