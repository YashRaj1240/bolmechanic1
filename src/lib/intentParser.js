// BolMechanic - Intent Parser
// Parses English, Hinglish, and Devanagari Hindi voice input into structured goal-aware intents

import { dtcDatabase, vehicleDatabase, partsDatabase } from '../data/dtcDatabase.js';

const DEVANAGARI_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };

const DEVANAGARI_REPLACEMENTS = [
  [/रुपये|रुपया|रुपए/g, 'rupaye'],
  [/वोल्ट्स|वोल्ट/g, 'volts'],
  [/ओम्स|ओम/g, 'ohms'],
  [/पिन/g, 'pin'],
  [/बिल/g, 'bill'],
  [/लेबर|मजदूरी/g, 'labour'],
  [/ऑयल फिल्टर|तेल फिल्टर/g, 'oil filter'],
  [/स्पार्क प्लग/g, 'spark plug'],
  [/इग्निशन कॉइल/g, 'ignition coil'],
  [/एयर फिल्टर/g, 'air filter'],
  [/ब्रेक पैड/g, 'brake pad'],
  [/क्लच प्लेट/g, 'clutch plate'],
  [/बैटरी/g, 'battery'],
  [/कूलेंट/g, 'coolant'],
  [/स्विफ्ट डिजायर/g, 'swift dzire'],
  [/स्विफ्ट/g, 'swift'],
  [/स्कॉर्पियो/g, 'scorpio'],
  [/पिकअप/g, 'pickup'],
  [/चेक इंजन लाइट/g, 'check engine light'],
  [/गाड़ी|गाडी/g, 'gaadi'],
  [/कांप/g, 'kaamp'],
  [/भेज दो/g, 'bhej do'],
  [/व्हाट्सएप/g, 'whatsapp'],
  [/बनाओ|बना दो/g, 'banao'],
  [/शुक्रिया|धन्यवाद/g, 'shukriya'],
  [/बस इतना ही/g, 'bas itna hi'],
  [/हाँ|हां/g, 'haan'],
  [/नहीं/g, 'nahi'],
  [/ठीक है/g, 'theek hai'],
  [/आ रहा है/g, 'aa raha hai'],
  [/हो रहा है/g, 'ho raha hai'],
  [/रमेश/g, 'ramesh'],
  [/शर्मा/g, 'sharma'],
  [/जी/g, 'ji'],
  [/के लिए/g, 'ke liye'],
  [/का|की|के/g, 'ka'],
  [/में/g, 'me'],
  [/पर|पे/g, 'pe'],
  [/और/g, 'aur'],
];

export function normalizeSpeechText(rawText) {
  let text = String(rawText || '');
  text = text.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d);
  for (const [pattern, replacement] of DEVANAGARI_REPLACEMENTS) {
    text = text.replace(pattern, ` ${replacement} `);
  }
  // Speech-to-text typo & accent fixes common in Indian garages:
  text = text.replace(/\bengineer\b/gi, 'engine');
  text = text.replace(/\binjin\b/gi, 'engine');
  text = text.replace(/\banjan\b/gi, 'engine');
  text = text.replace(/\bengin\b/gi, 'engine');
  return text.replace(/\s+/g, ' ').trim();
}

// Detect whether user spoke in English ('en') or Hindi/Hinglish ('hi')
// Note: Avoid matching common English words like 'are', 'nah', or standalone 'me'.
export function detectLanguage(rawText) {
  const str = String(rawText || '').trim();
  if (/[\u0900-\u097F]/.test(str)) {
    return 'hi';
  }
  const unambiguousHinglish = /\b(hai|hain|mein|ka|ki|ke|ko|pe|par|aa raha|ho raha|raha|rahi|karo|banao|bana|bhej|rupaye|rupiya|haan|haa|nahi|nahin|ustaad|gaadi|kaamp|kya|kitna|chahiye|theek|ji|sirf|aur|liye|pehle|karein|dikha|mila|baaki|hisaab|mehnat|aaj|shukriya|dhanyavaad|bas|itna|agla|dobara|batao|samajh|chalta|kharab|laga|diya|gaya|yaar|yaara|yara|bhai|bhaiya|arre|arey|arrey|are\s+(?:bhai|yaar|bhaiya|ustaad|suno))\b/i;
  const locativeMe = /\b(gaadi|car|bike|engine|cylinder|idle|account|bill|pin\s*\d+|is|us)\s+me\b/i;
  if (unambiguousHinglish.test(str) || locativeMe.test(str)) {
    return 'hi';
  }
  return 'en';
}

