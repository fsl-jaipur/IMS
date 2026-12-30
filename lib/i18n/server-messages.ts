/**
 * Hindi for the messages the EMS backend sends (stored procedures and API).
 * Fixed messages are matched exactly; messages with numbers use a pattern.
 * Anything not listed is shown as the backend sent it.
 */

const EXACT: Record<string, string> = {
  // login and access
  'Please log in.': 'कृपया लॉग इन करें।',
  'Your session has expired. Please log in again.': 'आपका सत्र समाप्त हो गया है। कृपया फिर से लॉग इन करें।',
  'You do not have permission for this action.': 'आपको यह काम करने की अनुमति नहीं है।',
  'Wrong email or password.': 'ईमेल या पासवर्ड गलत है।',
  'Too many requests, please try again later.': 'बहुत अधिक प्रयास हुए, कृपया थोड़ी देर बाद फिर कोशिश करें।',
  // general
  'Not found.': 'नहीं मिला।',
  'Route not found.': 'यह पता मौजूद नहीं है।',
  'Some fields are missing or invalid.': 'कुछ जानकारी खाली है या सही नहीं है।',
  'This record already exists.': 'यह रिकॉर्ड पहले से मौजूद है।',
  'The numbers entered break a production rule (check quantities).':
    'डाली गई संख्याएँ प्रोडक्शन के नियम के खिलाफ़ हैं (क्वांटिटी जाँचें)।',
  'Something went wrong. Please try again.': 'कुछ गड़बड़ हो गई। कृपया फिर से कोशिश करें।',
  'Nothing to update.': 'बदलने के लिए कुछ नहीं है।',
  'Could not reach the server. Check that the backend is running.':
    'सर्वर से संपर्क नहीं हो सका। जाँचें कि बैकएंड चल रहा है।',
  // users
  'You cannot deactivate or demote your own account.': 'आप अपना खुद का खाता बंद नहीं कर सकते या उसकी भूमिका कम नहीं कर सकते।',
  'User not found.': 'यूज़र नहीं मिला।',
  'Invalid user id.': 'यूज़र आईडी सही नहीं है।',
  'Password must be at least 8 characters.': 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
  'Enter a 10-digit mobile number': '10 अंकों का मोबाइल नंबर डालें',
  // products and images
  'Product not found.': 'प्रोडक्ट नहीं मिला।',
  'Product image is required.': 'प्रोडक्ट की फ़ोटो ज़रूरी है।',
  'Image is required.': 'फ़ोटो ज़रूरी है।',
  'Only JPG, PNG or WEBP images are allowed.': 'केवल JPG, PNG या WEBP फ़ोटो चलेगी।',
  'Image is too large (max 5 MB).': 'फ़ोटो बहुत बड़ी है (अधिकतम 5 MB)।',
  'Product ID can use letters, numbers, - and _ only.': 'प्रोडक्ट आईडी में केवल अक्षर, अंक, - और _ हो सकते हैं।',
  'Product ID is required.': 'प्रोडक्ट आईडी ज़रूरी है।',
  // raw material
  'Meters received must be more than 0.': 'रिसीव हुआ कपड़ा 0 मीटर से ज़्यादा होना चाहिए।',
  'Rejected meters must be between 0 and meters received.': 'रिजेक्ट मीटर 0 और रिसीव हुए मीटर के बीच होने चाहिए।',
  'A reason is required for rejected fabric.': 'रिजेक्ट कपड़े का कारण लिखना ज़रूरी है।',
  'Unknown bundle (use Top, Bottom or Dupatta).': 'गलत बंडल (टॉप, बॉटम या दुपट्टा चुनें)।',
  'Each bundle (Top, Bottom, Dupatta) can appear only once per request.':
    'एक बार में हर बंडल (टॉप, बॉटम, दुपट्टा) केवल एक बार डालें।',
  // production
  'Unknown stage.': 'गलत डिपार्टमेंट।',
  'Unknown department for this action.': 'इस काम के लिए गलत डिपार्टमेंट।',
  'Unknown item (use Top, Bottom or Dupatta).': 'गलत आइटम (टॉप, बॉटम या दुपट्टा चुनें)।',
  'Unknown size (use M, ML, XL or XXL).': 'गलत साइज़ (M, ML, XL या XXL चुनें)।',
  'The server sent a history this app cannot read.': 'सर्वर से आई हिस्ट्री यह ऐप पढ़ नहीं सका।',
  'The server sent a product list this app cannot read.': 'सर्वर से आई प्रोडक्ट की लिस्ट यह ऐप पढ़ नहीं सका।',
  'The server sent raw material this app cannot read.': 'सर्वर से आया रॉ मटेरियल का डेटा यह ऐप पढ़ नहीं सका।',
  'Only full sets can go to Stitching: 1 Top + 1 Bottom of the same size + 1 Dupatta.': 'सिर्फ़ पूरे सेट स्टिचिंग में जा सकते हैं: एक ही साइज़ का 1 टॉप + 1 बॉटम + 1 दुपट्टा।',
  'The server sent job work types this app cannot read.': 'सर्वर से आए काम के टाइप यह ऐप पढ़ नहीं सका।',
  'The server sent a report this app cannot read.': 'सर्वर से आई रिपोर्ट यह ऐप पढ़ नहीं सका।',
  'The server sent stock this app cannot read.': 'सर्वर से आया स्टॉक यह ऐप पढ़ नहीं सका।',
  'The server sent garment categories this app cannot read.': 'सर्वर से आई गारमेंट कैटेगरी यह ऐप पढ़ नहीं सका।',
  'The server sent rejected pieces this app cannot read.': 'सर्वर से आए रिजेक्ट पीस यह ऐप पढ़ नहीं सका।',
  'The server sent set numbers this app cannot read.': 'सर्वर से आए सेट के नंबर यह ऐप पढ़ नहीं सका।',
  'The server sent cutting numbers this app cannot read.': 'सर्वर से आए कटिंग के नंबर यह ऐप पढ़ नहीं सका।',
  'Unknown size.': 'गलत साइज़।',
  'Choose the size.': 'साइज़ चुनें।',
  'Cutting has no sizes. Sizes are chosen in Stitching.': 'कटिंग में साइज़ नहीं होता। साइज़ स्टिचिंग में चुना जाता है।',
  'Stitching receives pieces without a size. The size is chosen when giving them to a tailor.':
    'स्टिचिंग में पीस बिना साइज़ के रिसीव होते हैं। साइज़ दर्ज़ी को देते समय चुना जाता है।',
  'This entry was already submitted (duplicate request).': 'यह एंट्री पहले ही जमा हो चुकी है (दोबारा भेजी गई)।',
  'Enter pieces cut and/or rejected (no negative numbers).': 'कटे और/या रिजेक्ट पीस डालें (माइनस संख्या नहीं)।',
  'A reason is required for rejected pieces.': 'रिजेक्ट पीस का कारण लिखना ज़रूरी है।',
  'Material used cannot be negative.': 'इस्तेमाल हुआ कपड़ा माइनस में नहीं हो सकता।',
  'Receive the fabric bundle for this item before cutting.': 'कटिंग से पहले इस आइटम का कपड़ा बंडल रिसीव करें।',
  'Material used is more than the fabric left in this bundle.': 'इस्तेमाल हुआ कपड़ा इस बंडल में बचे कपड़े से ज़्यादा है।',
  'Quantity must be more than 0.': 'क्वांटिटी 0 से ज़्यादा होनी चाहिए।',
  'Cutting does not receive pieces - use the cutting entry.': 'कटिंग डिपार्टमेंट पीस रिसीव नहीं करता - कटिंग एंट्री का इस्तेमाल करें।',
  'This department does not assign pieces to workers.': 'यह डिपार्टमेंट कारीगरों को पीस असाइन नहीं करता।',
  'No pieces have been received for this item and size yet.': 'इस आइटम और साइज़ के कोई पीस अभी तक रिसीव नहीं हुए हैं।',
  'Choose a tailor.': 'दर्ज़ी चुनें।',
  'Employee not found.': 'कर्मचारी नहीं मिला।',
  'Enter completed and/or rejected pieces (no negative numbers).': 'पूरे और/या रिजेक्ट पीस डालें (माइनस संख्या नहीं)।',
  'Assignment not found.': 'असाइन किया गया काम नहीं मिला।',
  'Use the cutting entry for cutting.': 'कटिंग के लिए कटिंग एंट्री का इस्तेमाल करें।',
  'In this department, pieces are completed through worker assignments.':
    'इस डिपार्टमेंट में पीस कारीगरों को असाइन किए गए काम से ही पूरे होते हैं।',
  'Record cutting rejections with the cutting entry.': 'कटिंग के रिजेक्ट पीस कटिंग एंट्री में ही डालें।',
  'This is the last department - finished pieces are packed, not transferred.':
    'यह आख़िरी डिपार्टमेंट है - तैयार पीस पैक होते हैं, आगे नहीं भेजे जाते।',
  'No pieces are ready in this department for this item and size.': 'इस डिपार्टमेंट में इस आइटम और साइज़ के कोई पीस रेडी नहीं हैं।',
  'Only stitching and job work have assignments.': 'काम असाइन करना सिर्फ़ स्टिचिंग और जॉब वर्क में होता है।',
  'Each item + size can appear only once per request.': 'एक बार में हर आइटम + साइज़ केवल एक बार डालें।',
  // cutting by parts, lining
  'Unknown part.': 'गलत पार्ट।',
  'This style has no lining for this item.': 'इस स्टाइल में इस आइटम की लाइनिंग नहीं है।',
  'Fabric used must be more than 0 meters.': 'इस्तेमाल हुआ कपड़ा 0 मीटर से ज़्यादा होना चाहिए।',
  'Enter the pieces cut or the fabric used.': 'कटे पीस या इस्तेमाल हुआ कपड़ा भरें।',
  'Each part can appear only once per request.': 'एक बार में हर पार्ट केवल एक बार डालें।',
  'Each fabric bundle can appear only once per request.': 'एक बार में हर कपड़े का बंडल केवल एक बार डालें।',
  'More sets were already sent to Stitching than this would leave.': 'इससे जितने सेट बचेंगे, उससे ज़्यादा पहले ही स्टिचिंग को भेजे जा चुके हैं।',
  'Top lining cannot be changed: Top has already been cut.': 'टॉप की लाइनिंग नहीं बदल सकती: टॉप कट चुका है।',
  'Bottom lining cannot be changed: Bottom has already been cut.': 'बॉटम की लाइनिंग नहीं बदल सकती: बॉटम कट चुका है।',
  'Send hasTopLining and/or hasBottomLining.': 'टॉप या बॉटम की लाइनिंग चुनें।',
  // sizes
  'Enter the size.': 'साइज़ भरें।',
  'Keep the size under 10 characters.': 'साइज़ 10 अक्षरों से छोटा रखें।',
  'A size can use letters, numbers, space, + and - only.': 'साइज़ में केवल अक्षर, अंक, स्पेस, + और - हो सकते हैं।',
  'Keep at least one size.': 'कम से कम एक साइज़ रखें।',
  'Size not found.': 'साइज़ नहीं मिला।',
};

