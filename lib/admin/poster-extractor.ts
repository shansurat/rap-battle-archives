import {
  GeminiServiceError,
  generateGeminiContentWithRetry,
} from "@/lib/ai/gemini-client";

export interface PosterMatchupSide {
  team_side: string; // "a", "b", "c", "d", "e", "f", etc.
  label?: string | null; // e.g. "Side A", "Team Manila"
  emcees: string[];
}

export interface PosterMatchup {
  name?: string | null;
  sides: PosterMatchupSide[];
  match_format: "1v1" | "2v2" | "handicap" | "3way" | "royal_rumble" | "3v3" | "5v5" | string;
  vocal_format: "a_cappella" | "with_beat" | "freestyle";
  day_label?: string | null;
  tournament_name?: string | null;
  tournament_stage?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  raw_text?: string;
}

export interface ExtractedEventDate {
  date_str: string | null; // ISO YYYY-MM-DD or null if incomplete
  day_label: string; // e.g. "Day 1", "Day 2", or "2024-12-14"
  raw_text: string;
}

export interface PosterExtractionResult {
  league_name: string | null;
  league_names: string[];
  event_name: string;
  is_multi_day: boolean;
  dates: ExtractedEventDate[];
  venue: {
    venue_name: string | null;
    city: string | null;
    address: string | null;
  };
  matchups: PosterMatchup[];
  guest_performers: string[];
  hosts: string[];
}

