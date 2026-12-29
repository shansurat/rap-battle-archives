import { beforeEach, describe, expect, it } from "vitest";
import {
  ARCHIVE_VIEW_DATA_ATTRS,
  ARCHIVE_VIEW_INIT_SCRIPT,
  BATTLES_VIEW_COOKIE,
  EMCEES_VIEW_COOKIE,
  EVENTS_VIEW_COOKIE,
  LEAGUES_VIEW_COOKIE,
  TOURNAMENTS_VIEW_COOKIE,
  writeViewModeCookie,
} from "./archive-view-cookie";

function clearCookies() {
  for (const raw of document.cookie.split(";")) {
    const name = raw.split("=")[0]?.trim();
    if (!name) continue;
    document.cookie = `${name}=; path=/; max-age=0`;
  }
}

function clearAttrs() {
  for (const attr of Object.values(ARCHIVE_VIEW_DATA_ATTRS)) {
    document.documentElement.removeAttribute(attr);
  }
}

describe("ARCHIVE_VIEW_INIT_SCRIPT", () => {
  beforeEach(() => {
    clearCookies();
    clearAttrs();
    window.localStorage.clear();
  });

  it("reads cookies first, normalizes legacy values, and falls back to localStorage", () => {
    document.cookie = `${encodeURIComponent(BATTLES_VIEW_COOKIE)}=poster; path=/`;
    document.cookie = `${encodeURIComponent(EVENTS_VIEW_COOKIE)}=grid; path=/`;
    document.cookie = `${encodeURIComponent(TOURNAMENTS_VIEW_COOKIE)}=poster-grid; path=/`;
    document.cookie = `${encodeURIComponent(LEAGUES_VIEW_COOKIE)}=invalid; path=/`;
    window.localStorage.setItem(BATTLES_VIEW_COOKIE, "compact");
    window.localStorage.setItem(EMCEES_VIEW_COOKIE, "compact");

    // Execute exact script string that runs in <head>
    new Function(ARCHIVE_VIEW_INIT_SCRIPT)();

    expect(document.documentElement.getAttribute("data-battles-view")).toBe("poster");
    expect(document.documentElement.getAttribute("data-emcees-view")).toBe("compact");
    expect(document.documentElement.getAttribute("data-events-view")).toBe("compact");
    expect(document.documentElement.getAttribute("data-tournaments-view")).toBe("grid");
    expect(document.documentElement.getAttribute("data-leagues-view")).toBeNull();
  });

  it("syncs the matching html data attribute when writeViewModeCookie runs", () => {
    writeViewModeCookie(BATTLES_VIEW_COOKIE, "poster-grid");
    expect(document.documentElement.getAttribute("data-battles-view")).toBe("poster-grid");

    writeViewModeCookie(EMCEES_VIEW_COOKIE, "avatars");
    expect(document.documentElement.getAttribute("data-emcees-view")).toBe("avatars");

    clearAttrs();
    new Function(ARCHIVE_VIEW_INIT_SCRIPT)();
    expect(document.documentElement.getAttribute("data-emcees-view")).toBe("avatars");
  });
});
