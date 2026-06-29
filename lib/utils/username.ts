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
