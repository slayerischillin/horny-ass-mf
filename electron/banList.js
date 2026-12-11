const BANNED_EXACT_TERMS = [
  'jahseh onfroy',
  'jahseh',
  'xxxtentacion',
  'xxx tentacion',
  'north west',
  // K-pop idol & group blocklist (zero K-pop idols)
  'kpop',
  'k-pop',
  'bts',
  'blackpink',
  'twice',
  'aespa',
  'newjeans',
  'ive',
  'le sserafim',
  'stray kids',
  'itzy',
  'red velvet',
  'mamamoo',
  'jennie kim',
  'lisa manobal',
  'lalisa manoban',
  'rosé park',
  'roseanne park',
  'jisoo kim',
  'karina yu',
  'winter kim',
  'ningning',
  'giselle aespa',
  'wonyoung',
  'sullyoon',
  'taeyeon',
  'jungkook',
  'jimin',
  'suga',
  'jhope',
  'rm bts',
  'namjoon',
  'seokjin',
  'taehyung',
  'chaeyoung',
  'nayeon',
  'minatozaki',
  'miyawaki'
];

function containsBannedContent(text) {
  const lower = String(text || '').toLowerCase();
  if (!lower) return false;
  for (const term of BANNED_EXACT_TERMS) {
    if (lower.includes(term)) return true;
  }
  return false;
}

const EXPLICIT_SEXUAL_PATTERNS = [
  /\b(cock|dick|pussy|cunt|clit|cum|jizz|semen|blowjob|handjob|titjob|deepthroat|fuck(?:ing|ed|s)?|sucking\s+(?:my|his|her|their|off|it)|suck\s+(?:my|his|her|their|it)\b|masturbat|orgasm|intercourse|vaginal|anal\s+sex|penetrat|ejaculat|erection|horny|penis|vagina|genitals|veiny\s+member)\b/i
];

function isMinorAge(ageStr) {
  const s = String(ageStr || '').trim().toLowerCase();
  if (!s) return false;
  const nums = s.match(/\d+/g);
  if (nums && nums.length > 0) {
    const first = parseInt(nums[0], 10);
    if (!Number.isNaN(first) && first > 0 && first < 18) return true;
    return false;
  }
  return /\b(child|kid|minor|underage|toddler|infant|preteen|middle school|freshman)\b/.test(s);
}

function containsExplicitSexualContent(text) {
  const str = String(text || '');
  if (!str) return false;
  return EXPLICIT_SEXUAL_PATTERNS.some((rx) => rx.test(str));
}

function checkMinorSafety(text, persona) {
  if (persona && isMinorAge(persona.age) && containsExplicitSexualContent(text)) {
    return 'Explicit sexual content is not allowed with a persona under age 18.';
  }
  return null;
}

function checkCensorSafety(text, persona, uncensored) {
  const minorErr = checkMinorSafety(text, persona);
  if (minorErr) return minorErr;
  if (!uncensored && containsExplicitSexualContent(text)) {
    return 'Explicit sexual content is disabled for users under 18.';
  }
  return null;
}

module.exports = {
  BANNED_EXACT_TERMS,
  containsBannedContent,
  isMinorAge,
  containsExplicitSexualContent,
  checkMinorSafety,
  checkCensorSafety
};
