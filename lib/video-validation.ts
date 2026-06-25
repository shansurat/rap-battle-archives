export const isExcludedTitle = (title: string): boolean => {
  const lowered = title.toLowerCase();
  
  if (lowered.includes('process of illumination') || lowered.includes('tryouts highlight')) {
    return false;
  }
  
  return (
    lowered.includes('manual') ||
    lowered.includes('instrumental') ||
    lowered.includes('details') ||
    lowered.includes('anygma machine') ||
    lowered.includes('review') ||
    lowered.includes('beatbox battle') ||
    lowered.includes('sound check') ||
    lowered.includes('interview') ||
    lowered.includes('pre-battle interview') ||
    lowered.includes('post-battle interview') ||
    lowered.includes('q&a') ||
    lowered.includes('question & answer') ||
    lowered.includes('panel') ||
    lowered.includes('discussion') ||
    lowered.includes('press con') ||
    lowered.includes('press conference') ||
    lowered.includes('media day')
  );
};

const BATTLE_TITLE_REGEX = /\bvs\b|\bv\.?s\.?\b|\bversus\b/i;

export const isValidBattleVideo = (title: string): boolean => {
  const loweredTitle = title.toLowerCase();

  // 1. Check for Shorts/Reels (must not contain #shorts or reels)
  if (loweredTitle.includes('#shorts') || loweredTitle.includes('reels') || loweredTitle.includes('shorts')) {
    return false;
  }

  // 2. Check Exclusions
  if (isExcludedTitle(title)) return false;

  // 3. Check Inclusions
  if (BATTLE_TITLE_REGEX.test(title) || loweredTitle.includes('process of illumination') || loweredTitle.includes('tryouts highlight')) {
    return true;
  }

  return false;
};
