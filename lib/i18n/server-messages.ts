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
    'डाली गई संख्याएँ उत्पादन के नियम के खिलाफ़ हैं (मात्रा जाँचें)।',
  'Something went wrong. Please try again.': 'कुछ गड़बड़ हो गई। कृपया फिर से कोशिश करें।',
  'Nothing to update.': 'बदलने के लिए कुछ नहीं है।',
  'Could not reach the server. Check that the backend is running.':
    'सर्वर से संपर्क नहीं हो सका। जाँचें कि बैकएंड चल रहा है।',
  // users
  'You cannot deactivate or demote your own account.': 'आप अपना खुद का खाता बंद नहीं कर सकते या उसकी भूमिका कम नहीं कर सकते।',
  'User not found.': 'उपयोगकर्ता नहीं मिला।',
  'Invalid user id.': 'उपयोगकर्ता आईडी सही नहीं है।',
  'Password must be at least 8 characters.': 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
  'Enter a 10-digit mobile number': '10 अंकों का मोबाइल नंबर डालें',
  // products and images
  'Product not found.': 'उत्पाद नहीं मिला।',
  'Product image is required.': 'उत्पाद की फ़ोटो ज़रूरी है।',
  'Image is required.': 'फ़ोटो ज़रूरी है।',
  'Only JPG, PNG or WEBP images are allowed.': 'केवल JPG, PNG या WEBP फ़ोटो चलेगी।',
  'Image is too large (max 5 MB).': 'फ़ोटो बहुत बड़ी है (अधिकतम 5 MB)।',
  'Product ID can use letters, numbers, - and _ only.': 'उत्पाद आईडी में केवल अक्षर, अंक, - और _ हो सकते हैं।',
  'Product ID is required.': 'उत्पाद आईडी ज़रूरी है।',
  // raw material
  'Meters received must be more than 0.': 'मिला हुआ कपड़ा 0 मीटर से ज़्यादा होना चाहिए।',
  'Rejected meters must be between 0 and meters received.': 'रिजेक्ट मीटर 0 और मिले हुए मीटर के बीच होने चाहिए।',
  'A reason is required for rejected fabric.': 'रिजेक्ट कपड़े का कारण लिखना ज़रूरी है।',
  'Unknown bundle (use Top, Bottom or Dupatta).': 'गलत बंडल (टॉप, बॉटम या दुपट्टा चुनें)।',
  'Each bundle (Top, Bottom, Dupatta) can appear only once per request.':
    'एक बार में हर बंडल (टॉप, बॉटम, दुपट्टा) केवल एक बार डालें।',
  // production
  'Unknown stage.': 'गलत विभाग।',
  'Unknown department for this action.': 'इस काम के लिए गलत विभाग।',
  'Unknown item (use Top, Bottom or Dupatta).': 'गलत आइटम (टॉप, बॉटम या दुपट्टा चुनें)।',
  'Unknown size (use M, ML, XL or XXL).': 'गलत साइज़ (M, ML, XL या XXL चुनें)।',
  'This entry was already submitted (duplicate request).': 'यह एंट्री पहले ही जमा हो चुकी है (दोबारा भेजी गई)।',
  'Enter pieces cut and/or rejected (no negative numbers).': 'कटे और/या रिजेक्ट पीस डालें (माइनस संख्या नहीं)।',
  'A reason is required for rejected pieces.': 'रिजेक्ट पीस का कारण लिखना ज़रूरी है।',
  'Material used cannot be negative.': 'इस्तेमाल हुआ कपड़ा माइनस में नहीं हो सकता।',
  'Receive the fabric bundle for this item before cutting.': 'कटिंग से पहले इस आइटम का कपड़ा बंडल प्राप्त करें।',
  'Material used is more than the fabric left in this bundle.': 'इस्तेमाल हुआ कपड़ा इस बंडल में बचे कपड़े से ज़्यादा है।',
  'Quantity must be more than 0.': 'मात्रा 0 से ज़्यादा होनी चाहिए।',
  'Cutting does not receive pieces - use the cutting entry.': 'कटिंग विभाग पीस प्राप्त नहीं करता - कटिंग एंट्री का इस्तेमाल करें।',
  'This department does not assign pieces to workers.': 'यह विभाग कारीगरों को पीस नहीं सौंपता।',
  'No pieces have been received for this item and size yet.': 'इस आइटम और साइज़ के कोई पीस अभी तक नहीं मिले हैं।',
  'Choose a tailor.': 'दर्ज़ी चुनें।',
  'Employee not found.': 'कर्मचारी नहीं मिला।',
  'Enter completed and/or rejected pieces (no negative numbers).': 'पूरे और/या रिजेक्ट पीस डालें (माइनस संख्या नहीं)।',
  'Assignment not found.': 'सौंपा गया काम नहीं मिला।',
  'Use the cutting entry for cutting.': 'कटिंग के लिए कटिंग एंट्री का इस्तेमाल करें।',
  'In this department, pieces are completed through worker assignments.':
    'इस विभाग में पीस कारीगरों को सौंपे गए काम से ही पूरे होते हैं।',
  'Record cutting rejections with the cutting entry.': 'कटिंग के रिजेक्ट पीस कटिंग एंट्री के साथ ही दर्ज करें।',
  'This is the last department - finished pieces are packed, not transferred.':
    'यह आख़िरी विभाग है - तैयार पीस पैक होते हैं, आगे नहीं भेजे जाते।',
  'No pieces are ready in this department for this item and size.': 'इस विभाग में इस आइटम और साइज़ के कोई पीस तैयार नहीं हैं।',
  'Each item + size can appear only once per request.': 'एक बार में हर आइटम + साइज़ केवल एक बार डालें।',
};

