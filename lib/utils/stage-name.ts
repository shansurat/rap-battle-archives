const SHORT_TITLE_WORDS = new Set([
  "da",
  "de",
  "di",
  "el",
  "al",
  "la",
  "ng",
  "ni",
  "si",
  "sa",
  "of",
  "on",
  "in",
  "at",
  "to",
  "by",
  "as",
  "or",
  "an",
  "my",
  "mr",
  "ms",
  "dr",
  "st",
]);

const ROMAN_NUMERAL_REGEX = /^(?:II|III|IV|VI|VII|VIII|IX|XI|XII)$/;
const ORDINAL_REGEX = /^(\d+)(ST|ND|RD|TH)$/;

function normalizeUpperSegment(segment: string, afterApostrophe: boolean): string {
  if (!segment) return segment;

  // Possessive or contraction 's (e.g. "EMCEE'S" -> "Emcee's")
  if (afterApostrophe && (segment === "S" || segment === "T" || segment === "M" || segment === "D")) {
    return segment.toLowerCase();
  }

  // Ordinals like 1ST, 2ND, 3RD, 6TH -> 1st, 2nd, 3rd, 6th
  const ordinalMatch = segment.match(ORDINAL_REGEX);
  if (ordinalMatch) {
    return `${ordinalMatch[1]}${ordinalMatch[2].toLowerCase()}`;
  }

  // Roman numerals stay uppercase
  if (ROMAN_NUMERAL_REGEX.test(segment)) {
    return segment;
  }

  const lettersOnly = segment.replace(/[^A-Za-z]/g, "");
  if (lettersOnly.length === 0) {
    return segment;
  }

  // Single-letter initials stay uppercase (e.g. Tipsy D, M-Zhayt, Flict-G)
  if (lettersOnly.length === 1) {
    return segment;
  }

  // Vowel-less consonant clusters stay uppercase (e.g. BLKD, GL, 3GS, NXT, KDR)
  if (!/[AEIOUY]/i.test(lettersOnly)) {
    return segment;
  }

  // 2-letter tokens stay uppercase unless they're common short words (e.g. EJ, RJ, DJ vs Da, De, La)
  if (lettersOnly.length === 2 && !SHORT_TITLE_WORDS.has(lettersOnly.toLowerCase())) {
    return segment;
  }

  // Standard Title Case: capitalize the first ASCII letter, lowercase the rest
  const firstLetterIdx = segment.search(/[A-Za-z]/);
  if (firstLetterIdx === -1) return segment;
  return (
    segment.slice(0, firstLetterIdx) +
    segment.charAt(firstLetterIdx).toUpperCase() +
    segment.slice(firstLetterIdx + 1).toLowerCase()
  );
}

/**
 * Smartly normalizes ALL-CAPS emcee stage names (from posters or YouTube titles) into clean Title Case,
 * while preserving intentional mixed-case styling (e.g. "LilJohn", "McCoy") and battle rap acronyms
 * (e.g. "BLKD", "GL", "EJ Power", "3GS", "M-Zhayt").
 */
export function normalizeStageName(raw: string): string {
  const cleaned = (raw || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const hasLetters = /[A-Za-z]/.test(cleaned);
  if (!hasLetters) return cleaned;

  // Only normalize if the entire string is ALL CAPS; preserve intentional mixed/lower styling
  if (cleaned !== cleaned.toUpperCase()) {
    return cleaned;
  }

  return cleaned
    .split(" ")
    .map((word) => {
      const parts = word.split(/([-/'’])/);
      return parts
        .map((part, idx) => {
          if (idx % 2 === 1) return part; // delimiter
          const prevDelim = idx > 0 ? parts[idx - 1] : "";
          const afterApostrophe = prevDelim === "'" || prevDelim === "’";
          return normalizeUpperSegment(part, afterApostrophe);
        })
        .join("");
    })
    .join(" ");
}
