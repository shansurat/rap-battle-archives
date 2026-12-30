import * as path from "path";
import * as dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { battleSlugFromTitle } from "../lib/utils/battle-slug";

dotenv.config({ path: path.join(__dirname, "../.env.local") });

interface CliArgs {
  apply: boolean;
  status: "draft" | "published";
  skipTournaments: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const apply = argv.includes("--apply");
  const skipTournaments = argv.includes("--skip-tournaments");
  const statusArg = argv.find((a) => a.startsWith("--status="))?.slice(9);
  const status = statusArg === "published" ? "published" : "draft";
  return { apply, status, skipTournaments };
}

interface EventSpec {
  rawName: string;
  eventName: string;
  slug: string;
  date: string;
  year: number;
  venueName: string;
  city: string;
  seriesKey: string | null;
}

const BAHAY_KATAY_EVENTS: EventSpec[] = [
  {
    rawName: "El Katay",
    eventName: "El Katay",
    slug: "el-katay",
    date: "2015-10-09",
    year: 2015,
    venueName: "Oblivion Club",
    city: "Quezon City",
    seriesKey: "el-katay",
  },
  {
    rawName: "El Katay Dos",
    eventName: "El Katay Dos",
    slug: "el-katay-dos",
    date: "2015-12-17",
    year: 2015,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "el-katay",
  },
  {
    rawName: "Giniling Festival Pt. 1",
    eventName: "Giniling Festival Pt. 1",
    slug: "giniling-festival-pt-1",
    date: "2016-03-19",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "giniling-festival",
  },
  {
    rawName: "Giniling Festival Pt. 2",
    eventName: "Giniling Festival Pt. 2",
    slug: "giniling-festival-pt-2",
    date: "2016-04-23",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "giniling-festival",
  },
  {
    rawName: "Giniling Festival Pt. 3",
    eventName: "Giniling Festival Pt. 3",
    slug: "giniling-festival-pt-3",
    date: "2016-06-18",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "giniling-festival",
  },
  {
    rawName: "Basagan Ng Bungo",
    eventName: "Basagan Ng Bungo",
    slug: "basagan-ng-bungo",
    date: "2016-09-03",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "basagan-ng-bungo",
  },
  {
    rawName: "Cannivalismo",
    eventName: "Cannivalismo",
    slug: "cannivalismo",
    date: "2016-10-28",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "cannivalismo",
  },
  {
    rawName: "El Katay Tres",
    eventName: "El Katay Tres",
    slug: "el-katay-tres",
    date: "2016-12-29",
    year: 2016,
    venueName: "Skybar, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "el-katay",
  },
  {
    rawName: "Marsokerista",
    eventName: "Marsokerista",
    slug: "marsokerista",
    date: "2017-03-04",
    year: 2017,
    venueName: "Zero Point, Malate",
    city: "Manila",
    seriesKey: "marsokerista",
  },
  {
    rawName: "Katayan Sa Hamogan",
    eventName: "Katayan Sa Hamogan",
    slug: "katayan-sa-hamogan",
    date: "2017-03-26",
    year: 2017,
    venueName: "One Esplanade, Mall of Asia Complex",
    city: "Pasay",
    seriesKey: "katayan-sa-hamogan",
  },
  {
    rawName: "Abriletra",
    eventName: "Abriletra",
    slug: "abriletra",
    date: "2017-04-30",
    year: 2017,
    venueName: "Zero Point, Malate",
    city: "Manila",
    seriesKey: "abriletra",
  },
  {
    rawName: "Sausage Party",
    eventName: "Sausage Party",
    slug: "sausage-party",
    date: "2017-07-01",
    year: 2017,
    venueName: "Walwalan Overview, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "sausage-party",
  },
  {
    rawName: "Katayan Sa Hamogan 2",
    eventName: "Katayan Sa Hamogan 2",
    slug: "katayan-sa-hamogan-2",
    date: "2017-07-30",
    year: 2017,
    venueName: "One Esplanade, Mall of Asia Complex",
    city: "Pasay",
    seriesKey: "katayan-sa-hamogan",
  },
  {
    rawName: "Basagan Ng Bungo 2",
    eventName: "Basagan Ng Bungo 2",
    slug: "basagan-ng-bungo-2",
    date: "2017-09-02",
    year: 2017,
    venueName: "Walwalan Overview, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "basagan-ng-bungo",
  },
  {
    rawName: "Cannivalismo 2",
    eventName: "Cannivalismo 2",
    slug: "cannivalismo-2",
    date: "2017-11-03",
    year: 2017,
    venueName: "Walwalan Overview, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "cannivalismo",
  },
  {
    rawName: "Katayan Sa Hamogan 3",
    eventName: "Katayan Sa Hamogan 3",
    slug: "katayan-sa-hamogan-3",
    date: "2017-11-17",
    year: 2017,
    venueName: "Stadia",
    city: "Dagupan City, Pangasinan",
    seriesKey: "katayan-sa-hamogan",
  },
  {
    rawName: "El Katay 4",
    eventName: "El Katay 4",
    slug: "el-katay-4",
    date: "2017-12-29",
    year: 2017,
    venueName: "Walwalan Overview, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "el-katay",
  },
  {
    rawName: "Kalye Pugot Ulo",
    eventName: "Kalye Pugot Ulo",
    slug: "kalye-pugot-ulo",
    date: "2018-02-23",
    year: 2018,
    venueName: "Erato Place, Lolomboy",
    city: "Bocaue, Bulacan",
    seriesKey: null,
  },
  {
    rawName: "Antipolo Massacre",
    eventName: "Antipolo Massacre",
    slug: "antipolo-massacre",
    date: "2018-08-30",
    year: 2018,
    venueName: "The Pinnacle, Emraud Plaza",
    city: "Antipolo City",
    seriesKey: null,
  },
  {
    rawName: "Cannivalismo 3",
    eventName: "Cannivalismo 3",
    slug: "cannivalismo-3",
    date: "2018-10-27",
    year: 2018,
    venueName: "Walwalan Overview, 9th Floor Sogo Hotel",
    city: "Quezon City",
    seriesKey: "cannivalismo",
  },
  {
    rawName: "Marsokerista 2",
    eventName: "Marsokerista 2",
    slug: "marsokerista-2",
    date: "2019-03-29",
    year: 2019,
    venueName: "RASAC Covered Court, Sta. Cruz",
    city: "Manila",
    seriesKey: "marsokerista",
  },
  {
    rawName: "Abriletra 2",
    eventName: "Abriletra 2",
    slug: "abriletra-2",
    date: "2019-06-28",
    year: 2019,
    venueName: "Catmon Basketball Court, Malabon People's Park",
    city: "Malabon City",
    seriesKey: "abriletra",
  },
  {
    rawName: "Sausage Party 2",
    eventName: "Sausage Party 2",
    slug: "sausage-party-2",
    date: "2019-08-24",
    year: 2019,
    venueName: "Catmon Basketball Court, Malabon People's Park",
    city: "Malabon City",
    seriesKey: "sausage-party",
  },
];

