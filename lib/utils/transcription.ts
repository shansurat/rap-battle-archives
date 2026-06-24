export interface TranscriptionWord {
  text: string;
  start: number;
  end: number;
  speaker: string;
  confidence?: number;
  isLineBreak?: boolean;
}

export interface ProcessedLine {
  id: string;
  start: number;
  end: number;
  text: string;
  speaker: string;
  words: TranscriptionWord[];
  wordsCount: number;
  isFirstInUtterance: boolean;
  hasLineBreakHint?: boolean;
}

export const getPhoneticSuffix = (str: string) => {
  const text = str.toLowerCase().replace(/[^a-z]/g, "");
  if (!text) return "";
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  let lastVowelIndex = -1;
  for (let i = text.length - 1; i >= 0; i--) {
    if (vowels.includes(text[i])) {
      lastVowelIndex = i;
      break;
    }
  }
  if (lastVowelIndex === -1) return text.slice(-2);
  return text.slice(lastVowelIndex);
};

export const processTranscriptionWords = (words: TranscriptionWord[]): ProcessedLine[] => {
  if (!words || !Array.isArray(words)) return [];

  const allLines: ProcessedLine[] = [];
  let currentLine: TranscriptionWord[] = [];
  const speakerHistory: Record<string, number[]> = {};
  const rhymeHistory: Record<string, string[]> = {};

  const linkers = [
    'ng', 'sa', 'ang', 'mga', 'ay', 'at', 'ni', 'kay',
    'the', 'a', 'an', 'and', 'or', 'but', 'of', 'for', 'with', 'in', 'on', 'to'
  ];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const nextWord = words[i + 1];
    currentLine.push(word);

    const wordText = word.text.trim().toLowerCase().replace(/[,.!?]$/, "");
    const isLinker = linkers.includes(wordText);

    const duration = (word.end - currentLine[0].start) / 1000;
    const wps = currentLine.length / (duration || 1);
    const isFastFlow = wps > 4.5;

    const gap = nextWord ? (nextWord.start - word.end) : 0;
    const isLongLine = currentLine.length >= 6;
    const isTerminalPunctuation = /[.!?]$/.test(word.text.trim());
    const isCommaPause = /[,]$/.test(word.text.trim()) && (gap > 150 || (isLongLine && gap > 50));

    // Bar-Scheme Awareness
    const history = speakerHistory[word.speaker] || [];
    const avgBarDur = history.length > 0 ? history.reduce((a, b) => a + b, 0) / history.length : 0;
    const isApproachingSymmetry = avgBarDur > 0 && duration >= (avgBarDur * 0.85);
    const isSymmetrySplit = isApproachingSymmetry && gap > 120 && !isLinker;

    // Rhyme Detection
    const recentRhymes = rhymeHistory[word.speaker] || [];
    const currentSuffix = getPhoneticSuffix(word.text);
    const isRhymeMatch = currentSuffix.length >= 2 && recentRhymes.includes(currentSuffix);
    const isRhymeSplit = isRhymeMatch && currentLine.length >= 6 && gap > 100 && !isLinker;

    // Dynamic threshold
    const breathThreshold = isFastFlow ? 180 : 350;
    const isBreathPause = gap > breathThreshold;

    const isTooLong = currentLine.length >= 12;
    const isWayTooLong = currentLine.length >= 16;
    const isEagerSplit = currentLine.length >= 10 && gap > 150 && !isLinker;

    const isSpeakerChange = nextWord && nextWord.speaker !== word.speaker;
    const isLastWordForSpeaker = nextWord && (!words[i+2] || words[i+2].speaker !== nextWord.speaker);
    const isLastWordEntirely = i === words.length - 2;
    const isOrphanImpending = (isLastWordForSpeaker || isLastWordEntirely) && currentLine.length < 10;

    const nextHasPunctuation = nextWord && /[.!?]$/.test(nextWord.text.trim());
    const shouldIncludeNext = (nextHasPunctuation || isOrphanImpending) && currentLine.length < 14 && !isTooLong;

    let shouldSplit =
      isSpeakerChange ||
      isTerminalPunctuation || // Immediate split on periods/exclamations/questions
      isCommaPause ||
      isBreathPause ||
      isSymmetrySplit ||
      isRhymeSplit ||
      isEagerSplit ||
      (isTooLong && !isLinker && !isOrphanImpending) ||
      isWayTooLong ||
      word.isLineBreak ||
      i === words.length - 1;

    // Prevent creating tiny lines (under 3 words) UNLESS there's punctuation or speaker change
    if (currentLine.length < 3 && !isSpeakerChange && !isBreathPause && !isTerminalPunctuation && i !== words.length - 1) {
      shouldSplit = false;
    }

    if (shouldSplit) {
      const formattedWords = currentLine.map((w, idx) => {
        if (idx === 0) {
          return { ...w, text: w.text.charAt(0).toUpperCase() + w.text.slice(1) };
        }
        return w;
      });

      const lineDuration = (formattedWords[formattedWords.length - 1].end - formattedWords[0].start) / 1000;
      if (!speakerHistory[formattedWords[0].speaker]) speakerHistory[formattedWords[0].speaker] = [];
      speakerHistory[formattedWords[0].speaker].push(lineDuration);
      if (speakerHistory[formattedWords[0].speaker].length > 4) speakerHistory[formattedWords[0].speaker].shift();

      const lastWord = formattedWords[formattedWords.length - 1].text;
      const lastSuffix = getPhoneticSuffix(lastWord);
      if (lastSuffix.length >= 2) {
        if (!rhymeHistory[formattedWords[0].speaker]) rhymeHistory[formattedWords[0].speaker] = [];
        rhymeHistory[formattedWords[0].speaker].push(lastSuffix);
        if (rhymeHistory[formattedWords[0].speaker].length > 4) rhymeHistory[formattedWords[0].speaker].shift();
      }

      allLines.push({
        id: `line-${allLines.length}`,
        start: formattedWords[0].start,
        end: formattedWords[formattedWords.length - 1].end,
        text: formattedWords.map(w => w.text).join(" "),
        speaker: formattedWords[0].speaker,
        words: formattedWords,
        wordsCount: formattedWords.length,
        isFirstInUtterance: allLines.length === 0 || allLines[allLines.length - 1].speaker !== formattedWords[0].speaker,
        hasLineBreakHint: formattedWords[formattedWords.length - 1].isLineBreak
      });
      currentLine = [];
    }
  }

  // Pass 2: Contextual merging
  const mergedLines: ProcessedLine[] = [];
  for (let i = 0; i < allLines.length; i++) {
    const current = allLines[i];
    const next = allLines[i + 1];

    if (
      next &&
      current.speaker === next.speaker &&
      !/[.!?]$/.test(current.text) && // NEVER merge if current line ends in terminal punctuation
      !current.hasLineBreakHint && // NEVER merge if current line was explicitly broken by a hint
      (current.wordsCount + next.wordsCount) <= 12 &&
      (next.start - current.end) < 250
    ) {
      allLines[i + 1] = {
        ...next,
        start: current.start,
        text: current.text + (/[.!?]$/.test(current.text) ? " " : ", ") + next.text.charAt(0).toLowerCase() + next.text.slice(1),
        words: [...current.words, ...next.words],
        wordsCount: current.wordsCount + next.wordsCount,
        isFirstInUtterance: current.isFirstInUtterance
      };
    } else {
      mergedLines.push(current);
    }
  }

  return mergedLines;
};

