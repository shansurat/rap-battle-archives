import { describe, it, expect } from 'vitest';
import { 
  extractBattleTitleAndPart, 
  cleanName, 
  removePartTokens, 
  splitBattleSides, 
  battleSlugFromTitle, 
  generateCandidateSlugs 
} from './battle-slug';
import { isValidBattleVideo, isChannelBattleTitle, isShortBattleClip } from '../video-validation';

describe('battle-slug utils', () => {

  describe('extractBattleTitleAndPart', () => {
    it('extracts part numbers and battle titles', () => {
      const result = extractBattleTitleAndPart("Dizaster vs Oxxxymiron Part 1");
      expect(result.battleTitle).toBe("Dizaster vs Oxxxymiron");
      expect(result.partTitle).toBe("Part 1");
      expect(result.partIndex).toBe(1);
    });

    it('extracts roman numerals', () => {
      const result = extractBattleTitleAndPart("Dizaster vs Oxxxymiron Pt II");
      expect(result.battleTitle).toBe("Dizaster vs Oxxxymiron");
      expect(result.partTitle).toBe("Part II");
      expect(result.partIndex).toBe(2);
    });

    it('handles titles without parts', () => {
      const result = extractBattleTitleAndPart("Dizaster vs Oxxxymiron");
      expect(result.battleTitle).toBe("Dizaster vs Oxxxymiron");
      expect(result.partTitle).toBeNull();
      expect(result.partIndex).toBe(1);
    });

    it('handles rematch markers', () => {
      const result = extractBattleTitleAndPart("Dizaster vs Oxxxymiron Rematch");
      expect(result.battleTitle).toBe("Dizaster vs Oxxxymiron Rematch");
      expect(result.partTitle).toBeNull();
      expect(result.partIndex).toBe(1);
    });
  });

  describe('cleanName', () => {
    it('cleans off official video decorators', () => {
      expect(cleanName("Dizaster [Official Video]")).toBe("Dizaster");
    });

    it('removes parenthetical blocks at ends', () => {
      expect(cleanName("Dizaster (KOTD)")).toBe("Dizaster");
      expect(cleanName("Dizaster [KOTD]")).toBe("Dizaster");
    });

    it('cleans hyphen/pipe separations', () => {
      expect(cleanName("Dizaster - 2023")).toBe("Dizaster");
      expect(cleanName("Dizaster | KOTD")).toBe("Dizaster");
    });
  });

  describe('removePartTokens', () => {
    it('removes part tokens from strings', () => {
      expect(removePartTokens("Dizaster Part 2")).toBe("Dizaster");
      expect(removePartTokens("Dizaster Pt. II")).toBe("Dizaster");
    });
  });

  describe('splitBattleSides', () => {
    it('splits a vs title correctly', () => {
      const sides = splitBattleSides("Dizaster vs Oxxxymiron");
      expect(sides).toEqual(["Dizaster", "Oxxxymiron"]);
    });

    it('splits with v.s.', () => {
      const sides = splitBattleSides("Dizaster v.s. Oxxxymiron");
      expect(sides).toEqual(["Dizaster", "Oxxxymiron"]);
    });

    it('cleans prefixes like FlipTop -', () => {
      const sides = splitBattleSides("FlipTop - Loonie vs Abra");
      expect(sides).toEqual(["Loonie", "Abra"]);
    });

    it('cleans other league prefixes with hyphens or colons', () => {
      expect(splitBattleSides("Sunugan - M-Zhayt vs Pistolero")).toEqual(["M-Zhayt", "Pistolero"]);
      expect(splitBattleSides("Bahay Katay: Romano vs Shernan")).toEqual(["Romano", "Shernan"]);
    });

    it('removes location/event trailing text', () => {
      const sides = splitBattleSides("Dizaster vs Oxxxymiron, KOTD World Domination");
      expect(sides).toEqual(["Dizaster", "Oxxxymiron"]);
    });

    it('splits 3-way and 5-way Royal Rumble titles cleanly', () => {
      expect(
        splitBattleSides("ABL GroundZero: Ayedehart vs Devious vs EL GRUNGGE vs RonRookie vs Wisworldwide")
      ).toEqual(["Ayedehart", "Devious", "EL GRUNGGE", "RonRookie", "Wisworldwide"]);
      expect(splitBattleSides("FlipTop - A vs B vs C")).toEqual(["A", "B", "C"]);
    });
  });

  describe('battleSlugFromTitle', () => {
    it('generates a clean slug for a standard vs title', () => {
      expect(battleSlugFromTitle("Dizaster vs Oxxxymiron")).toBe("dizaster-vs-oxxxymiron");
    });

    it('generates a clean slug for 3-way and 5-way Royal Rumble titles', () => {
      expect(
        battleSlugFromTitle("ABL GroundZero: Ayedehart vs Devious vs EL GRUNGGE vs RonRookie vs Wisworldwide")
      ).toBe("ayedehart-vs-devious-vs-el-grungge-vs-ronrookie-vs-wisworldwide");
    });

    it('handles special characters and lowercasing', () => {
      expect(battleSlugFromTitle("A.Ward vs B-Dot")).toBe("a-ward-vs-b-dot");
    });

    it('strips part numbers for the slug', () => {
      expect(battleSlugFromTitle("Dizaster vs Oxxxymiron Part 3")).toBe("dizaster-vs-oxxxymiron");
    });

    it('handles multi-word names', () => {
      expect(battleSlugFromTitle("The Saurus vs Illmaculate")).toBe("the-saurus-vs-illmaculate");
    });

    it('generates a general slug if no vs is present', () => {
      expect(battleSlugFromTitle("Royal Rumble 2023")).toBe("royal-rumble-2023");
    });
  });

  describe('generateCandidateSlugs', () => {
    it('generates base slug, rematch slugs, and reversed slugs', () => {
      const res = generateCandidateSlugs("Dizaster vs Oxxxymiron");
      expect(res.slugs).toContain("dizaster-vs-oxxxymiron");
      expect(res.slugs).toContain("dizaster-vs-oxxxymiron-2");
      expect(res.slugs).toContain("oxxxymiron-vs-dizaster");
      expect(res.partIndex).toBe(1);
    });
  });

  describe('isValidBattleVideo', () => {
    it('accepts multi-way Royal Rumbles and real Promo Battles', () => {
      expect(
        isValidBattleVideo("ABL GroundZero: Ayedehart vs Devious vs EL GRUNGGE vs RonRookie vs Wisworldwide")
      ).toBe(true);
      expect(isValidBattleVideo("FlipTop - Loonie vs Abra (Promo Battle)")).toBe(true);
    });

    it('rejects matchup reveals, teasers, face-offs, trailers, round-clip promos, POI manuals/instrumentals, and beat battles', () => {
      expect(isValidBattleVideo("ABL UNCHAINED: Matchup Reveal | Jonas vs AKT")).toBe(false);
      expect(isValidBattleVideo("FlipTop - Loonie vs Tipsy D Official Trailer")).toBe(false);
      expect(isValidBattleVideo("Face-Off: Jonas vs AKT")).toBe(false);
      expect(isValidBattleVideo("Battle Announcement: A vs B")).toBe(false);
      expect(
        isValidBattleVideo(
          "FlipTop Manda Baliw - R1 Ender vs Ban | MANDA BALIW vs ZAITO sa UNIBERSIKULO 13, JULY 19 METRO TENT!"
        )
      ).toBe(false);
      expect(
        isValidBattleVideo(
          "FlipTop Zaito - Round 3 vs J-King | ZAITO vs MANDA BALIW ngayong JULY 19 sa UNIBERSIKULO 13!"
        )
      ).toBe(false);
      expect(
        isValidBattleVideo(
          "FlipTop Emar Industriya - Round 2 vs Plazma | Abangan si Emar Industriya vs GL ngayong Sabado!"
        )
      ).toBe(false);
      expect(
        isValidBattleVideo("FlipTop - Process of Illumination 7 Instrumental + Details (Prod. by UMPH)")
      ).toBe(false);
      expect(isValidBattleVideo("FlipTop - Process of Illumination 6 - Tryouts Manual")).toBe(false);
      expect(
        isValidBattleVideo("ABL UNCHAINED: BEATZ | Anyucer vs Jinn | Interplay vs HVL")
      ).toBe(false);
    });

    it('still accepts real On-Beat battles and Round 2 rematches', () => {
      expect(isValidBattleVideo("FlipTop - Loonie vs Abra (On-Beat)")).toBe(true);
      expect(isValidBattleVideo("FlipTop - Sinio vs Shehyee (Round 2)")).toBe(true);
    });
  });

  describe('isChannelBattleTitle & isShortBattleClip', () => {
    it('accepts 2-way, multi-way, and special FlipTop series while rejecting malformed vs titles', () => {
      expect(isChannelBattleTitle("FlipTop - Loonie vs Tipsy D")).toBe(true);
      expect(
        isChannelBattleTitle("ABL GroundZero: Ayedehart vs Devious vs EL GRUNGGE vs RonRookie vs Wisworldwide")
      ).toBe(true);
      expect(isChannelBattleTitle("FlipTop - Process of Illumination 7")).toBe(true);
      expect(isChannelBattleTitle("ABL UNCHAINED: Matchup Reveal | Jonas vs AKT")).toBe(false);
      expect(isChannelBattleTitle("OnlyOneSide vs")).toBe(false);
    });

    it('filters non-live clips shorter than 120 seconds but allows upcoming premieres and full battles', () => {
      expect(isShortBattleClip(58, "none")).toBe(true);
      expect(isShortBattleClip(119, "none")).toBe(true);
      expect(isShortBattleClip(120, "none")).toBe(false);
      expect(isShortBattleClip(950, "none")).toBe(false);
      expect(isShortBattleClip(0, "upcoming")).toBe(false);
      expect(isShortBattleClip(45, "upcoming")).toBe(false);
      expect(isShortBattleClip(null, "none")).toBe(false);
    });
  });

});