// Canonical spelling overrides (verified via video descriptions & Facebook links)
const CANONICAL_NAME_OVERRIDES: Record<string, string> = {
  oneflow: "One Flow",
  "one flow": "One Flow",
  youngone: "YoungOne",
  "young one": "YoungOne",
  "m-zhayt": "M Zhayt",
  cnine: "CNine",
  "c-nine": "CNine",
  kram: "K-Ram",
  princerhyme: "Prince Rhyme",
  "righteous one": "Righteous-One",
  "joker p.": "Joker P",
};

const NEW_EMCEE_ALIASES: Record<string, string[]> = {
  "One Flow": ["Oneflow"],
  Youngsaint: ["Young Saint"],
  Bagsek: ["Maneng Bagsek"],
};

interface TournamentMatchSpec {
  youtubeId: string;
  stage: "Round of 32" | "Round of 16" | "Quarterfinals" | "Semifinals" | "Finals";
  matchNumber: number;
  nextYoutubeId: string | null;
}

interface TournamentSpec {
  name: string;
  slug: string;
  year: number;
  seriesRootSlug: string | null;
  matches: TournamentMatchSpec[];
}

const GINILING_TOURNAMENTS: TournamentSpec[] = [
  {
    name: "Giniling Festival 2016",
    slug: "giniling-festival-2016",
    year: 2016,
    seriesRootSlug: null,
    matches: [
      // Finals (1)
      { youtubeId: "67-NLiMumYs", stage: "Finals", matchNumber: 1, nextYoutubeId: null },
      // Semifinals (2)
      { youtubeId: "ucf1BwIJO-A", stage: "Semifinals", matchNumber: 1, nextYoutubeId: "67-NLiMumYs" },
      { youtubeId: "-mJqDfg9a4U", stage: "Semifinals", matchNumber: 2, nextYoutubeId: "67-NLiMumYs" },
      // Quarterfinals (4)
      { youtubeId: "soYFKQBqwTY", stage: "Quarterfinals", matchNumber: 1, nextYoutubeId: "ucf1BwIJO-A" },
      { youtubeId: "cIteF6NS11g", stage: "Quarterfinals", matchNumber: 2, nextYoutubeId: "ucf1BwIJO-A" },
      { youtubeId: "3TS95c8L2Jc", stage: "Quarterfinals", matchNumber: 3, nextYoutubeId: "-mJqDfg9a4U" },
      { youtubeId: "TbcnDAzHJx8", stage: "Quarterfinals", matchNumber: 4, nextYoutubeId: "-mJqDfg9a4U" },
      // Round of 16 (8)
      { youtubeId: "kVZBi0M1oxk", stage: "Round of 16", matchNumber: 1, nextYoutubeId: "soYFKQBqwTY" },
      { youtubeId: "eTGIFR8jodc", stage: "Round of 16", matchNumber: 2, nextYoutubeId: "soYFKQBqwTY" },
      { youtubeId: "zpzsCX52tnI", stage: "Round of 16", matchNumber: 3, nextYoutubeId: "cIteF6NS11g" },
      { youtubeId: "CHZTqrdLshI", stage: "Round of 16", matchNumber: 4, nextYoutubeId: "cIteF6NS11g" },
      { youtubeId: "yhxbwJ2zI08", stage: "Round of 16", matchNumber: 5, nextYoutubeId: "3TS95c8L2Jc" },
      { youtubeId: "KEIyJGiLUK0", stage: "Round of 16", matchNumber: 6, nextYoutubeId: "3TS95c8L2Jc" },
      { youtubeId: "vGgLWyWMC9E", stage: "Round of 16", matchNumber: 7, nextYoutubeId: "TbcnDAzHJx8" },
      { youtubeId: "NQbMWkHi71s", stage: "Round of 16", matchNumber: 8, nextYoutubeId: "TbcnDAzHJx8" },
      // Round of 32 (16)
      { youtubeId: "0ImYpRkTupk", stage: "Round of 32", matchNumber: 1, nextYoutubeId: "kVZBi0M1oxk" },
      { youtubeId: "UmOTepMHiK4", stage: "Round of 32", matchNumber: 2, nextYoutubeId: "kVZBi0M1oxk" },
      { youtubeId: "bnezm4szGbk", stage: "Round of 32", matchNumber: 3, nextYoutubeId: "eTGIFR8jodc" },
      { youtubeId: "NtO_g530jh0", stage: "Round of 32", matchNumber: 4, nextYoutubeId: "eTGIFR8jodc" },
      { youtubeId: "vePRAh1Ti2k", stage: "Round of 32", matchNumber: 5, nextYoutubeId: "zpzsCX52tnI" },
      { youtubeId: "8wOxF53JHws", stage: "Round of 32", matchNumber: 6, nextYoutubeId: "zpzsCX52tnI" },
      { youtubeId: "0o-Dl5tqigI", stage: "Round of 32", matchNumber: 7, nextYoutubeId: "CHZTqrdLshI" },
      { youtubeId: "p3N4nsewyXc", stage: "Round of 32", matchNumber: 8, nextYoutubeId: "CHZTqrdLshI" },
      { youtubeId: "u1gq03zStSk", stage: "Round of 32", matchNumber: 9, nextYoutubeId: "yhxbwJ2zI08" },
      { youtubeId: "wIBPHsFBVQk", stage: "Round of 32", matchNumber: 10, nextYoutubeId: "yhxbwJ2zI08" },
      { youtubeId: "cbaZt0A4Hgw", stage: "Round of 32", matchNumber: 11, nextYoutubeId: "KEIyJGiLUK0" },
      { youtubeId: "9gNh2uJEYxg", stage: "Round of 32", matchNumber: 12, nextYoutubeId: "KEIyJGiLUK0" },
      { youtubeId: "EkIvTSpSFNs", stage: "Round of 32", matchNumber: 13, nextYoutubeId: "vGgLWyWMC9E" },
      { youtubeId: "PDu-tp-eRCU", stage: "Round of 32", matchNumber: 14, nextYoutubeId: "vGgLWyWMC9E" },
      { youtubeId: "R0RNwsxcF5I", stage: "Round of 32", matchNumber: 15, nextYoutubeId: "NQbMWkHi71s" },
      { youtubeId: "PuXgN57Bluo", stage: "Round of 32", matchNumber: 16, nextYoutubeId: "NQbMWkHi71s" },
    ],
  },
  {
    name: "Giniling Festival 2017",
    slug: "giniling-festival-2017",
    year: 2017,
    seriesRootSlug: "giniling-festival-2016",
    matches: [
      // Finals (1)
      { youtubeId: "C4GWWFjqido", stage: "Finals", matchNumber: 1, nextYoutubeId: null },
      // Semifinals (2)
      { youtubeId: "O6c_K2-hnkA", stage: "Semifinals", matchNumber: 1, nextYoutubeId: "C4GWWFjqido" },
      { youtubeId: "JprSvlCnp8k", stage: "Semifinals", matchNumber: 2, nextYoutubeId: "C4GWWFjqido" },
      // Quarterfinals (4)
      { youtubeId: "6KiH_sbqNFQ", stage: "Quarterfinals", matchNumber: 1, nextYoutubeId: "O6c_K2-hnkA" },
      { youtubeId: "N6l6AKey1BI", stage: "Quarterfinals", matchNumber: 2, nextYoutubeId: "O6c_K2-hnkA" },
      { youtubeId: "w-w4xWNyH24", stage: "Quarterfinals", matchNumber: 3, nextYoutubeId: "JprSvlCnp8k" },
      { youtubeId: "DDXTvtILngw", stage: "Quarterfinals", matchNumber: 4, nextYoutubeId: "JprSvlCnp8k" },
      // Round of 16 (7 uploaded matches at Sausage Party)
      { youtubeId: "1MajGC6dgP8", stage: "Round of 16", matchNumber: 1, nextYoutubeId: "6KiH_sbqNFQ" },
      { youtubeId: "uQ7FTSd7SQU", stage: "Round of 16", matchNumber: 2, nextYoutubeId: "6KiH_sbqNFQ" },
      { youtubeId: "YLozOJUy3fg", stage: "Round of 16", matchNumber: 3, nextYoutubeId: "N6l6AKey1BI" },
      // Righteous One vs Mastafeat: both appear in QF (one via replacement/wildcard), leave nextYoutubeId null until verified by audio
      { youtubeId: "LWt9_KyhZ2s", stage: "Round of 16", matchNumber: 4, nextYoutubeId: null },
      { youtubeId: "w4WSKaE9Eds", stage: "Round of 16", matchNumber: 5, nextYoutubeId: "w-w4xWNyH24" },
      { youtubeId: "3eW1oGCi4ys", stage: "Round of 16", matchNumber: 6, nextYoutubeId: "w-w4xWNyH24" },
      { youtubeId: "Jj25c1VZgE8", stage: "Round of 16", matchNumber: 7, nextYoutubeId: "DDXTvtILngw" },
      // Round of 32 (13 verified advancing matches from Marsokerista & Abriletra)
      { youtubeId: "4Up8ePID8xw", stage: "Round of 32", matchNumber: 1, nextYoutubeId: "1MajGC6dgP8" },
      { youtubeId: "sgP2xB6YuTw", stage: "Round of 32", matchNumber: 2, nextYoutubeId: "1MajGC6dgP8" },
      { youtubeId: "dUz6c2LyQ1E", stage: "Round of 32", matchNumber: 3, nextYoutubeId: "uQ7FTSd7SQU" },
      { youtubeId: "VGPDlglD7sI", stage: "Round of 32", matchNumber: 4, nextYoutubeId: "uQ7FTSd7SQU" },
      { youtubeId: "MjQsziVSzVs", stage: "Round of 32", matchNumber: 5, nextYoutubeId: "YLozOJUy3fg" },
      { youtubeId: "S5danP9aNrQ", stage: "Round of 32", matchNumber: 6, nextYoutubeId: "YLozOJUy3fg" },
      { youtubeId: "uWGHj4aZtVc", stage: "Round of 32", matchNumber: 7, nextYoutubeId: "LWt9_KyhZ2s" },
      { youtubeId: "ke1covMYKnA", stage: "Round of 32", matchNumber: 8, nextYoutubeId: "LWt9_KyhZ2s" },
      { youtubeId: "cKJDgbi0ndw", stage: "Round of 32", matchNumber: 9, nextYoutubeId: "w4WSKaE9Eds" },
      { youtubeId: "gFC37SVJPUU", stage: "Round of 32", matchNumber: 10, nextYoutubeId: "w4WSKaE9Eds" },
      { youtubeId: "O4cB8KbE9Hw", stage: "Round of 32", matchNumber: 11, nextYoutubeId: "3eW1oGCi4ys" },
      { youtubeId: "gUzhNkXmRmc", stage: "Round of 32", matchNumber: 12, nextYoutubeId: "Jj25c1VZgE8" },
      { youtubeId: "Z5n0J1F5nYs", stage: "Round of 32", matchNumber: 13, nextYoutubeId: "Jj25c1VZgE8" },
    ],
  },
  {
    name: "Giniling Festival 2019",
    slug: "giniling-festival-2019",
    year: 2019,
    seriesRootSlug: "giniling-festival-2016",
    matches: [
      // Round of 16 (8 matches at Sausage Party 2)
      { youtubeId: "uiMAi1aoFhc", stage: "Round of 16", matchNumber: 1, nextYoutubeId: null },
      { youtubeId: "52JrxCVAcHU", stage: "Round of 16", matchNumber: 2, nextYoutubeId: null },
      { youtubeId: "a8Yebhvncts", stage: "Round of 16", matchNumber: 3, nextYoutubeId: null },
      { youtubeId: "WtvbkctqSe0", stage: "Round of 16", matchNumber: 4, nextYoutubeId: null },
      { youtubeId: "1CH_ATznEzE", stage: "Round of 16", matchNumber: 5, nextYoutubeId: null },
      { youtubeId: "Wx2Jcsk9ko8", stage: "Round of 16", matchNumber: 6, nextYoutubeId: null },
      { youtubeId: "4vRDf-G8NAI", stage: "Round of 16", matchNumber: 7, nextYoutubeId: null },
      { youtubeId: "_ufyBL0FX0g", stage: "Round of 16", matchNumber: 8, nextYoutubeId: null },
      // Round of 32 (16 matches across Marsokerista 2 & Abriletra 2)
      { youtubeId: "bA_Grxy8Y_M", stage: "Round of 32", matchNumber: 1, nextYoutubeId: "uiMAi1aoFhc" },
      { youtubeId: "zz42GenQgNA", stage: "Round of 32", matchNumber: 2, nextYoutubeId: "uiMAi1aoFhc" },
      { youtubeId: "GEGaavHB-UU", stage: "Round of 32", matchNumber: 3, nextYoutubeId: "52JrxCVAcHU" },
      { youtubeId: "xdclJyp60Po", stage: "Round of 32", matchNumber: 4, nextYoutubeId: "52JrxCVAcHU" },
      { youtubeId: "KZ2Zm9l8Txc", stage: "Round of 32", matchNumber: 5, nextYoutubeId: "a8Yebhvncts" },
      { youtubeId: "nt078On7-5k", stage: "Round of 32", matchNumber: 6, nextYoutubeId: "a8Yebhvncts" },
      { youtubeId: "O7ta7DFUvP8", stage: "Round of 32", matchNumber: 7, nextYoutubeId: "WtvbkctqSe0" },
      { youtubeId: "bJ9qWM68AO0", stage: "Round of 32", matchNumber: 8, nextYoutubeId: "WtvbkctqSe0" },
      { youtubeId: "B8a3_CXoh_s", stage: "Round of 32", matchNumber: 9, nextYoutubeId: "1CH_ATznEzE" },
      { youtubeId: "Q6gWCQeN6HA", stage: "Round of 32", matchNumber: 10, nextYoutubeId: "1CH_ATznEzE" },
      { youtubeId: "cjcOIyvYaTc", stage: "Round of 32", matchNumber: 11, nextYoutubeId: "Wx2Jcsk9ko8" },
      { youtubeId: "RPIDW33M0pA", stage: "Round of 32", matchNumber: 12, nextYoutubeId: "Wx2Jcsk9ko8" },
      { youtubeId: "AU7uwoXKo8E", stage: "Round of 32", matchNumber: 13, nextYoutubeId: "4vRDf-G8NAI" },
      { youtubeId: "tJi4LI-LbUg", stage: "Round of 32", matchNumber: 14, nextYoutubeId: "4vRDf-G8NAI" },
      { youtubeId: "lGN9g9yeV5o", stage: "Round of 32", matchNumber: 15, nextYoutubeId: "_ufyBL0FX0g" },
      { youtubeId: "aUd4F4yaNXE", stage: "Round of 32", matchNumber: 16, nextYoutubeId: "_ufyBL0FX0g" },
    ],
  },
];

