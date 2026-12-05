export interface HeaderUserProfile {
  username: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  role: string | null;
}

export interface AuthUpdatedEventDetail {
  email: string | null;
  profile: HeaderUserProfile | null;
}

export const AUTH_UPDATED_EVENT = "bersus:auth-updated";

export function dispatchAuthUpdated(detail: AuthUpdatedEventDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<AuthUpdatedEventDetail>(AUTH_UPDATED_EVENT, { detail }));
}