const STAGE_HI: Record<string, string> = {
  cutting: 'कटिंग',
  stitching: 'सिलाई',
  'hand job': 'हैंड वर्क',
  finishing: 'फ़िनिशिंग',
};

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [
    /^Cannot receive (\d+) pieces: the previous department has sent (\d+) and (\d+) were already received\.$/,
    (q, s, r) => `${q} पीस प्राप्त नहीं किए जा सकते: पिछले विभाग ने ${s} भेजे हैं और ${r} पहले ही प्राप्त हो चुके हैं।`,
  ],
  [/^Only (\d+) pieces are waiting to be assigned\.$/, (n) => `केवल ${n} पीस सौंपने के लिए बचे हैं।`],
  [/^Only (\d+) pieces are still open on this assignment\.$/, (n) => `इस सौंपे गए काम में केवल ${n} पीस बाकी हैं।`],
  [/^Only (\d+) pieces are waiting in this department\.$/, (n) => `इस विभाग में केवल ${n} पीस बाकी हैं।`],
  [
    /^Only (\d+) pieces can be rejected here \(reject assigned pieces on the worker's assignment\)\.$/,
    (n) => `यहाँ केवल ${n} पीस रिजेक्ट हो सकते हैं (सौंपे गए पीस कारीगर के काम में रिजेक्ट करें)।`,
  ],
  [/^Only (\d+) pieces can be rejected here\.$/, (n) => `यहाँ केवल ${n} पीस रिजेक्ट हो सकते हैं।`],
  [/^Only (\d+) finished pieces are ready to send\.$/, (n) => `केवल ${n} तैयार पीस भेजने के लिए हैं।`],
  [/^Product ID (.+) is already registered\.$/, (code) => `उत्पाद आईडी ${code} पहले से दर्ज है।`],
  [
    /^Only the (.+) manager or an admin can do this\.$/,
    (stage) => `यह काम केवल ${STAGE_HI[stage] ?? stage} मैनेजर या एडमिन कर सकते हैं।`,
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
