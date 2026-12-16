/**
 * Writes English words in Hindi (Devanagari) letters: the sound of the word, not its meaning.
 * "Fabric rolls" → "Fabric (फैब्रिक) rolls (रोल्स)".
 */

const WORDS: Record<string, string> = {
  a: 'ए', above: 'अबव', access: 'एक्सेस', across: 'अक्रॉस', action: 'एक्शन', actions: 'एक्शन्स',
  active: 'एक्टिव', add: 'ऐड', added: 'ऐडेड', admin: 'एडमिन', after: 'आफ्टर', again: 'अगेन',
  against: 'अगेंस्ट', agarwal: 'अग्रवाल', ago: 'अगो', align: 'अलाइन', all: 'ऑल', allocate: 'एलोकेट',
  allocated: 'एलोकेटेड', already: 'ऑलरेडी', always: 'ऑलवेज़', anarkali: 'अनारकली', and: 'एंड',
  angrakha: 'अंगरखा', another: 'अनदर', approve: 'अप्रूव', approves: 'अप्रूव्स', are: 'आर', area: 'एरिया',
  areas: 'एरियाज़', as: 'ऐज़', assembly: 'असेंबली', at: 'ऐट', attention: 'अटेंशन', away: 'अवे',
  back: 'बैक', bad: 'बैड', bar: 'बार', batch: 'बैच', batches: 'बैचेज़', be: 'बी', blank: 'ब्लैंक',
  blocked: 'ब्लॉक्ड', books: 'बुक्स', button: 'बटन', by: 'बाय', cambric: 'कैम्ब्रिक', can: 'कैन',
  cancel: 'कैंसल', category: 'कैटेगरी', changes: 'चेंजेज़', characters: 'कैरेक्टर्स', check: 'चेक',
  chikankari: 'चिकनकारी', choose: 'चूज़', chosen: 'चोज़न', clear: 'क्लियर', client: 'क्लाइंट',
  close: 'क्लोज़', code: 'कोड', coming: 'कमिंग', complete: 'कम्प्लीट', confirm: 'कन्फर्म',
  content: 'कंटेंट', cotton: 'कॉटन', could: 'कुड', count: 'काउंट', covering: 'कवरिंग',
  creating: 'क्रिएटिंग', current: 'करंट', cut: 'कट', cutting: 'कटिंग', danger: 'डेंजर', dark: 'डार्क',
  dashboard: 'डैशबोर्ड', data: 'डेटा', day: 'डे', days: 'डेज़', deepak: 'दीपक', default: 'डिफ़ॉल्ट',
  delete: 'डिलीट', demo: 'डेमो', digit: 'डिजिट', digits: 'डिजिट्स', disabled: 'डिसेबल्ड', does: 'डज़',
  done: 'डन', draft: 'ड्राफ्ट', drafts: 'ड्राफ्ट्स', due: 'ड्यू', dupatta: 'दुपट्टा', edit: 'एडिट',
  email: 'ईमेल', enter: 'एंटर', entered: 'एंटर्ड', error: 'एरर', escape: 'एस्केप', every: 'एवरी',
  example: 'एग्ज़ाम्पल', exist: 'एग्ज़िस्ट', fabric: 'फैब्रिक', factory: 'फैक्ट्री', figures: 'फिगर्स',
  filter: 'फ़िल्टर', filters: 'फ़िल्टर्स', finished: 'फिनिश्ड', finishing: 'फिनिशिंग', first: 'फर्स्ट',
  fix: 'फिक्स', floor: 'फ्लोर', flow: 'फ्लो', follow: 'फॉलो', for: 'फॉर', form: 'फॉर्म', found: 'फाउंड',
  from: 'फ्रॉम', full: 'फुल', georgette: 'जॉर्जेट', give: 'गिव', go: 'गो', goes: 'गोज़', going: 'गोइंग',
  good: 'गुड', goods: 'गुड्स', hand: 'हैंड', happening: 'हैपनिंग', has: 'हैज़', help: 'हेल्प',
  here: 'हियर', hidden: 'हिडन', highlight: 'हाइलाइट', history: 'हिस्ट्री', holding: 'होल्डिंग',
  hyphens: 'हाइफ़न्स', i: 'आई', idle: 'आइडल', if: 'इफ', imran: 'इमरान', in: 'इन', incl: 'इन्क्ल',
  included: 'इन्क्लूडेड', indian: 'इंडियन', indigo: 'इंडिगो', input: 'इनपुट', into: 'इनटू',
  inventory: 'इन्वेंटरी', invite: 'इनवाइट', invited: 'इनवाइटेड', invites: 'इनवाइट्स', inward: 'इनवर्ड',
  is: 'इज़', it: 'इट', item: 'आइटम', items: 'आइटम्स', its: 'इट्स', joshi: 'जोशी', karigar: 'कारीगर',
  kavita: 'कविता', keep: 'कीप', keeps: 'कीप्स', key: 'की', kumawat: 'कुमावत', kurta: 'कुर्ता',
  kurti: 'कुर्ती', label: 'लेबल', least: 'लीस्ट', leave: 'लीव', left: 'लेफ्ट', less: 'लेस',
  letters: 'लेटर्स', line: 'लाइन', link: 'लिंक', loading: 'लोडिंग', log: 'लॉग', login: 'लॉगिन',
  long: 'लॉन्ग', look: 'लुक', looks: 'लुक्स', lose: 'लूज़', lot: 'लॉट', lots: 'लॉट्स', low: 'लो',
  main: 'मेन', manager: 'मैनेजर', managers: 'मैनेजर्स', match: 'मैच', matches: 'मैचेज़', meena: 'मीणा',
  menu: 'मेन्यू', meter: 'मीटर', meters: 'मीटर्स', middle: 'मिडल', min: 'मिन', mirror: 'मिरर',
  mobile: 'मोबाइल', more: 'मोर', move: 'मूव', mustard: 'मस्टर्ड', name: 'नेम', needs: 'नीड्स',
  new: 'न्यू', next: 'नेक्स्ट', no: 'नो', not: 'नॉट', notes: 'नोट्स', nothing: 'नथिंग', now: 'नाउ',
  number: 'नंबर', numbers: 'नंबर्स', of: 'ऑफ', off: 'ऑफ़', offered: 'ऑफ़र्ड', ok: 'ओके', on: 'ऑन',
  one: 'वन', only: 'ओनली', open: 'ओपन', optional: 'ऑप्शनल', or: 'ऑर', order: 'ऑर्डर', orders: 'ऑर्डर्स',
  out: 'आउट', output: 'आउटपुट', outside: 'आउटसाइड', overdue: 'ओवरड्यू', owner: 'ओनर', page: 'पेज',
  palazzo: 'पलाज़ो', panel: 'पैनल', part: 'पार्ट', passed: 'पास्ड', passes: 'पासेज़', pcs: 'पीसीएस',
  pending: 'पेंडिंग', people: 'पीपल', per: 'पर', person: 'पर्सन', phone: 'फ़ोन', piece: 'पीस',
  pieces: 'पीसेज़', plan: 'प्लान', planned: 'प्लान्ड', planning: 'प्लानिंग', plans: 'प्लान्स',
  pooja: 'पूजा', present: 'प्रेज़ेंट', print: 'प्रिंट', printed: 'प्रिंटेड', product: 'प्रोडक्ट',
  production: 'प्रोडक्शन', products: 'प्रोडक्ट्स', progress: 'प्रोग्रेस', prototype: 'प्रोटोटाइप',
  quality: 'क्वालिटी', qureshi: 'क़ुरैशी', ramesh: 'रमेश', rates: 'रेट्स', rayon: 'रेयॉन', ready: 'रेडी',
  receive: 'रिसीव', receives: 'रिसीव्स', record: 'रिकॉर्ड', records: 'रिकॉर्ड्स', register: 'रजिस्टर',
  registers: 'रजिस्टर्स', registration: 'रजिस्ट्रेशन', rejected: 'रिजेक्टेड', rejection: 'रिजेक्शन',
  remove: 'रिमूव', removed: 'रिमूव्ड', report: 'रिपोर्ट', reports: 'रिपोर्ट्स', required: 'रिक्वायर्ड',
  reset: 'रीसेट', rework: 'रीवर्क', right: 'राइट', role: 'रोल', roll: 'रोल', rolls: 'रोल्स',
  running: 'रनिंग', saini: 'सैनी', save: 'सेव', screen: 'स्क्रीन', search: 'सर्च', see: 'सी', sees: 'सीज़',
  select: 'सेलेक्ट', selected: 'सेलेक्टेड', send: 'सेंड', sent: 'सेंट', set: 'सेट', sets: 'सेट्स',
  sharma: 'शर्मा', short: 'शॉर्ट', show: 'शो', showing: 'शोइंग', shown: 'शोन', size: 'साइज़',
  sizes: 'साइज़ेज़', skip: 'स्किप', skipped: 'स्किप्ड', slub: 'स्लब', sms: 'एसएमएस', someone: 'समवन',
  something: 'समथिंग', split: 'स्प्लिट', stage: 'स्टेज', stages: 'स्टेजेज़', start: 'स्टार्ट',
  started: 'स्टार्टेड', status: 'स्टेटस', stays: 'स्टेज़', step: 'स्टेप', steps: 'स्टेप्स',
  stitching: 'स्टिचिंग', stock: 'स्टॉक', store: 'स्टोर', straight: 'स्ट्रेट', success: 'सक्सेस',
  suggestion: 'सजेशन', sunita: 'सुनीता', supervisor: 'सुपरवाइज़र', supervisors: 'सुपरवाइज़र्स',
  supplier: 'सप्लायर', swap: 'स्वैप', tab: 'टैब', team: 'टीम', text: 'टेक्स्ट', than: 'दैन', that: 'दैट',
  the: 'द', them: 'देम', there: 'देयर', they: 'दे', this: 'दिस', through: 'थ्रू', time: 'टाइम', to: 'टू',
  today: 'टुडे', total: 'टोटल', totals: 'टोटल्स', try: 'ट्राय', type: 'टाइप', uncut: 'अनकट',
  under: 'अंडर', undo: 'अनडू', unit: 'यूनिट', unknown: 'अननोन', until: 'अनटिल', up: 'अप',
  update: 'अपडेट', updated: 'अपडेटेड', updates: 'अपडेट्स', urgent: 'अर्जेंट', use: 'यूज़', used: 'यूज़्ड',
  uses: 'यूज़ेज़', valid: 'वैलिड', vikas: 'विकास', warning: 'वॉर्निंग', warnings: 'वॉर्निंग्स',
  watch: 'वॉच', week: 'वीक', went: 'वेंट', when: 'वेन', where: 'वेयर', white: 'व्हाइट', who: 'हू',
  with: 'विद', without: 'विदाउट', work: 'वर्क', workflow: 'वर्कफ़्लो', wrong: 'रॉन्ग', yet: 'येट',
  // Dates
  monday: 'मंडे', tuesday: 'ट्यूज़डे', wednesday: 'वेडनेसडे', thursday: 'थर्सडे', friday: 'फ्राइडे',
  saturday: 'सैटरडे', sunday: 'संडे', january: 'जनवरी', february: 'फ़रवरी', march: 'मार्च',
  april: 'अप्रैल', may: 'मे', june: 'जून', july: 'जुलाई', august: 'अगस्त', september: 'सितंबर',
  october: 'अक्टूबर', november: 'नवंबर', december: 'दिसंबर', jan: 'जन', feb: 'फ़र', mar: 'मार',
  apr: 'अप्र', jun: 'जून', jul: 'जुल', aug: 'अग', sep: 'सेप', sept: 'सेप्ट', oct: 'अक्ट', nov: 'नव',
  dec: 'डिस',
};

