import {
  GeminiServiceError,
  generateGeminiContentWithRetry,
} from "@/lib/ai/gemini-client";

function parseGeminiResponse(text: string) {
  try {
    // Clean up potential markdown formatting
    const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    console.error("Failed to parse Gemini response:", text);
    throw new Error("AI returned invalid JSON formatting.");
  }
}

/**
 * Generates video chapters based on transcription data.
 * Supports raw full_text or structured AssemblyAI utterances.
 */
export async function generateChaptersWithGemini(
  data: string | Array<{ start: number; end: number; text: string; speaker: string }>,
  emcees?: string[],
  judges?: string[]
) {
  let inputContent = "";
  if (Array.isArray(data)) {
    // Format AssemblyAI utterances for the AI
    // Utterances have { start, end, text, speaker }
    inputContent = data.map(u => {
      const startSec = (u.start / 1000).toFixed(3);
      return `[${startSec}s] Speaker ${u.speaker}: ${u.text}`;
    }).join("\n");
  } else {
    inputContent = data;
  }

  const emceesContext = emcees && emcees.length > 0
    ? `The emcees participating in this battle are: ${emcees.join(", ")}. 
    Identify which speaker (e.g., Speaker A, Speaker B, Speaker 0, Speaker 1, etc.) corresponds to which emcee based on who is rapping/speaking in each round, and use their actual stage names in the chapter titles instead of generic speaker tags.`
    : "";

  const judgesContext = judges && judges.length > 0 ? `The judges in the battle are: ${judges.join(", ")}.` : "";

  console.log({ judgesContext })

  const prompt = `
    You are an expert at analyzing Filipino rap battle transcripts (FlipTop style).
    Your task is to identify key segments in the video and provide timestamps for them.
    
    The input is a transcription ${Array.isArray(data) ? "with speaker tags and millisecond timestamps" : "text"}.
    
    ${emceesContext}

    ${judgesContext}
    
    Typical segments to look for with HIGH granularity:
    - "Promo" / "Intro": General event intros or promotional segments.
    - "Pre-Battle Interview": Interviews before the battle starts.
    - "Coin Toss": The deciding factor for who goes first.
    - "Emcee Intro": The host (e.g. Anygma) introducing the emcee with details/stats (e.g., "Anygma introducing [Name]").
    - "Emcee Shoutouts": The rapper's own intro, shoutouts to their crew, city, or homebase (e.g., "[Name] Shoutouts").
    - "Round": Identify the emcee and round number (e.g., "[Name] - Round 1").
    - "Judging - [Name]": Individual judge segments. Identify the judge's name if mentioned (e.g., "Judge Anygma - Verdict").
    - "Decision": The announcement of the winner and the final vote count/score (e.g., "Result: [Name] wins 5-0").
    - "Post-Battle Interview": Interviews after the battle ends.

    Return ONLY a JSON array of objects with this structure:
    [
      {
        "chapter_title": "Host introducing Loonie",
        "chapter_type": "promo",
        "timestamp_start": "00:04:10",
        "timestamp_end": "00:04:45"
      }
    ]

    Rules:
    1. Chapter types MUST be one of: "coin_toss", "round", "judging", "interview", "promo".
    2. Timestamps MUST be in HH:MM:SS format.
    3. Be extremely specific with titles. If you hear a judge being introduced, create a segment for them.
    4. For "round", always include the Emcee name (e.g., "Loonie - Round 1").
    5. For the host introduction of an emcee, use the "promo" type and a descriptive title.
    6. If a segment is clearly promotional (e.g., "Shoutout to our sponsors"), use "promo".

    Transcription Data:
    ${inputContent} 
  `;

  try {
    const { text } = await generateGeminiContentWithRetry({
      kind: "text",
      contents: prompt,
    });
    return parseGeminiResponse(text);
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }
    console.error("Gemini Generation Error:", err);
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`AI Analysis failed: ${message}`);
  }
}

/**
 * Analyzes a YouTube link directly to identify chapters.
 */
export async function getChaptersFromYoutubeLink(youtubeUrl: string) {
  const prompt = `
    You are an expert at rap battle history. Analyze the following YouTube video link:
    ${youtubeUrl}

    Identify the segments (rounds, judging, etc.) for this specific battle if you know it, 
    or estimate the structure typical for this type of video.

    Return ONLY a JSON array:
    [
      {
        "chapter_title": "Battle Name - Round 1",
        "chapter_type": "round",
        "timestamp_start": "00:02:15",
        "timestamp_end": "00:05:30"
      }
    ]

    Rules:
    1. Types: "coin_toss", "round", "judging", "interview", "promo".
    2. Format: HH:MM:SS.
  `;

  try {
    const { text } = await generateGeminiContentWithRetry({
      kind: "text",
      contents: prompt,
    });
    return parseGeminiResponse(text);
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }
    console.error("Gemini Link Analysis Error:", err);
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`AI Link Analysis failed: ${message}`);
  }
}