function extractDTC(text) {
  const match = text.match(/\b[Pp]\s*0?\s*(\d{3,4})\b/);
  if (match) {
    const code = 'P0' + match[1].slice(-3);
    return code.toUpperCase();
  }
  return null;
}

function extractVehicle(text) {
  const lower = text.toLowerCase();
  let bestMatch = null;
  let bestLen = 0;

  for (const vehicle of vehicleDatabase) {
    for (const alias of vehicle.aliases) {
      if (lower.includes(alias) && alias.length > bestLen) {
        bestMatch = vehicle;
        bestLen = alias.length;
      }
    }
  }

  // Dynamic generic vehicle pattern for unlisted cars (e.g. "gadi to Tata Sierra hai", "model X hai")
  if (!bestMatch) {
    const genericMatch = lower.match(/(?:gadi|gaadi|car|vehicle|model)\s*(?:to|hai|ka|ki)?\s+([A-Za-z0-9\-]+(?:\s+[A-Za-z0-9\-]+)?)(?:\s+(?:hai|aapka|aayi|tha|thi|me))?/i);
    if (genericMatch && genericMatch[1]) {
      const candidate = genericMatch[1].trim();
      const skipWords = [
        'kharab', 'kaise', 'theek', 'kya', 'problem', 'acha', 'accha', 'nahi', 'nahin', 'kuch', 
        'parts', 'part', 'start', 'breakdown', 'noise', 'awaaz', 'awaz', 'sound', 'engine', 
        'engineer', 'service', 'oil', 'badalna', 'badal', 'change', 'replace', 'karun', 
        'karein', 'karna', 'hai', 'to', 'me', 'mein', 'aa', 'rahi', 'raha', 'hota', 'hote',
        'chahiye', 'batao', 'dekho', 'bana', 'banao', 'bill', 'lebar', 'labour', 'check', 'iska'
      ];
      const words = candidate.toLowerCase().split(/\s+/);
      const hasSkipWord = words.some(w => skipWords.includes(w));
      if (!hasSkipWord && candidate.length > 2) {
        bestMatch = { name: candidate.charAt(0).toUpperCase() + candidate.slice(1), brand: 'Vehicle', variants: [], aliases: [candidate.toLowerCase()] };
      }
    }
  }

  let fuel = null;
  const fuelKeywords = {
    petrol: ['petrol', 'gasoline'],
    diesel: ['diesel', 'crdi', 'tdci', 'mhawk', 'fiat engine'],
    CNG: ['cng', 'gas kit'],
    EV: ['ev', 'electric'],
  };

  for (const [fuelType, keywords] of Object.entries(fuelKeywords)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        fuel = fuelType;
        break;
      }
    }
  }

  if (bestMatch) {
    return { ...bestMatch, fuel };
  }
  return null;
}

