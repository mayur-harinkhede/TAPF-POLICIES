/**
 * Prompt Injection & Output Secret Redaction Defense
 * Protects the RAG chatbot from instruction hijacking, system-prompt exfiltration,
 * delimiter breakout, and accidental secret disclosure.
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

const SECRET_OUTPUT_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /AQ\.[0-9A-Za-z\-_]{20,}/g,
  /sb_secret_[0-9A-Za-z\-_]+/g,
  /sb_publishable_[0-9A-Za-z\-_]+/g,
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
