const RESERVED_USERNAMES = new Set([
  "admin",
  "superadmin",
  "administrator",
  "bersus",
  "root",
  "support",
  "help",
  "system",
  "auth",
  "login",
  "register",
  "signup",
  "join",
  "settings",
  "api",
  "battle",
  "battles",
  "emcee",
  "emcees",
  "league",
  "leagues",
  "tournament",
  "tournaments",
  "crew",
  "crews",
  "event",
  "events",
  "explore",
  "search",
]);

export function generateUsername(): string {
  const adjectives = [
    "lupit", "bangis", "tigas", "lakas", "galing",
    "siga", "lalim", "bilis", "utak", "talas"
  ];
  
  const nouns = [
    "makata", "bara", "tugma", "dila", "sulat",
    "kalye", "boses", "digma", "liriko", "kanto"
  ];

  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 999) + 1; // 1 to 999

  return `${adj}${noun}${num}`;
}

export function validateUsername(username: string): { isValid: boolean; error: string | null } {
  if (username.length < 3) {
    return { isValid: false, error: "Username must be at least 3 characters." };
  }

  if (username.length > 30) {
    return { isValid: false, error: "Username must be 30 characters or fewer." };
  }

  // Allowed characters: lowercase letters, numbers, underscores, periods
  const allowedCharsRegex = /^[a-z0-9._]+$/;
  if (!allowedCharsRegex.test(username)) {
    return { isValid: false, error: "Letters, numbers, underscores, and periods only." };
  }

  if (username.startsWith(".")) {
    return { isValid: false, error: "Username cannot start with a period." };
  }

  if (username.endsWith(".")) {
    return { isValid: false, error: "Username cannot end with a period." };
  }

  if (username.includes("..")) {
    return { isValid: false, error: "Username cannot contain consecutive periods." };
  }

  if (RESERVED_USERNAMES.has(username.toLowerCase())) {
    return { isValid: false, error: "This username is reserved." };
  }

  return { isValid: true, error: null };
}