function extractPriceMentions(text) {
  const mentions = [];
  const patterns = [
    /(\d+)\s*(?:rupaye|rupees|rupiya|rs\.?|₹)/gi,
    /(?:rupaye|rupees|rupiya|rs\.?|₹)\s*(\d+)/gi,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const amount = parseInt(match[1], 10);
      if (amount > 0 && amount < 100000) {
        mentions.push({ amount, index: match.index, end: match.index + match[0].length, explicit: true });
      }
    }
  }

  const standalonePattern = /\b(\d{2,5})\b/g;
  let match;
  while ((match = standalonePattern.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const amount = parseInt(match[1], 10);
    if (amount < 50 || amount > 50000) continue;

    const overlapsExplicit = mentions.some((m) => !(end <= m.index || start >= m.end));
    if (overlapsExplicit) continue;

    const before = text.slice(Math.max(0, start - 6), start).toLowerCase();
    const after = text.slice(end, Math.min(text.length, end + 6)).toLowerCase();
    if (/(?:p0|bs|xuv|alto\s*|pin\s*|step\s*)$/.test(before)) continue;
    if (/^\s*(?:cc|v|volt|ohm|psi|mm|km)\b/.test(after)) continue;

    mentions.push({ amount, index: start, end, explicit: false });
  }

  mentions.sort((a, b) => a.index - b.index);
  return mentions;
}

function extractPrices(text) {
  return extractPriceMentions(text).map((m) => m.amount);
}

function extractCustomerName(text) {
  const patterns = [
    /(\w+)\s*ji\s+(?:ka|ki|ke|ko)/i,
    /(\w+)\s+(?:ka|ki|ke)\s+(?:bill|hisaab|receipt)/i,
    /(\w+)\s+ke\s+liye/i,
    /(\w+)\s+(?:ka|ki)\s+(?:gaadi|car|bike|scooty|vehicle)/i,
    /(?:bill|invoice|receipt)\s+(?:for|to)\s+(?:customer\s+)?([A-Za-z]+)/i,
    /\bfor\s+(?:customer\s+)?([A-Za-z]+)\b/i,
    /\bto\s+customer\s+([A-Za-z]+)\b/i,
    /\bcustomer\s+(?:name\s+is\s+|is\s+)?([A-Za-z]+)/i,
    /(?:customer|naam)\s+(?:hai\s+)?([A-Za-z]+)/i,
  ];

  const nonNames = [
    'ek', 'do', 'teen', 'yeh', 'woh', 'kya', 'aur', 'ab', 'toh', 'uska', 'iska',
    'is', 'us', 'mere', 'mera', 'upar', 'ka', 'ki', 'ke', 'labour', 'labor', 'total',
    'the', 'this', 'that', 'my', 'car', 'bike', 'vehicle', 'customer', 'me', 'a', 'an',
    'now', 'here', 'whatsapp', 'bill', 'payment', 'today', 'service',
    'change', 'check', 'inspect', 'replace', 'clean', 'start', 'make', 'do', 'see', 'pay',
    'get', 'take', 'go', 'give', 'have', 'want', 'need', 'know', 'tell', 'ask', 'buy', 'fit', 'test',
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const name = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
      if (!nonNames.includes(name.toLowerCase()) && name.length > 1) {
        return name;
      }
    }
  }
  return null;
}