// Rough sound-based fallback for words that are not in the list, such as names typed in later.
const CONSONANTS: [string, string][] = [
  ['tch', 'च'], ['sh', 'श'], ['ch', 'च'], ['th', 'थ'], ['ph', 'फ'], ['kh', 'ख'], ['gh', 'घ'],
  ['bh', 'भ'], ['dh', 'ध'], ['jh', 'झ'], ['ck', 'क'], ['qu', 'क्व'], ['b', 'ब'], ['c', 'क'], ['d', 'ड'],
  ['f', 'फ'], ['g', 'ग'], ['h', 'ह'], ['j', 'ज'], ['k', 'क'], ['l', 'ल'], ['m', 'म'], ['n', 'न'],
  ['p', 'प'], ['q', 'क'], ['r', 'र'], ['s', 'स'], ['t', 'ट'], ['v', 'व'], ['w', 'व'], ['x', 'क्स'],
  ['y', 'य'], ['z', 'ज़'],
];
const VOWELS: [string, string, string][] = [
  // [spelling, standalone letter, sign after a consonant]
  ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ea', 'ई', 'ी'],
  ['oo', 'ऊ', 'ू'], ['ou', 'औ', 'ौ'], ['a', 'अ', ''], ['e', 'ए', 'े'], ['i', 'इ', 'ि'], ['o', 'ओ', 'ो'],
  ['u', 'उ', 'ु'],
];
const HALANT = '्';

