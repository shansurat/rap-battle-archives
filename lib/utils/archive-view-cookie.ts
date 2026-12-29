export const BATTLES_VIEW_COOKIE = "battles.viewMode";
export const EMCEES_VIEW_COOKIE = "emcees.viewMode";
export const EVENTS_VIEW_COOKIE = "events.viewMode";
export const TOURNAMENTS_VIEW_COOKIE = "tournaments.viewMode";
export const LEAGUES_VIEW_COOKIE = "leagues.viewMode";

export type BattleViewModeValue = "poster" | "poster-grid" | "compact" | "grid";
export type EmceeViewModeValue = "avatars" | "compact" | "standard";
export type EventViewModeValue = "poster" | "poster-grid" | "compact";
export type TournamentViewModeValue = "grid" | "compact";
export type LeagueViewModeValue = "grid" | "compact";

export function parseBattleViewMode(
  raw: string | null | undefined
): BattleViewModeValue | undefined {
  if (
    raw === "poster" ||
    raw === "poster-grid" ||
    raw === "compact" ||
    raw === "grid"
  ) {
    return raw;
  }
  if (raw === "standard") {
    return "grid";
  }
  return undefined;
}

export function parseEmceeViewMode(
  raw: string | null | undefined
): EmceeViewModeValue | undefined {
  if (raw === "avatars" || raw === "compact" || raw === "standard") {
    return raw;
  }
  return undefined;
}

export function parseEventViewMode(
  raw: string | null | undefined
): EventViewModeValue | undefined {
  if (raw === "poster" || raw === "poster-grid" || raw === "compact") {
    return raw;
  }
  if (raw === "grid") {
    return "compact";
  }
  return undefined;
}

export function parseTournamentViewMode(
  raw: string | null | undefined
): TournamentViewModeValue | undefined {
  if (raw === "grid" || raw === "compact") {
    return raw;
  }
  if (raw === "poster" || raw === "poster-grid") {
    return "grid";
  }
  return undefined;
}

export function parseLeagueViewMode(
  raw: string | null | undefined
): LeagueViewModeValue | undefined {
  if (raw === "grid" || raw === "compact") {
    return raw;
  }
  if (raw === "standard" || raw === "poster" || raw === "poster-grid") {
    return "grid";
  }
  return undefined;
}

export const ARCHIVE_VIEW_DATA_ATTRS = {
  [BATTLES_VIEW_COOKIE]: "data-battles-view",
  [EMCEES_VIEW_COOKIE]: "data-emcees-view",
  [EVENTS_VIEW_COOKIE]: "data-events-view",
  [TOURNAMENTS_VIEW_COOKIE]: "data-tournaments-view",
  [LEAGUES_VIEW_COOKIE]: "data-leagues-view",
} as const;

export const ARCHIVE_VIEW_INIT_SCRIPT = `(function(){try{var d=document.documentElement,c=document.cookie?document.cookie.split(';'):[];function g(k){for(var i=0;i<c.length;i++){var p=c[i].trim(),eq=p.indexOf('=');if(eq>-1){var n;try{n=decodeURIComponent(p.slice(0,eq));}catch(e){continue;}if(n===k){try{return decodeURIComponent(p.slice(eq+1));}catch(e){return null;}}}}try{return window.localStorage.getItem(k);}catch(e){return null;}}function s(k,a,v,m){var r=g(k);if(!r)return;if(m&&m[r])r=m[r];if(v.indexOf(r)!==-1)d.setAttribute(a,r);}s('${BATTLES_VIEW_COOKIE}','data-battles-view',['poster','poster-grid','compact','grid'],{standard:'grid'});s('${EMCEES_VIEW_COOKIE}','data-emcees-view',['avatars','compact','standard']);s('${EVENTS_VIEW_COOKIE}','data-events-view',['poster','poster-grid','compact'],{grid:'compact'});s('${TOURNAMENTS_VIEW_COOKIE}','data-tournaments-view',['grid','compact'],{poster:'grid','poster-grid':'grid'});s('${LEAGUES_VIEW_COOKIE}','data-leagues-view',['grid','compact'],{standard:'grid',poster:'grid','poster-grid':'grid'});}catch(e){}})();`;

export function writeViewModeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
    const attr =
      ARCHIVE_VIEW_DATA_ATTRS[name as keyof typeof ARCHIVE_VIEW_DATA_ATTRS];
    if (attr) {
      document.documentElement.setAttribute(attr, value);
    }
  } catch {
    // Ignore cookie write failures
  }
}