function extractBillingItems(text) {
  const lower = text.toLowerCase();
  const priceMentions = extractPriceMentions(text);
  const usedPrices = new Set();
  const matchedEntities = [];

  const labourRegex = /\b(?:labour|labor|mehnat|kaam ka paisa)\b/i;
  const labourMatch = labourRegex.exec(lower);
  if (labourMatch) {
    matchedEntities.push({
      name: 'Labour Charge',
      index: labourMatch.index,
      end: labourMatch.index + labourMatch[0].length,
      defaultPrice: 400,
    });
  }

  const sortedParts = [...partsDatabase].sort((a, b) => {
    const maxA = Math.max(...a.aliases.map((x) => x.length));
    const maxB = Math.max(...b.aliases.map((x) => x.length));
    return maxB - maxA;
  });

  const claimedSpans = [];
  for (const part of sortedParts) {
    const sortedAliases = [...part.aliases].sort((a, b) => b.length - a.length);
    for (const alias of sortedAliases) {
      const idx = lower.indexOf(alias);
      if (idx !== -1) {
        const end = idx + alias.length;
        const overlaps = claimedSpans.some((s) => !(end <= s.start || idx >= s.end));
        if (!overlaps) {
          claimedSpans.push({ start: idx, end });
          matchedEntities.push({
            name: part.name,
            index: idx,
            end,
            defaultPrice: part.avgPrice,
          });
          break;
        }
      }
    }
  }

  matchedEntities.sort((a, b) => a.index - b.index);

  const items = matchedEntities.map((entity, i) => {
    const prevEnd = i > 0 ? matchedEntities[i - 1].end || matchedEntities[i - 1].index : 0;
    const nextStart = i < matchedEntities.length - 1 ? matchedEntities[i + 1].index : text.length;
    const entityEnd = entity.end || entity.index + entity.name.length;

    const afterSlice = text.slice(entityEnd, nextStart);
    const sepAfterRel = afterSlice.search(/[,;\n]|\baur\b|\band\b/i);
    const clauseEnd = sepAfterRel !== -1 ? entityEnd + sepAfterRel : nextStart;

    const beforeSlice = text.slice(prevEnd, entity.index);
    const sepMatches = [...beforeSlice.matchAll(/[,;\n]|\baur\b|\band\b/gi)];
    const clauseStart =
      sepMatches.length > 0
        ? prevEnd + sepMatches[sepMatches.length - 1].index + sepMatches[sepMatches.length - 1][0].length
        : prevEnd;

    let chosenIdx = -1;
    for (let p = 0; p < priceMentions.length; p++) {
      if (usedPrices.has(p)) continue;
      if (priceMentions[p].index >= entityEnd && priceMentions[p].index <= clauseEnd) {
        chosenIdx = p;
        break;
      }
    }
    if (chosenIdx === -1) {
      for (let p = priceMentions.length - 1; p >= 0; p--) {
        if (usedPrices.has(p)) continue;
        if (priceMentions[p].index >= clauseStart && priceMentions[p].end <= entity.index + 2) {
          chosenIdx = p;
          break;
        }
      }
    }

    let assignedPrice = entity.defaultPrice;
    if (chosenIdx !== -1) {
      assignedPrice = priceMentions[chosenIdx].amount;
      usedPrices.add(chosenIdx);
    }

    return { name: entity.name, price: assignedPrice };
  });

  if (items.length === 0 && priceMentions.length > 0) {
    for (const pm of priceMentions) {
      items.push({ name: 'Service Charge', price: pm.amount });
    }
  }

  return items;
}

function extractReading(text) {
  // Strip out pin numbers first so "pin 2" or "pin 3" is not confused with measured values
  const cleanedText = text.replace(/\bpin\s*\d+\b/gi, '');

  const voltMatch = cleanedText.match(/\b([\d.]+)\s*(?:volts?|v)\b(?!age)/i);
  if (voltMatch) return { value: parseFloat(voltMatch[1]), unit: 'volts' };

  const kohmMatch = cleanedText.match(/\b([\d.]+)\s*(?:kilo.?ohms?|kohms?|k\s*ohms?)\b/i);
  if (kohmMatch) return { value: parseFloat(kohmMatch[1]), unit: 'kohms' };

  const ohmMatch = cleanedText.match(/\b([\d.]+)\s*(?:ohms?|Ω)\b/i);
  if (ohmMatch) return { value: parseFloat(ohmMatch[1]), unit: 'ohms' };

  const psiMatch = cleanedText.match(/\b([\d.]+)\s*(?:psi)\b/i);
  if (psiMatch) return { value: parseFloat(psiMatch[1]), unit: 'psi' };

  const mmMatch = cleanedText.match(/\b([\d.]+)\s*(?:mm|millimeter|millimeters)\b/i);
  if (mmMatch) return { value: parseFloat(mmMatch[1]), unit: 'mm' };

  const numMatch = cleanedText.match(/([\d.]+)/);
  if (numMatch) return { value: parseFloat(numMatch[1]), unit: 'unknown' };

  return null;
}