function normalizeExtractedLeagueNames(rawLeagueNames: unknown, rawLeagueName: unknown): string[] {
  const rawList: string[] = [];
  if (Array.isArray(rawLeagueNames)) {
    for (const item of rawLeagueNames) {
      if (typeof item === "string" && item.trim()) {
        rawList.push(item.trim());
      }
    }
  }
  if (rawList.length === 0 && typeof rawLeagueName === "string" && rawLeagueName.trim()) {
    rawList.push(rawLeagueName.trim());
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of rawList) {
    const parts = entry.split(/\s*\u00d7\s*|\s+x\s+/i);
    for (const part of parts) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

function parseGeminiJson(text: string): any {
  try {
    const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.error("Failed to parse Gemini poster response:", text);
    throw new Error("AI returned invalid JSON formatting while parsing poster.");
  }
}

export async function extractEventFromPosterImage(
  imageBase64: string,
  mimeType: string = "image/jpeg"
): Promise<PosterExtractionResult> {
  const prompt = `
You are an expert archivist and historian for battle rap leagues, specializing in Filipino rap battle leagues (such as FlipTop, Sunugan, PSP / Philippine Superiority, Motus, Bahay Katay, Pulo, Kumu, etc.).

Analyze this uploaded rap battle event poster image in detail. Extract structured event data, dates, venue information, and the full battle fight card (matchups).

CRITICAL INSTRUCTIONS & DOMAIN RULES:
1. EVENT & LEAGUE(S):
   - Identify all organizing battle league(s) shown on the poster (e.g. "FlipTop", "PSP", "Sunugan", "Motus", "Bahay Katay", "Pulo").
   - If the event is co-organized / crossover (e.g. "FlipTop x Sunugan", "PSP × Motus"), list ALL organizing leagues in left-to-right / billing order in "league_names" (e.g. ["FlipTop", "Sunugan"]), and put the lead/first league in "league_name".
   - Identify the event title (e.g. "Ahon 14", "Bwelta Balentong 11", "Second Sight 12", "Zoning 17", "Gubat 12"). Do not include league name in the event_name if it is separate (e.g. just "Ahon 14").

2. DATES & MULTI-DAY:
   - Check if this is a multi-day event (e.g., "Day 1: Dec 14, Day 2: Dec 15" or "December 14 & 15, 2024").
   - For every date found, provide:
     - "date_str": Formatted as "YYYY-MM-DD". If year is omitted on poster, infer from context/sponsors/edition or use current/indicated year.
     - "day_label": e.g. "Day 1", "Day 2", or the date itself.
     - "raw_text": Exactly what is written on the poster.

3. BATTLE FORMATS & MATCHUPS (CRITICAL - ACCOMMODATE ALL FORMATS):
   Battles can come in various formats. You must accurately detect:
   - "1v1": 1 emcee on Side A vs 1 emcee on Side B (standard battle).
   - "2v2": 2 emcees on Side A vs 2 emcees on Side B (Dos Por Dos tag-team battle, e.g. "Loonie & Abra vs Shehyee & Smugglaz" or "Team SS vs Team LA").
   - "handicap": Unequal participant battle, such as 2v1 or 3v1 (e.g. 2 emcees on Side A vs 1 emcee on Side B).
   - "3way": 3 solo emcees competing against each other (e.g. "A vs B vs C" or "Triple Threat"). Create Side A, Side B, and Side C!
   - "royal_rumble": 4 or more solo emcees in a free-for-all circle or multi-emcee clash. Create Side A, Side B, Side C, Side D, etc., with 1 emcee per side!
   - "3v3" or "5v5": Team matches with 3 or 5 emcees per side.

   For each matchup:
   - "name": Suggested title (e.g. "Loonie & Abra vs Shehyee & Smugglaz", or "Loonie vs Shehyee").
   - "match_format": "1v1", "2v2", "handicap", "3way", "royal_rumble", "3v3", "5v5".
   - "vocal_format": "a_cappella" (standard FlipTop style unless explicitly specified as with beat / on beat / freestyle).
   - "day_label": If the poster divides matches by Day (e.g., "Day 1" vs "Day 2"), assign each matchup to its day. If it's a single day event, this can be null.
   - "tournament_name": If part of a tournament (e.g. "Isabuhay 2024", "Dos Por Dos"), extract it.
   - "tournament_stage": e.g. "Finals", "Semifinals", "Quarterfinals", "Round 1".
   - "is_promo": true if labeled as special exhibition or promo battle.
   - "is_tryout": true if labeled as tryouts.
   - "raw_text": The raw text of the matchup from the poster.
   - "sides": Array of side objects:
     [
       { "team_side": "a", "label": "Side A", "emcees": ["Loonie", "Abra"] },
       { "team_side": "b", "label": "Side B", "emcees": ["Shehyee", "Smugglaz"] }
     ]
     For 3-way, include team_side: "c". For Royal Rumble, include team_side "c", "d", "e", etc.

4. NON-BATTLE PERFORMANCES (DO NOT CONFUSE WITH BATTLES):
   - Solo musical acts, live bands, guest singers, or DJs (e.g., "Live performance by Ron Henley", "DJ Supreme Fist", "Live beats by...") are NOT battles! Place them in "guest_performers".
   - Hosts (e.g. "Hosted by Anygma", "DJ Nick") go in "hosts".

5. VENUE & LOCATION:
   - "venue_name": e.g. "Tiu Theater", "San Juan Gym", "B-Side".
   - "city": e.g. "Makati City", "San Juan", "Quezon City", "Cebu".
   - "address": full street address if specified.

Return a JSON object conforming exactly to this structure:
{
  "league_name": "FlipTop",
  "league_names": ["FlipTop"],
  "event_name": "Ahon 14",
  "is_multi_day": true,
  "dates": [
    { "date_str": "2024-12-14", "day_label": "Day 1", "raw_text": "December 14, 2024" },
    { "date_str": "2024-12-15", "day_label": "Day 2", "raw_text": "December 15, 2024" }
  ],
  "venue": {
    "venue_name": "Tiu Theater",
    "city": "Makati City",
    "address": "Makati Square, Chino Roces Ave, Makati"
  },
  "matchups": [
    {
      "name": "Loonie & Abra vs Shehyee & Smugglaz",
      "match_format": "2v2",
      "vocal_format": "a_cappella",
      "day_label": "Day 1",
      "tournament_name": "Dos Por Dos",
      "tournament_stage": "Finals",
      "is_promo": false,
      "is_tryout": false,
      "raw_text": "Loonie & Abra vs Shehyee & Smugglaz",
      "sides": [
        { "team_side": "a", "label": "Side A", "emcees": ["Loonie", "Abra"] },
        { "team_side": "b", "label": "Side B", "emcees": ["Shehyee", "Smugglaz"] }
      ]
    }
  ],
  "guest_performers": ["Ron Henley", "DJ Supreme Fist"],
  "hosts": ["Anygma"]
}
`;

  try {
    const { text } = await generateGeminiContentWithRetry({
      kind: "vision",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
      contents: [
        prompt,
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
      ],
    });

    const parsed = parseGeminiJson(text);

    // Normalize and sanitize fields
    const leagueNames = normalizeExtractedLeagueNames(parsed.league_names, parsed.league_name);
    return {
      league_name: leagueNames[0] || null,
      league_names: leagueNames,
      event_name: (parsed.event_name || "").trim() || "Untitled Event",
      is_multi_day: Boolean(parsed.is_multi_day || (Array.isArray(parsed.dates) && parsed.dates.length > 1)),
      dates: Array.isArray(parsed.dates)
        ? parsed.dates.map((d: any, idx: number) => ({
            date_str: d.date_str || null,
            day_label: d.day_label || `Day ${idx + 1}`,
            raw_text: d.raw_text || "",
          }))
        : [],
      venue: {
        venue_name: parsed.venue?.venue_name || null,
        city: parsed.venue?.city || null,
        address: parsed.venue?.address || null,
      },
      matchups: Array.isArray(parsed.matchups)
        ? parsed.matchups.map((m: any) => {
            // Build normalized sides
            let sides: PosterMatchupSide[] = [];

            if (Array.isArray(m.sides) && m.sides.length > 0) {
              sides = m.sides.map((s: any, sIdx: number) => {
                const teamSideLetter = String(s.team_side || String.fromCharCode(97 + sIdx)).toLowerCase();
                const emcees = Array.isArray(s.emcees)
                  ? s.emcees.map((e: string) => String(e).trim()).filter(Boolean)
                  : [];
                return {
                  team_side: teamSideLetter,
                  label: s.label || `Side ${teamSideLetter.toUpperCase()}`,
                  emcees,
                };
              });
            } else {
              // Backward compatibility with side_a / side_b
              const sideA = Array.isArray(m.side_a)
                ? m.side_a.map((s: string) => String(s).trim()).filter(Boolean)
                : [];
              const sideB = Array.isArray(m.side_b)
                ? m.side_b.map((s: string) => String(s).trim()).filter(Boolean)
                : [];
              if (sideA.length > 0) {
                sides.push({ team_side: "a", label: "Side A", emcees: sideA });
              }
              if (sideB.length > 0) {
                sides.push({ team_side: "b", label: "Side B", emcees: sideB });
              }
            }

            // Detect or validate match format based on sides and counts
            let match_format = m.match_format || "1v1";
            if (sides.length === 2) {
              const aCount = sides[0]?.emcees.length || 0;
              const bCount = sides[1]?.emcees.length || 0;
              if (aCount === 2 && bCount === 2) {
                match_format = "2v2";
              } else if (aCount !== bCount && (aCount > 1 || bCount > 1)) {
                match_format = "handicap";
              } else if (aCount === 3 && bCount === 3) {
                match_format = "3v3";
              }
            } else if (sides.length === 3) {
              match_format = "3way";
            } else if (sides.length >= 4) {
              match_format = "royal_rumble";
            }

            return {
              name: m.name || null,
              sides,
              match_format,
              vocal_format: ["a_cappella", "with_beat", "freestyle", "written", "on_beat"].includes(m.vocal_format)
                ? m.vocal_format
                : "a_cappella",
              day_label: m.day_label || null,
              tournament_name: m.tournament_name || null,
              tournament_stage: m.tournament_stage || null,
              is_promo: Boolean(m.is_promo),
              is_tryout: Boolean(m.is_tryout),
              raw_text: m.raw_text || "",
            };
          })
        : [],
      guest_performers: Array.isArray(parsed.guest_performers) ? parsed.guest_performers.map(String) : [],
      hosts: Array.isArray(parsed.hosts) ? parsed.hosts.map(String) : [],
    };
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }
    console.error("Gemini Poster Extraction Error:", err);
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to extract event data from poster: ${message}`);
  }
}