const STAGE_HI: Record<string, string> = {
  cutting: 'कटिंग',
  stitching: 'स्टिचिंग',
  'job work': 'जॉब वर्क',
  finishing: 'फ़िनिशिंग',
};

const FABRIC_HI: Record<string, string> = {
  Top: 'टॉप',
  Bottom: 'बॉटम',
  Dupatta: 'दुपट्टा',
  'Top Lining': 'टॉप लाइनिंग',
  'Bottom Lining': 'बॉटम लाइनिंग',
};
const fabric = (name: string) => FABRIC_HI[name] ?? name;
const UNIT_HI: Record<string, string> = { m: 'मी', meters: 'मीटर', pieces: 'पीस' };
const unit = (name: string) => UNIT_HI[name] ?? name;

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [
    /^Cannot receive (\d+) pieces: the previous department has sent (\d+) and (\d+) were already received\.$/,
    (q, s, r) => `${q} पीस रिसीव नहीं किए जा सकते: पिछले डिपार्टमेंट ने ${s} भेजे हैं और ${r} पहले ही रिसीव हो चुके हैं।`,
  ],
  [/^Only (\d+) pieces are waiting to be assigned\.$/, (n) => `केवल ${n} पीस असाइन करने के लिए बचे हैं।`],
  [/^Only (\d+) pieces are still open on this assignment\.$/, (n) => `इस असाइन किए गए काम में केवल ${n} पीस बाकी हैं।`],
  [/^Only (\d+) pieces are waiting in this department\.$/, (n) => `इस डिपार्टमेंट में केवल ${n} पीस बाकी हैं।`],
  [
    /^Only (\d+) pieces can be rejected here \(reject assigned pieces on the worker's assignment\)\.$/,
    (n) => `यहाँ केवल ${n} पीस रिजेक्ट हो सकते हैं (असाइन किए गए पीस कारीगर के काम में रिजेक्ट करें)।`,
  ],
  [/^Only (\d+) pieces can be rejected here\.$/, (n) => `यहाँ केवल ${n} पीस रिजेक्ट हो सकते हैं।`],
  [/^Only (\d+) finished pieces are ready to send\.$/, (n) => `केवल ${n} तैयार पीस भेजने के लिए हैं।`],
  [/^Only (\d+) complete sets are ready to send\.$/, (n) => `केवल ${n} पूरे सेट भेजने के लिए रेडी हैं।`],
  [/^Size (.+) already exists\.$/, (size) => `साइज़ ${size} पहले से है।`],
  [
    /^Size (.+) cannot be hidden: (\d+) pieces of this size are still in production\.$/,
    (size, n) => `साइज़ ${size} छिपाया नहीं जा सकता: इस साइज़ के ${n} पीस अभी प्रोडक्शन में हैं।`,
  ],
  [/^Product ID (.+) is already registered\.$/, (code) => `प्रोडक्ट आईडी ${code} पहले से है।`],
  [
    /^Only the (.+) manager or an admin can do this\.$/,
    (stage) => `यह काम केवल ${STAGE_HI[stage] ?? stage} मैनेजर या एडमिन कर सकते हैं।`,
  ],
  // stock of leftover fabric
  [/^Only ([\d.]+) (m|pieces) of (.+) are in stock for (.+)\.$/, (n, u, f, code) => `${code} का सिर्फ़ ${n} ${unit(u)} ${fabric(f)} स्टॉक में है।`],
  [/^(\S+) has no (.+), so it cannot take .+ fabric\.$/, (code, f) => `${code} में ${fabric(f)} नहीं है, इसलिए वह ${fabric(f)} का कपड़ा नहीं ले सकता।`],
  [
    /^The (.+) fabric of (.+) is counted in (pieces|meters), but this stock is in (pieces|meters)\.$/,
    (f, code, own, stock) => `${code} का ${fabric(f)} ${unit(own)} में गिना जाता है, लेकिन यह स्टॉक ${unit(stock)} में है।`,
  ],
  [
    /^([\d.]+) (m|pieces) of (.+) were sent to Cutting and not yet received\. Receive them in Cutting first\.$/,
    (n, u, f) => `${n} ${unit(u)} ${fabric(f)} कटिंग को भेजा गया है पर अभी रिसीव नहीं हुआ। पहले उसे कटिंग में रिसीव करें।`,
  ],
  [
    /^Cutting of the (.+) fabric is finished and its leftover went to stock\. Cancel that stock entry to open it again\.$/,
    (f) => `${fabric(f)} की कटिंग पूरी हो चुकी है और बचा हुआ कपड़ा स्टॉक में है। फिर से खोलने के लिए वह स्टॉक एंट्री कैंसिल करें।`,
  ],
  [/^Request failed \((\d+)\)\.$/, (n) => `अनुरोध असफल रहा (${n})।`],
];

/** Hindi for a backend message, or the message unchanged when it is not known. */
export const translateServerMessage = (message: string): string => {
  const trimmed = message.trim();
  if (EXACT[trimmed]) return EXACT[trimmed];
  for (const [re, make] of PATTERNS) {
    const m = trimmed.match(re);
    if (m) return make(...m.slice(1));
  }
  return message;
};

export const KNOWN_SERVER_MESSAGES = Object.keys(EXACT);