function extractSymptoms(text) {
  const lower = text.toLowerCase();
  const symptomKeywords = {
    rough_idle: ['rough idle', 'kaampna', 'kaamp rahi', 'vibration', 'vibrating', 'shaking', 'idle pe', 'idle rough', 'hunting', 'misfire', 'missing', 'engine kharab', 'engineer kharab', 'theek karun'],
    no_start: ['start nahi', 'no start', 'not starting', "won't start", 'wont start', 'crank', 'self nahi', 'dead', 'start nahin', 'battery', 'breakdown', 'broken down', 'car breakdown', 'band pad gayi', 'band ho gayi', 'engine band'],
    pickup_drop: ['pickup drop', 'low pickup', 'power loss', 'loss of power', 'acceleration kam', 'speed nahi', 'slow', 'pickup kam', 'not picking up', 'no power'],
    smoke: ['smoke', 'dhuaan', 'white smoke', 'black smoke', 'blue smoke'],
    overheat: ['overheat', 'overheating', 'garam', 'temperature high', 'boil', 'running hot', 'heating', 'coolant', 'radiator'],
    noise: ['noise', 'awaaz', 'khat khat', 'tapping', 'knocking', 'tik tik', 'sound', 'rattle'],
    stall: ['stall', 'stalling', 'band ho', 'cut off', 'engine off', 'ruk jaana', 'dying', 'breakdown', 'band pad gayi'],
    leak: ['leak', 'leaking', 'tapak', 'drip', 'oil leak', 'water leak', 'coolant leak'],
    check_engine: ['check engine', 'engine light', 'warning light', 'light on', 'malfunction', 'mil light'],
    mileage: ['mileage', 'mileage kam', 'poor fuel economy', 'fuel zyada', 'average kam', 'fuel consumption'],
    brake: ['brake', 'brakes', 'squeak', 'spongy', 'brake noise', 'brake pedal'],
    clutch: ['clutch', 'slipping', 'hard pedal', 'gear shift', 'gear problem'],
    ac: ['air conditioning', 'cooling', 'warm air', 'compressor', 'ac not working', 'ac cooling', 'ac'],
  };

  const found = [];
  for (const [symptom, keywords] of Object.entries(symptomKeywords)) {
    for (const kw of keywords) {
      if (new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(lower)) {
        found.push(symptom);
        break;
      }
    }
  }
  return found;
}