function normKey(s: string): string {
  return (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function slugify(s: string): string {
  return (s || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function isNonRapBahayKatayVideo(title: string): { skip: boolean; reason: string | null } {
  const tl = (title || "").toLowerCase();
  if (tl.includes("jokes battle") || tl.includes("pujoke")) {
    return { skip: true, reason: "Excluded non-rap comedy segment (Pujoke Ulo Jokes Battle)." };
  }
  if (tl.includes("feudtrip")) {
    return { skip: true, reason: "Excluded scripted drama-rap roleplay (Feudtrip)." };
  }
  return { skip: false, reason: null };
}

function parseBahayKatayTitle(title: string): {
  eventRawName: string;
  sides: string[][];
  matchFormat: string;
} {
  const evMatch = title.match(/@\s*(.+)$/);
  const eventRawName = evMatch ? evMatch[1].trim() : "";

  let matchup = title.replace(/^bahay\s+katay\s*[-–:]\s*/i, "");
  matchup = matchup.split(/\s*[-–]\s*(?:rap|freestyle)\s+battle|\s*@/i)[0].trim();

  const rawSides = matchup
    .split(/\s+vs\.?\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const sides = rawSides.map((side) =>
    side
      .split(/\s*(?:&|\/|\+)\s*/)
      .map((m) => m.trim())
      .filter(Boolean)
  );

  let matchFormat = "1v1";
  if (sides.length === 2) {
    const a = sides[0].length;
    const b = sides[1].length;
    if (a === 2 && b === 2) matchFormat = "2v2";
    else if (a === 3 && b === 3) matchFormat = "3v3";
    else if (a !== b) matchFormat = "handicap";
  } else if (sides.length === 3) {
    matchFormat = "3way";
  } else if (sides.length >= 4) {
    matchFormat = "royal_rumble";
  }

  return { eventRawName, sides, matchFormat };
}

function parsePrimaryHostFromDescription(description: string): string | null {
  const d = `${(description || "").replace(/\r/g, "")}\n\n`;
  const m = d.match(
    /hosted\s+by\s*:\s*\n([\s\S]*?)(?:\n\s*\n|\n(?:rap\s+battle|freestyle|judged|instrumental|music|video|beat|played|sponsored|introduction))/i
  );
  if (!m) return null;
  const lines = m[1]
    .split("\n")
    .map((l) => l.replace(/https?:\/\/\S+/g, "").replace(/^\s*[-,&]+\s*|\s*[-,&]+\s*$/g, "").trim())
    .filter((l) => l && !/^https?:|^www\.|^fb\.|^(and|&)$/i.test(l));
  return lines[0] || null;
}

async function fetchAllPaginated<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(`Supabase query failed: ${error.message}`);
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }
  const resilientFetch: typeof fetch = async (input, init) => {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await fetch(input, {
          ...init,
          signal: AbortSignal.timeout(20_000),
        });
      } catch (err) {
        lastErr = err;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
      }
    }
    throw lastErr;
  };
  const supabase: SupabaseClient = createClient(supabaseUrl, supabaseKey, {
    global: { fetch: resilientFetch },
  });

  // 1. Resolve Bahay Katay organization & YouTube channel
  const { data: org, error: orgErr } = await supabase
    .from("organizations")
    .select("id, name, slug")
    .eq("slug", "bahaykatay")
    .single();
  if (orgErr || !org) throw new Error(`Organization "bahaykatay" not found: ${orgErr?.message}`);

  const { data: channels, error: chErr } = await supabase
    .from("youtube_channels")
    .select("id, channel_id, channel_title")
    .eq("organization_id", org.id);
  if (chErr || !channels?.length) throw new Error(`No youtube_channels for ${org.name}`);

  const channelIds = channels.map((c) => c.id as string);

  interface RawVideo {
    id: string;
    youtube_id: string;
    youtube_title: string;
    youtube_description: string | null;
    duration_seconds: number | null;
    published_at: string | null;
    auto_battle_status: string | null;
    battle_youtube_parts: Array<{ id: string; battle_id: string; part_index: number }> | null;
  }

  const videos = await fetchAllPaginated<RawVideo>((from, to) =>
    supabase
      .from("youtube_videos")
      .select(
        "id, youtube_id, youtube_title, youtube_description, duration_seconds, published_at, auto_battle_status, battle_youtube_parts(id, battle_id, part_index)"
      )
      .in("youtube_channel_id", channelIds)
      .order("published_at", { ascending: true })
      .range(from, to)
  );

  // Load all emcees & existing battle slugs + existing org events & tournaments
  const [emcees, existingSlugsRows, existingOrgEvents, existingOrgTournaments] =
    await Promise.all([
      fetchAllPaginated<{ id: string; stage_name: string; slug: string; aliases: string[] | null }>(
        (from, to) =>
          supabase.from("emcees").select("id, stage_name, slug, aliases").range(from, to)
      ),
      fetchAllPaginated<{ slug: string }>((from, to) =>
        supabase.from("battles").select("slug").range(from, to)
      ),
      supabase
        .from("events")
        .select("id, event_name, slug, series_id")
        .eq("organization_id", org.id)
        .then((r) => r.data || []),
      supabase
        .from("tournaments")
        .select("id, name, slug")
        .eq("organization_id", org.id)
        .then((r) => r.data || []),
    ]);

  const emceeByNorm = new Map<string, { id: string; stage_name: string; slug: string }>();
  const existingEmceeSlugs = new Set<string>();
  for (const e of emcees) {
    existingEmceeSlugs.add(e.slug);
    emceeByNorm.set(normKey(e.stage_name), e);
    for (const a of e.aliases || []) {
      if (a && a.trim() && !emceeByNorm.has(normKey(a))) {
        emceeByNorm.set(normKey(a), e);
      }
    }
  }

  const takenBattleSlugs = new Set(existingSlugsRows.map((r) => r.slug));
  const eventSpecByRaw = new Map(BAHAY_KATAY_EVENTS.map((e) => [e.rawName.toLowerCase(), e]));

  // Classify videos & collect missing emcees
  const skippedVideos: Array<{ video: RawVideo; reason: string }> = [];
  const alreadyLinkedVideos: RawVideo[] = [];
  const toCreateBattles: Array<{
    video: RawVideo;
    eventSpec: EventSpec;
    sides: string[][];
    matchFormat: string;
    hostRaw: string | null;
  }> = [];

  const newEmceesToCreate = new Map<string, { stage_name: string; slug: string; aliases: string[] }>();

  const resolveCanonicalDisplay = (rawName: string): string => {
    const trimmed = rawName.trim();
    return CANONICAL_NAME_OVERRIDES[trimmed.toLowerCase()] || trimmed;
  };

  for (const video of videos) {
    const skipCheck = isNonRapBahayKatayVideo(video.youtube_title);
    if (skipCheck.skip) {
      skippedVideos.push({ video, reason: skipCheck.reason! });
      continue;
    }

    if (video.battle_youtube_parts && video.battle_youtube_parts.length > 0) {
      alreadyLinkedVideos.push(video);
      continue;
    }

    const parsed = parseBahayKatayTitle(video.youtube_title);
    const eventSpec = eventSpecByRaw.get(parsed.eventRawName.toLowerCase());
    if (!eventSpec) {
      throw new Error(
        `Unmapped Bahay Katay event "${parsed.eventRawName}" on video ${video.youtube_id} ("${video.youtube_title}")`
      );
    }
    if (parsed.sides.length < 2) {
      throw new Error(`Could not parse >=2 sides from "${video.youtube_title}"`);
    }

    for (const side of parsed.sides) {
      for (const rawName of side) {
        const canonical = resolveCanonicalDisplay(rawName);
        const nk = normKey(canonical);
        if (!emceeByNorm.has(nk) && !newEmceesToCreate.has(nk)) {
          let emSlug = slugify(canonical) || `emcee-${nk}`;
          if (existingEmceeSlugs.has(emSlug)) {
            emSlug = `${emSlug}-bk`;
          }
          existingEmceeSlugs.add(emSlug);
          newEmceesToCreate.set(nk, {
            stage_name: canonical,
            slug: emSlug,
            aliases: NEW_EMCEE_ALIASES[canonical] || [],
          });
        }
      }
    }

    const hostRaw = parsePrimaryHostFromDescription(video.youtube_description || "");
    toCreateBattles.push({
      video,
      eventSpec,
      sides: parsed.sides,
      matchFormat: parsed.matchFormat,
      hostRaw,
    });
  }

  const existingEventBySlug = new Map(
    existingOrgEvents.map((e: any) => [e.slug as string, e as { id: string; slug: string }])
  );
  const eventsToCreate = BAHAY_KATAY_EVENTS.filter((e) => !existingEventBySlug.has(e.slug));

  console.log(`=== BAHAY KATAY INGESTION PLAN (${args.apply ? "APPLY" : "DRY RUN"}) ===`);
  console.log(`Organization:           ${org.name} (${org.id})`);
  console.log(`Total videos on channel:${videos.length}`);
  console.log(`Skipped non-rap videos: ${skippedVideos.length} (16 Pujoke Ulo + 2 Feudtrip)`);
  console.log(`Already linked videos:  ${alreadyLinkedVideos.length}`);
  console.log(`Events to create:       ${eventsToCreate.length} / ${BAHAY_KATAY_EVENTS.length}`);
  console.log(`New emcees to create:   ${newEmceesToCreate.size}`);
  console.log(`Battles to create:      ${toCreateBattles.length} (status=${args.status})`);
  console.log(
    `Tournaments to wire:    ${args.skipTournaments ? 0 : GINILING_TOURNAMENTS.length} (${GINILING_TOURNAMENTS.reduce((s, t) => s + t.matches.length, 0)} tournament battles)`
  );

  if (newEmceesToCreate.size > 0) {
    console.log("\nNew emcees:");
    for (const e of newEmceesToCreate.values()) {
      console.log(
        `  + ${e.stage_name} (${e.slug})${e.aliases.length ? ` [aliases: ${e.aliases.join(", ")}]` : ""}`
      );
    }
  }

  if (!args.apply) {
    console.log("\n[DRY RUN] No changes written to Supabase. Pass --apply to commit.");
    return;
  }

  const nowIso = new Date().toISOString();

  // Step 1: Create missing events & series_id chains + event_organizations
  const eventIdBySlug = new Map<string, string>(
    existingOrgEvents.map((e: any) => [e.slug as string, e.id as string])
  );
  const seriesRootEventId = new Map<string, string>();
  for (const spec of BAHAY_KATAY_EVENTS) {
    const existingId = eventIdBySlug.get(spec.slug);
    if (existingId) {
      if (spec.seriesKey && !seriesRootEventId.has(spec.seriesKey)) {
        seriesRootEventId.set(spec.seriesKey, existingId);
      }
      continue;
    }

    const seriesId = spec.seriesKey ? (seriesRootEventId.get(spec.seriesKey) ?? null) : null;
    const { data: createdEv, error: evErr } = await supabase
      .from("events")
      .insert([
        {
          organization_id: org.id,
          event_name: spec.eventName,
          slug: spec.slug,
          date: spec.date,
          year: spec.year,
          venue_name: spec.venueName,
          city: spec.city,
          country: "Philippines",
          series_id: seriesId,
          status: args.status,
        },
      ])
      .select("id")
      .single();
    if (evErr || !createdEv) {
      throw new Error(`Failed creating event "${spec.eventName}": ${evErr?.message}`);
    }

    eventIdBySlug.set(spec.slug, createdEv.id);
    if (spec.seriesKey && !seriesRootEventId.has(spec.seriesKey)) {
      seriesRootEventId.set(spec.seriesKey, createdEv.id);
    }

    const { error: eoErr } = await supabase.from("event_organizations").insert([
      {
        event_id: createdEv.id,
        organization_id: org.id,
        is_primary: true,
        sort_order: 0,
      },
    ]);
    if (eoErr && eoErr.code !== "23505") {
      throw new Error(`Failed linking event_organizations for "${spec.eventName}": ${eoErr.message}`);
    }
  }
  console.log(`\n[1/5] Events ready: ${eventIdBySlug.size}`);

  // Step 2: Create missing emcees
  if (newEmceesToCreate.size > 0) {
    const payload = Array.from(newEmceesToCreate.values()).map((e) => ({
      stage_name: e.stage_name,
      slug: e.slug,
      aliases: e.aliases.length > 0 ? e.aliases : null,
      status: "published",
    }));
    const { data: insertedEmcees, error: emErr } = await supabase
      .from("emcees")
      .insert(payload)
      .select("id, stage_name, slug");
    if (emErr || !insertedEmcees) {
      throw new Error(`Failed creating new emcees: ${emErr?.message}`);
    }
    for (const e of insertedEmcees as Array<{ id: string; stage_name: string; slug: string }>) {
      emceeByNorm.set(normKey(e.stage_name), e);
    }
    console.log(`[2/5] Created ${insertedEmcees.length} new emcees.`);
  } else {
    console.log(`[2/5] No new emcees needed.`);
  }

  // Step 3: Mark non-rap videos as skipped
  for (const item of skippedVideos) {
    if (item.video.auto_battle_status === "skipped") continue;
    const { error: skipErr } = await supabase
      .from("youtube_videos")
      .update({
        auto_battle_status: "skipped",
        auto_battle_id: null,
        auto_battle_meta: {
          action: "skipped",
          reason: item.reason,
          processed_at: nowIso,
        },
      })
      .eq("id", item.video.id);
    if (skipErr) {
      throw new Error(`Failed marking skipped video ${item.video.youtube_id}: ${skipErr.message}`);
    }
  }
  console.log(`[3/5] Marked ${skippedVideos.length} non-rap videos as skipped.`);

  // Step 4: Create battles, participants, and battle_youtube_parts
  // Also index any existing org battles with 0 youtube parts (recovers cleanly from interrupted runs)
  const existingOrgEventIds = Array.from(eventIdBySlug.values());
  const orphanBattleByKey = new Map<string, string>();
  if (existingOrgEventIds.length > 0) {
    const { data: existingOrgBattles } = await supabase
      .from("battles")
      .select("id, event_id, name, battle_participants(id), battle_youtube_parts(id)")
      .in("event_id", existingOrgEventIds);
    for (const b of (existingOrgBattles || []) as any[]) {
      if (!b.battle_youtube_parts || b.battle_youtube_parts.length === 0) {
        orphanBattleByKey.set(`${b.event_id}::${(b.name || "").toLowerCase()}`, b.id);
      }
    }
  }

  const allocateUniqueBattleSlug = (baseSlug: string, year: number): string => {
    const cleanBase = baseSlug || "untitled-battle";
    const candidates = [
      cleanBase,
      `${cleanBase}-${year}`,
      `${cleanBase}-bahaykatay`,
      `${cleanBase}-bahaykatay-${year}`,
      `${cleanBase}-2`,
      `${cleanBase}-3`,
    ];
    for (const c of candidates) {
      if (!takenBattleSlugs.has(c)) {
        takenBattleSlugs.add(c);
        return c;
      }
    }
    const fallback = `${cleanBase}-${Date.now().toString().slice(-5)}`;
    takenBattleSlugs.add(fallback);
    return fallback;
  };

  const battleIdByYoutubeId = new Map<string, string>();
  for (const v of alreadyLinkedVideos) {
    if (v.battle_youtube_parts?.[0]?.battle_id) {
      battleIdByYoutubeId.set(v.youtube_id, v.battle_youtube_parts[0].battle_id);
    }
  }

  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let createdBattlesCount = 0;

  for (const item of toCreateBattles) {
    const eventId = eventIdBySlug.get(item.eventSpec.slug)!;

    const resolvedParticipants: Array<{
      emcee_id: string;
      stage_name: string;
      team_side: string;
      billed_as: string;
    }> = [];
    const displaySides: string[] = [];

    item.sides.forEach((sideMembers, sIdx) => {
      const teamSide = alphabet[sIdx] || `s${sIdx}`;
      const sideDisplay: string[] = [];
      for (const rawName of sideMembers) {
        const canonical = resolveCanonicalDisplay(rawName);
        const match = emceeByNorm.get(normKey(canonical));
        if (!match) {
          throw new Error(
            `Unresolved participant "${rawName}" (canonical "${canonical}") on ${item.video.youtube_id}`
          );
        }
        sideDisplay.push(match.stage_name);
        resolvedParticipants.push({
          emcee_id: match.id,
          stage_name: match.stage_name,
          team_side: teamSide,
          billed_as: rawName,
        });
      }
      displaySides.push(sideDisplay.join(" & "));
    });

    const battleName = displaySides.join(" vs ");
    const orphanKey = `${eventId}::${battleName.toLowerCase()}`;
    let battleId = orphanBattleByKey.get(orphanKey) || null;
    let uniqueSlug = "";

    if (!battleId) {
      const baseSlug = battleSlugFromTitle(battleName);
      uniqueSlug = allocateUniqueBattleSlug(baseSlug, item.eventSpec.year);

      let hostId: string | null = null;
      let guestHostName: string | null = null;
      if (item.hostRaw) {
        const canonicalHost = resolveCanonicalDisplay(item.hostRaw);
        const hostEmcee = emceeByNorm.get(normKey(canonicalHost));
        if (hostEmcee) hostId = hostEmcee.id;
        else guestHostName = item.hostRaw;
      }

      const { data: createdBattle, error: bErr } = await supabase
        .from("battles")
        .insert([
          {
            name: battleName,
            slug: uniqueSlug,
            event_id: eventId,
            match_format: item.matchFormat,
            vocal_format: "on_beat",
            primary_language: "Tagalog",
            host_id: hostId,
            guest_host_name: guestHostName,
            is_promo: false,
            is_tryout: false,
            status: args.status,
          },
        ])
        .select("id")
        .single();

      if (bErr || !createdBattle) {
        throw new Error(`Failed creating battle "${battleName}" (${uniqueSlug}): ${bErr?.message}`);
      }
      battleId = createdBattle.id as string;

      const { error: pErr } = await supabase.from("battle_participants").insert(
        resolvedParticipants.map((p) => ({
          battle_id: battleId,
          emcee_id: p.emcee_id,
          team_side: p.team_side,
          billed_as: p.billed_as,
          is_unofficial: false,
        }))
      );
      if (pErr) {
        throw new Error(`Failed inserting participants for ${uniqueSlug}: ${pErr.message}`);
      }
    } else {
      console.log(`  [RECOVER] Reusing interrupted orphan battle ${battleId} for "${battleName}"`);
      orphanBattleByKey.delete(orphanKey);
    }

    const { error: partErr } = await supabase.from("battle_youtube_parts").insert([
      {
        battle_id: battleId,
        youtube_video_id: item.video.id,
        part_index: 1,
        part_label: null,
      },
    ]);
    if (partErr) {
      throw new Error(`Failed linking video ${item.video.youtube_id} to ${battleId}: ${partErr.message}`);
    }

    const { error: vidErr } = await supabase
      .from("youtube_videos")
      .update({
        auto_battle_status: args.status === "published" ? "linked" : "created_draft",
        auto_battle_id: battleId,
        auto_battle_meta: {
          action: "created_draft",
          reason: `Ingested via Bahay Katay script (${item.eventSpec.eventName}).`,
          matched_event_id: eventId,
          matched_event_name: item.eventSpec.eventName,
          matched_emcee_count: resolvedParticipants.length,
          total_parsed_emcees: resolvedParticipants.length,
          unmatched_participants: [],
          processed_at: nowIso,
        },
      })
      .eq("id", item.video.id);
    if (vidErr) {
      throw new Error(`Failed updating youtube_videos status for ${item.video.youtube_id}: ${vidErr.message}`);
    }

    battleIdByYoutubeId.set(item.video.youtube_id, battleId);
    createdBattlesCount++;
    if (createdBattlesCount % 15 === 0 || createdBattlesCount === toCreateBattles.length) {
      console.log(`  [4/5 progress] ${createdBattlesCount}/${toCreateBattles.length} battles linked`);
    }
  }
  console.log(`[4/5] Created ${createdBattlesCount} battles (${battleIdByYoutubeId.size} total linked).`);

  // Step 5: Wire the 3 Giniling Festival tournaments & bracket edges
  if (!args.skipTournaments) {
    const tournamentIdBySlug = new Map<string, string>(
      existingOrgTournaments.map((t: any) => [t.slug as string, t.id as string])
    );

    let totalWiredBattles = 0;
    let totalWiredEdges = 0;

    for (const tSpec of GINILING_TOURNAMENTS) {
      let tournamentId = tournamentIdBySlug.get(tSpec.slug);
      if (!tournamentId) {
        const seriesId = tSpec.seriesRootSlug
          ? (tournamentIdBySlug.get(tSpec.seriesRootSlug) ?? null)
          : null;
        const { data: createdT, error: tErr } = await supabase
          .from("tournaments")
          .insert([
            {
              name: tSpec.name,
              slug: tSpec.slug,
              year: tSpec.year,
              organization_id: org.id,
              series_id: seriesId,
              status: args.status,
            },
          ])
          .select("id")
          .single();
        if (tErr || !createdT) {
          throw new Error(`Failed creating tournament "${tSpec.name}": ${tErr?.message}`);
        }
        tournamentId = createdT.id as string;
        tournamentIdBySlug.set(tSpec.slug, tournamentId);
      }

      // Check existing tournament_battles for idempotency
      const { data: existingTb } = await supabase
        .from("tournament_battles")
        .select("id, battle_id")
        .eq("tournament_id", tournamentId);
      const tbIdByBattleId = new Map<string, string>(
        (existingTb || []).map((r: any) => [r.battle_id as string, r.id as string])
      );

      // Insert in reverse order (Finals -> SF -> QF -> R16 -> R32) so next_match_id is already created!
      const tbIdByYoutubeId = new Map<string, string>();
      for (const m of tSpec.matches) {
        const battleId = battleIdByYoutubeId.get(m.youtubeId);
        if (!battleId) {
          throw new Error(`Missing battleId for tournament match ${m.youtubeId} in ${tSpec.name}`);
        }
        const existingTbId = tbIdByBattleId.get(battleId);
        if (existingTbId) {
          tbIdByYoutubeId.set(m.youtubeId, existingTbId);
          continue;
        }

        const nextMatchId = m.nextYoutubeId ? (tbIdByYoutubeId.get(m.nextYoutubeId) ?? null) : null;
        if (m.nextYoutubeId && !nextMatchId) {
          throw new Error(`Ordering error: next match ${m.nextYoutubeId} not yet inserted for ${m.youtubeId}`);
        }

        const { data: createdTb, error: tbErr } = await supabase
          .from("tournament_battles")
          .insert([
            {
              tournament_id: tournamentId,
              battle_id: battleId,
              stage: m.stage,
              match_number: m.matchNumber,
              next_match_id: nextMatchId,
            },
          ])
          .select("id")
          .single();
        if (tbErr || !createdTb) {
          throw new Error(`Failed inserting tournament_battle for ${m.youtubeId}: ${tbErr?.message}`);
        }
        tbIdByYoutubeId.set(m.youtubeId, createdTb.id);
        totalWiredBattles++;
        if (nextMatchId) totalWiredEdges++;
      }
    }

    console.log(
      `[5/5] Tournaments wired: ${GINILING_TOURNAMENTS.length} tournaments, ${totalWiredBattles} tournament_battles, ${totalWiredEdges} bracket advancement edges.`
    );
  }

  console.log("\nDone! Bahay Katay ingestion completed cleanly.");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