export const processYoutubeTranscriptionWords = (words: TranscriptionWord[]): ProcessedLine[] => {
  if (!words || !Array.isArray(words)) return [];

  const allLines: ProcessedLine[] = [];
  let currentLine: TranscriptionWord[] = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    currentLine.push(word);

    // Split explicitly on the line break flags we added during YouTube transcription
    // Fallback to splitting if the line gets absurdly long just in case
    if (word.isLineBreak || i === words.length - 1 || currentLine.length >= 24) {
      const formattedWords = currentLine.map((w, idx) => {
        if (idx === 0) {
          return { ...w, text: w.text.charAt(0).toUpperCase() + w.text.slice(1) };
        }
        return w;
      });

      allLines.push({
        id: `line-${allLines.length}`,
        start: formattedWords[0].start,
        end: formattedWords[formattedWords.length - 1].end,
        text: formattedWords.map(w => w.text).join(" "),
        speaker: formattedWords[0].speaker || "A",
        words: formattedWords,
        wordsCount: formattedWords.length,
        isFirstInUtterance: true, 
        hasLineBreakHint: true
      });
      currentLine = [];
    }
  }

  // We explicitly bypass Pass 2 (merging) for YouTube transcripts
  // because YouTube captions already have the ideal visual chunks.
  return allLines;
};
