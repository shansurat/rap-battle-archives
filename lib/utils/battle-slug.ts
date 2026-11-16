export function extractBattleTitleAndPart(title: string): { battleTitle: string; partTitle: string | null; partIndex: number } {
  if (!title) return { battleTitle: "", partTitle: null, partIndex: 1 };

  const partMatch = title.match(/\b(part|pt)\.?\s*([0-9]+|[ivxlcdm]+)\b/i);
  let partTitle: string | null = null;
  let partIndex = 1;

  if (partMatch) {
    partTitle = `Part ${partMatch[2].toUpperCase()}`;
    const num = parseInt(partMatch[2], 10);
    if (!isNaN(num)) {
      partIndex = num;
    } else {
      // Basic roman numeral parsing for common parts
      const roman = partMatch[2].toLowerCase();
      if (roman === 'i') partIndex = 1;
      else if (roman === 'ii') partIndex = 2;
      else if (roman === 'iii') partIndex = 3;
      else if (roman === 'iv') partIndex = 4;
      else if (roman === 'v') partIndex = 5;
    }
  }

  const rematchMarkers = [
    "rematch",
    "2nd battle",
    "second battle",
    "3rd battle",
    "third battle",
    "4th battle",
    "fourth battle",
    "5th battle",
    "fifth battle",
    "round 2",
    "round 3",
    "round 4",
    "round 5",
  ];
  const markerRegex = new RegExp("(" + rematchMarkers.join("|") + ")", "i");
  const markerMatch = title.match(markerRegex);

  let battleTitle = title.replace(/[\s\-\|:\(\[]*(part|pt)\.?\s*([0-9]+|[ivxlcdm]+)[\s\)\]]*$/i, "").trim();
  battleTitle = battleTitle.replace(/\s+/g, " ");

  if (markerMatch) {
    return { battleTitle, partTitle, partIndex };
  }

  return { battleTitle: battleTitle || title.trim(), partTitle, partIndex };
}

export function cleanName(raw: string): string {
  let name = (raw || "").trim().replace(/\s+/g, " ");
  
  // Remove common decorators (like official video tags)
  name = name.replace(/\[\s*official\s*video\s*\]/i, "");
  
  // Split on hyphens surrounded by spaces, or pipes/parentheses/asterisks/brackets
  const parts = name.split(/\s+[-–—]\s+|[|*()\[\]]/);
  name = parts[0].trim();
  
  name = name.replace(/^\((.+)\)$/, "$1");
  name = name.replace(/^\[(.+)\]$/, "$1");
  name = name.replace(/^\{(.+)\}$/, "$1");
  
  return name.replace(/^[-_ |/,:;()[\]{} ]+|[-_ |/,:;()[\]{} ]+$/g, "");
}

export function removePartTokens(text: string): string {
  let cleaned = text.replace(/\b(part|pt)\.?\s*([0-9]+|[ivxlcdm]+)\b/i, "");
  cleaned = cleaned.replace(/\s+/g, " ");
  return cleaned.replace(/^[-_ |/,:;()[\]{} ]+|[-_ |/,:;()[\]{} ]+$/g, "");
}

export function splitBattleSides(title: string): string[] {
  let clean = (title || "").trim();
  clean = clean.split(/\s*@\s*/)[0];
  
  const commaSplit = clean.split(/,\s*/);
  clean = commaSplit[0].trim();

  const titlePrefixRegex = /^(?:FlipTop\s+-\s+|FlipTop\s*-|English:|Anygma:|Freestyle:|Beatbox:|Emcee:|Written:|Promo:)\s*(.*)/i;
  const match = clean.match(titlePrefixRegex);
  if (match) {
    clean = match[1].trim();
  }

  // Check general prefix before " vs " (e.g. "Sunugan - A vs B" or "Bahay Katay: A vs B")
  const generalPrefixMatch = clean.match(/^[^:]+?(?:\s+[-–—]\s+|\s*:\s+)(.+?\s+(?:vs|v\.?s\.?|versus)\s+.+)$/i);
  if (generalPrefixMatch) {
    clean = generalPrefixMatch[1].trim();
  }

  return clean.split(/\s+(?:vs|v\.?s\.?|versus)\s+/i).map(s => s.trim()).filter(Boolean);
}

export function battleSlugFromTitle(title: string): string {
  const sides = splitBattleSides(title);
  
  if (sides.length === 2) {
    let left = removePartTokens(cleanName(sides[0])).toLowerCase();
    let right = removePartTokens(cleanName(sides[1])).toLowerCase();
    left = left.replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    right = right.replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    return `${left}-vs-${right}`;
  }

  let normalized = title.trim().toLowerCase().replace(/&/g, " and ");
  normalized = normalized.replace(/[^a-z0-9]+/g, "-");
  normalized = normalized.replace(/-+/g, "-").replace(/^-|-$/g, "");
  return normalized || "untitled-battle";
}

export function generateCandidateSlugs(youtubeTitle: string): { slugs: string[]; partIndex: number; partTitle: string | null } {
  const { battleTitle, partTitle, partIndex } = extractBattleTitleAndPart(youtubeTitle);
  const baseSlug = battleSlugFromTitle(battleTitle);

  // Note: we can generate more if needed
  const candidates: string[] = [baseSlug, `${baseSlug}-2`, `${baseSlug}-3`];

  if (baseSlug.includes("-vs-")) {
    const parts = baseSlug.split("-vs-");
    if (parts.length === 2) {
      const revSlug = `${parts[1]}-vs-${parts[0]}`;
      candidates.push(revSlug, `${revSlug}-2`, `${revSlug}-3`);
    }
  }

  return { slugs: candidates, partIndex, partTitle };
}