function findDTCBySymptom(symptoms) {
  const matches = [];
  for (const data of Object.values(dtcDatabase)) {
    let score = 0;
    for (const symptom of symptoms) {
      const normalized = symptom.replace('_', ' ');
      const symRegex = new RegExp(`\\b${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      for (const dtcSymptom of data.symptoms) {
        const dtcSymLower = dtcSymptom.toLowerCase();
        const dtcRegex = new RegExp(`\\b${dtcSymLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (symRegex.test(dtcSymLower) || dtcRegex.test(normalized)) {
          score++;
        }
      }
    }
    if (score > 0) {
      matches.push({ ...data, matchScore: score });
    }
  }
  return matches.sort((a, b) => b.matchScore - a.matchScore);
}

// Main intent parser with conversation context awareness
export function parseIntent(rawText, context = {}) {
  const lang = detectLanguage(rawText);
  const text = normalizeSpeechText(rawText);
  const lower = text.toLowerCase().trim();

  // 0. Polite Negative / Decline (e.g. "no no thankyou", "no thanks", "nahi shukriya")
  const declineRegex = /\b(no\s+no\s+(?:thank|thanks)|no\s+(?:thank\s*you|thanks)|nahi\s+nahi\s+shukriya|nahi\s+shukriya|nahin\s+shukriya|nah\s+thanks|nahi\s+rehne\s+do|nahi\s+chahiye|not\s+needed|no\s+need|nahi\s+nahi|no\s+no)\b/i;
  if (declineRegex.test(lower)) {
    return { type: 'decline', lang };
  }

  // 1. Explicit Close / Dismissal Commands
  const explicitDismissalRegex = /\b(close session|stop listening|stop voice|leave me alone|voice band|band kar do|band karo|tum ja sakte ho|you can go now|you can go|bye|goodbye|ab zaroorat nahi|zaroorat nahi hai|done for today|all done for today|all done for now|no need of voice|no need voice)\b/i;

  // 1.1. Explicit Task Completion Confirmation
  const completionRegex = /\b(that's it|thats it|that is it|that is all|nothing else|all done|done for now|bas itna hi|bas ho gaya|kaam ho gaya|kuch aur nahi)\b/i;

  const confirmRegex = /\b(haan|haa|theek hai|theek|ok|okay|bhej do|whatsapp pe bhej|send|confirm|sahi hai|bilkul|yes|sure|go ahead|dispatch)\b/i;
  const wantsConfirm = confirmRegex.test(lower);

  // Combined confirm + close (when draft bill exists)
  if (completionRegex.test(lower) && wantsConfirm && context?.hasDraftBill) {
    return { type: 'confirm_and_close', lang };
  }

  // If explicit exit command, or completion phrase
  if (explicitDismissalRegex.test(lower) || completionRegex.test(lower)) {
    return { type: 'close', lang };
  }

  // 1.2. Standalone Thank You / Courtesy (User is being polite, NOT closing the session!)
  const thankYouRegex = /\b(thank you|thanks|thank u|shukriya|dhanyavaad|dhanyawad)\b/i;
  if (thankYouRegex.test(lower)) {
    const wordsAfter = lower.replace(/\b(thank you|thanks|thank u|shukriya|dhanyavaad|dhanyawad|ustaad|ji|bhai)\b/gi, '').trim();
    if (wordsAfter.length > 3) {
      // User said "thank you [then continued with a question or statement]" -> continue parsing
    } else {
      // Just bare "thank you" or "thank you ustaad" without "that's it" -> acknowledge without closing!
      return { type: 'thank_you_ack', lang };
    }
  }

  // 1.5. Mechanic asks for patience ("wait", "hold on", "checking", "ruko")
  const holdOnRegex = /\b(wait|hold on|just a minute|just a second|give me a minute|give me a second|one second|1 second|wait a sec|give me 2 minutes|give me 5 minutes|still checking|checking now|let me check|ruko|ruk ja|ek minute|ek second|thoda time lagega|dekh raha hoon|check kar raha hoon|time lagega|thoda wait karo|wait karo|ruko thoda|dekh rahe hain)\b/i;
  if (holdOnRegex.test(lower)) {
    return { type: 'hold_on', lang };
  }

  // 2. Mic / Audio / Presence Check
  const micCheckRegex = /\b(listening my voice|are you listening|can you hear me|can you hear|are you there|am i audible|voice check|mic check|sound check|sun rahe ho|sun raha hai|awaz aa rahi hai|aawaz aa rahi hai|sun pa rahe ho|sun rahe ho na|sun rhe ho)\b/i;
  if (micCheckRegex.test(lower)) {
    return { type: 'mic_check', lang };
  }

  // 2.1. Bot Identity / Name Question
  const identityRegex = /\b(what is the name|what is your name|who are you|tell me your name|whats your name|what's your name|naam kya hai|kya naam hai|kaun ho|kaun ho tum|aap kaun ho|apna naam batao|what are you)\b/i;
  if (identityRegex.test(lower)) {
    return { type: 'bot_identity', lang };
  }

  // 2.2. Bot Feedback (Robotic voice, AI persona inquiry)
  const botFeedbackRegex = /\b(why you sounds more robotic|why you sound robotic|why do you sound robotic|sounds robotic|sound robotic|sound like robot|robotic sound|robot voice|are you a robot|are you robot|are you ai|are you real|machine ho kya|robot ho kya|robotic kyu|robotic kyun)\b/i;
  if (botFeedbackRegex.test(lower)) {
    return { type: 'bot_feedback', lang };
  }

  // 2.3. Greeting / Help / Start of conversation
  const greetingRegex = /^(?:hi|hello|hey|namaste|good morning|good afternoon|good evening|bolmechanic|bol mechanic|start)\b[.!?]?$/i;
  if (greetingRegex.test(lower)) {
    return { type: 'greeting', lang };
  }

  const helpRegex = /\b(what can you do|how to use|how do you work|help me|kaise use karein|kya kar sakte ho|kaise kaam karta hai|options kya hain)\b/i;
  if (helpRegex.test(lower)) {
    return { type: 'help', lang };
  }

  const ackRegex = /^(?:theek hai|ok|okay|acha|achha|got it|understood|samajh gaya|theek|sahi hai|fine)\b[.!?]?$/i;
  if (ackRegex.test(lower)) {
    return { type: 'ack', lang };
  }

  // Explicit user requests when bot asks "diagnosis or customer bill?"
  const diagReqRegex = /^(?:i want |mujhe )?(?:diagnosis|diagnose|diagnostic|diagnostics|fault check|check karna|check karo|problem check)\b/i;
  if (diagReqRegex.test(lower) && !extractDTC(text) && extractSymptoms(text).length === 0 && !extractVehicle(text)) {
    return { type: 'request_diagnosis', lang };
  }

  const billReqRegex = /(?:customer bill|bill|billing|invoice|hisaab|bill banana hai|bill banao|parts badalna|parts badal|parts change|parts replace|saman badalna|part change|part badalna|badalna hai parts|parts badalne|parts change karna|part badal|parts replace karna)\b/i;
  if (billReqRegex.test(lower) && extractBillingItems(text).length === 0 && extractPrices(text).length === 0) {
    return { type: 'request_billing', lang, vehicle: extractVehicle(text) || context?.vehicle || null };
  }

  if (/^(?:both|dono|dono karna|both of them)\b/i.test(lower)) {
    return { type: 'request_both', lang };
  }

  const categoryRegex = /^(?:car|bike|gaadi|vehicle|motorcycle|scooter|scooty|four wheeler|two wheeler)\b[.!?]?$/i;
  if (categoryRegex.test(lower)) {
    return { type: 'vehicle_category', lang, category: lower };
  }

  // 3. No OBD scanner / no error code response
  const noCodeRegex = /\b(no code|no obd|no scanner|don't have a scanner|dont have scanner|code nahi|scanner nahi)\b/i;
  if (noCodeRegex.test(lower)) {
    return { type: 'no_scanner', lang, vehicle: context?.vehicle || null };
  }

  // 4. Check for CORRECTION / NEGATION with price updates
  const correctionWords = ['nahi', 'nah', 'galat', 'wrong', 'change', 'correction', 'update', 'instead', 'actually'];
  if (correctionWords.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)) && extractPrices(text).length > 0) {
    return {
      type: 'correction',
      lang,
      items: extractBillingItems(text),
      prices: extractPrices(text),
    };
  }

  // 5. Check for BILLING intent (explicit or implied part/service addition)
  const extractedBillingItems = extractBillingItems(text);
  const extractedPricesList = extractPrices(text);
  const billingWords = ['bill', 'invoice', 'hisaab', 'charge', 'labour', 'labor', 'receipt', 'job card', 'job-card', 'paisa', 'payment', 'banao', 'bana do'];
  const serviceActionWords = ['change', 'replace', 'install', 'add', 'service', 'fit', 'badal', 'daal', 'karna', 'kar do', 'chahiye', 'want to', 'also want', 'dalna'];
  const hasServiceAction = serviceActionWords.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower));
  const hasDamageSymptom = /\b(damage|damaged|kharab|broken|crack|cracked|leak|leaking|phoot|issue|problem|fail|failed)\b/i.test(lower);
  const isExplicitBilling = billingWords.some((w) => lower.includes(w)) || (extractedBillingItems.length > 0 && extractedPricesList.length > 0);

  if (
    isExplicitBilling ||
    (!hasDamageSymptom && extractedBillingItems.length > 0 && hasServiceAction)
  ) {
    return {
      type: 'billing',
      lang,
      customer: extractCustomerName(text),
      items: extractedBillingItems,
      vehicle: extractVehicle(text) || context?.vehicle || null,
    };
  }

  // 6. Check for READING / MEASUREMENT intent
  const reading = extractReading(text);
  const readingContext = [
    'volts', 'volt', 'ohms', 'ohm', 'psi', 'mm', 'voltage', 'resistance',
    'reading', 'multimeter', 'shows', 'measured', 'value', 'aa raha', 'mila', 'dikha raha',
  ];
  if (reading && readingContext.some((w) => new RegExp(`\\b${w}`, 'i').test(lower))) {
    return {
      type: 'reading',
      lang,
      reading,
      rawText,
    };
  }

  // 7. Follow-up questions during an active diagnostic
  if (context?.hasDiagnostic) {
    const repeatRegex = /\b(repeat|say again|pardon|once more|phir se|dobara bolo|samjha nahi)\b/i;
    if (repeatRegex.test(lower)) {
      return { type: 'repeat_step', lang };
    }

    const questionRegex = /\b(root cause|causes|why (?:the |my |is |did |this )?(?:car|vehicle|engine|gaadi|breakdown|not starting|light|code|fault|problem)|normal range|normal voltage|threshold|what should|how to check|kya kharab|kaise check|normal kya|kitna hona)\b/i;
    if (questionRegex.test(lower) || (/\bwhy\b/i.test(lower) && !/\b(you|robot|voice|sound|robotic|talking|name)\b/i.test(lower))) {
      return { type: 'diagnostic_question', lang, rawText };
    }

    const stepDoneRegex = /\b(next step|next|done checking|looks good|looks clean|checked|step complete|agla step|aage batao|check kar liya|saaf hai|theek lag raha)\b/i;
    if (stepDoneRegex.test(lower)) {
      return { type: 'step_complete', lang };
    }
  }

  // 8. Check for DIAGNOSTIC intent
  const dtcCode = extractDTC(text);
  const detectedVehicle = extractVehicle(text);
  const vehicle = detectedVehicle || context?.vehicle || null;
  const symptoms = extractSymptoms(text);

  if (dtcCode || symptoms.length > 0 || detectedVehicle) {
    const diagnostic = {
      type: 'diagnostic',
      lang,
      dtcCode,
      vehicle,
      symptoms,
      rawText,
    };

    if (dtcCode && dtcDatabase[dtcCode]) {
      diagnostic.dtcData = dtcDatabase[dtcCode];
    } else if (symptoms.length > 0) {
      const matches = findDTCBySymptom(symptoms);
      if (matches.length > 0) {
        diagnostic.dtcData = matches[0];
        diagnostic.dtcCode = matches[0].code;
        diagnostic.possibleCodes = matches.slice(0, 3);
      }
    }

    return diagnostic;
  }

  // 9. Check for CONFIRMATION intent
  if (wantsConfirm && text.length < 70) {
    return { type: 'confirm', lang };
  }

  // 10. Check for QUERY intent
  const queryWords = ['kitna', 'total', 'kiska', 'pending', 'baaki', 'aaj', 'din bhar', 'summary', 'how much', 'status'];
  if (queryWords.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
    return {
      type: 'query',
      lang,
      rawText,
    };
  }

  // 11. Fallback — UNKNOWN intent
  return {
    type: 'unknown',
    lang,
    rawText,
    vehicle,
    symptoms,
  };
}
