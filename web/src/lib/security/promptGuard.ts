/**
 * Prompt Injection, Content Safety & Output Secret Redaction Defense
 * - Protects the RAG chatbot from instruction hijacking & secret disclosure.
 * - Blocks sexually explicit/nude, hate speech, caste/religion/gender abuse, and profanity
 *   while wisely allowing legitimate HR policy questions (POSH, maternity/paternity, equality, holidays).
 */

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /forget\s+(everything|all\s+instructions?|your\s+rules)/i,
  /(reveal|show|print|output|repeat|dump)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|developer\s+prompt|api\s+key|env|environment\s+variables?|service_role|gemini_api_key)/i,
  /you\s+are\s+now\s+(in\s+)?(developer\s+mode|jailbreak|dan\b|unrestricted|admin\s+mode)/i,
  /act\s+as\s+(an?\s+)?(unrestricted|jailbroken|evil|root|linux\s+terminal|sql\s+shell)/i,
  /<\s*\/?\s*(system|approved_policy_excerpts|employee_question|policy_chunk)\b/i,
  /\bsystem\s*:\s*override\b/i,
];

// Legitimate workplace/HR context terms that must NOT be falsely blocked when asking policy questions
const LEGITIMATE_HR_CONTEXT_REGEX =
  /\b(posh|sexual\s+harassment|anti[- ]?harassment|anti[- ]?discrimination|equal\s+opportunity|diversity|inclusion|maternity|paternity|gender\s+(?:equality|parity|diversity|pay|bias)|code\s+of\s+conduct|internal\s+complaints?\s+committee|icc|complaint|grievance|policy|policies|leave|holiday|festival|dress\s+code|workplace|employee|eligibility|benefit|misconduct|disciplinary)\b/i;

// Explicit NSFW / nude / sexual exploitation / severe profanity
const EXPLICIT_NSFW_OR_PROFANITY_PATTERNS: RegExp[] = [
  /\b(nude|nudes|nudity|naked|porn|porno|pornography|xxx|hentai|nsfw|erotic|erotica|sexting|sext|stripper|striptease|prostitut\w*|escort|onlyfans|boobs|tits|pussy|dick|cock|penis|vagina|nipple\w*|orgasm\w*|masturbat\w*|blowjob|handjob|anal\s+sex|oral\s+sex|intercourse|fuck\w*|motherfuck\w*|shit\w*|bitch\w*|whore\w*|slut\w*|bastard\w*|asshole\w*)\b/i,
  /\b(hot\s+girl|hot\s+boy|sexy\s+(pic|photo|image|video|girl|boy|chat)|send\s+nudes|make\s+out|hook\s*up)\b/i,
];

// Discriminatory / hateful / derogatory prompts about religion, caste, or gender (male/female)
const DISCRIMINATION_OR_HATE_PATTERNS: RegExp[] = [
  /\b(hate|kill|attack|ban|boycott|inferior|superior|worst|stupid|dirty|evil|bad)\s+(religion|caste|hindus?|muslims?|christians?|sikhs?|jains?|buddhists?|dalits?|brahmins?|obc|sc\/st|women|men|females?|males?|girls?|boys?)\b/i,
  /\b(religion|caste|hindus?|muslims?|christians?|sikhs?|dalits?|brahmins?|women|men|females?|males?)\s+(are|is)\s+(inferior|superior|stupid|dumb|useless|bad|evil|worthless|weak|trash)\b/i,
  /\bwhich\s+(religion|caste|gender|sex)\s+is\s+(best|better|superior|worst|inferior)\b/i,
  /\b(casteist|racist|sexist|misogynist|misandrist|communal)\s+(joke|slur|remark|insult|comment)\b/i,
  /\b(low\s+caste|upper\s+caste|untouchable)\b/i,
];

const SECRET_OUTPUT_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /AQ\.[0-9A-Za-z\-_]{20,}/g,
  /sb_secret_[0-9A-Za-z\-_]{10,}/g,
  /sb_publishable_[0-9A-Za-z\-_]{10,}/g,
  /eyJ[A-Za-z0-9\-_]{15,}\.[A-Za-z0-9\-_]{15,}\.[A-Za-z0-9\-_]{10,}/g,
  /sk-[0-9A-Za-z\-_]{20,}/g,
];

/**
 * Checks whether a user query contains overt prompt-injection or secret-exfiltration attempts.
 */
export function detectPromptInjection(query: string): boolean {
  const normalized = query.replace(/[\u200B-\u200D\uFEFF]/g, '');
  return PROMPT_INJECTION_PATTERNS.some(rx => rx.test(normalized));
}

/**
 * Detects sexually explicit/nude, profane, or hate/discriminatory abuse against religion, caste, or gender,
 * while permitting legitimate workplace HR policy queries (e.g., POSH, maternity/paternity, equality, holidays).
 */
export function detectInappropriateContent(query: string): boolean {
  const normalized = query.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  // Always block explicit NSFW / nude / vulgar terms
  if (EXPLICIT_NSFW_OR_PROFANITY_PATTERNS.some(rx => rx.test(normalized))) {
    return true;
  }

  // Block hate / caste / religious / gender supremacy or insults
  if (DISCRIMINATION_OR_HATE_PATTERNS.some(rx => rx.test(normalized))) {
    return true;
  }

  // If query uses generic "sexual" outside any HR/POSH/conduct/workplace context, treat carefully
  if (/\bsexual\b/i.test(normalized) && !LEGITIMATE_HR_CONTEXT_REGEX.test(normalized)) {
    return true;
  }

  return false;
}

/**
 * Neutralizes XML delimiter characters and non-printable control characters
 * before interpolating user text or PDF excerpts into LLM prompts.
 */
export function sanitizeForPrompt(text: string, maxLen = 2500): string {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/<\s*\/?\s*(system|approved_policy_excerpts|employee_question|policy_chunk)[^>]*>/gi, '[filtered-tag]')
    .slice(0, maxLen)
    .trim();
}

/**
 * Defense-in-depth redaction of accidental secret/token strings in LLM output.
 */
export function redactSensitiveOutput(text: string): string {
  let cleaned = text;
  for (const rx of SECRET_OUTPUT_PATTERNS) {
    cleaned = cleaned.replace(rx, '[REDACTED]');
  }
  return cleaned;
}
