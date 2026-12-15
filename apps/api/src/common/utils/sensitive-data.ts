/**
 * Personal-data masking for public listing text (Part 9: "For documents, mask personal information
 * in public listings"). Applied when a listing is shown to anyone other than its author/moderators.
 * The author always sees the original text.
 */
const PATTERNS: Array<{ re: RegExp; mask: (m: string) => string }> = [
  // Bank card numbers: 13–19 digits, optionally grouped by spaces/dashes.
  { re: /\b(?:\d[ -]?){12,18}\d\b/g, mask: (m) => `•••• ${m.replace(/\D/g, '').slice(-4)}` },
  // Uzbek passport / ID card series: two Latin letters + 7 digits (e.g. AA1234567, AD 1234567).
  { re: /\b[A-Z]{2}\s?\d{7}\b/g, mask: (m) => `${m.slice(0, 2)}•••••${m.slice(-2)}` },
  // Phone numbers (+998 XX XXX XX XX and similar).
  { re: /(?:\+?998[\s-]?)?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/g, mask: (m) => `${m.slice(0, Math.min(4, m.length))}••• •• ${m.slice(-2)}` },
];

// PINFL (14 digits) is covered by the card pattern (13–19 digits).

export function maskSensitiveText(text: string): string {
  let out = text;
  for (const { re, mask } of PATTERNS) out = out.replace(re, mask);
  return out;
}

/** True when text looks like it contains a secret that must never be requested (card number, PIN, CVV, SMS code). */
export function looksLikeSecret(text: string): boolean {
  const digits = text.replace(/[\s-]/g, '');
  if (/\d{13,19}/.test(digits) && luhnValidAnywhere(digits)) return true;
  // Unicode-aware word boundaries: `\b` treats Cyrillic letters as non-word characters, so it never matched "пароль"/"код".
  if (/(?<![\p{L}\p{N}])(pin|cvv|cvc|parol|пароль|пин|kod|код|смс|sms)(?![\p{L}\p{N}])[^\n]{0,15}\d{3,8}/iu.test(text)) return true;
  return false;
}

function luhnValidAnywhere(digits: string): boolean {
  const runs = digits.match(/\d{13,19}/g) ?? [];
  return runs.some((run) => {
    let sum = 0;
    for (let i = 0; i < run.length; i++) {
      let d = Number(run[run.length - 1 - i]);
      if (i % 2 === 1) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
    }
    return sum % 10 === 0;
  });
}