const soundOut = (word: string): string => {
  const w = word.toLowerCase();
  let out = '';
  let afterConsonant = false;
  let i = 0;
  while (i < w.length) {
    const vowel = VOWELS.find(([s]) => w.startsWith(s, i));
    if (vowel) {
      out += afterConsonant ? vowel[2] : vowel[1];
      afterConsonant = false;
      i += vowel[0].length;
      continue;
    }
    const cons = CONSONANTS.find(([s]) => w.startsWith(s, i));
    if (!cons) {
      i += 1;
      continue;
    }
    if (afterConsonant) out += HALANT;
    out += cons[1];
    afterConsonant = true;
    i += cons[0].length;
  }
  return out;
};

const toHindiScript = (word: string): string =>
  word
    .split('-')
    .map((part) => WORDS[part.toLowerCase().replace(/'/g, '')] ?? soundOut(part))
    .join('-');

const WORD = /[A-Za-z]+(?:[-'][A-Za-z]+)*/g;

/** Small connecting words that get no brackets; only the main words do. */
const MINOR_WORDS = new Set(
  (
    'a an the and or but nor so if than that this these those then ' +
    'is are was were be been being am has have had does do did done can could will would should may might must ' +
    'of to in on at by for from with without into onto through across above under after before until up out off ' +
    'over about as per incl ' +
    'i it its they them their there here who what when where which you your we our he she his her me my ' +
    'not no yet now only always already again just also all every some any one another someone something nothing'
  ).split(' '),
);

/** Leaves small words, codes (SKU, XL), units (m), emails and web addresses as they are. */
const shouldSkip = (word: string, text: string, index: number): boolean => {
  if (MINOR_WORDS.has(word.toLowerCase())) return true;
  if (word.length === 1) return true;
  if (word.length > 1 && word === word.toUpperCase()) return true;
  const before = text[index - 1] ?? '';
  const after = text[index + word.length] ?? '';
  return /[\w@./]/.test(before) || /[\w@]/.test(after) || (after === '.' && /\w/.test(text[index + word.length + 1] ?? ''));
};

/** Adds the Hindi-letter spelling in brackets after every English word in `text`. */
export const withHindiScript = (text: string): string =>
  text.replace(WORD, (word, index: number) =>
    shouldSkip(word, text, index) ? word : `${word} (${toHindiScript(word)})`,
  );
