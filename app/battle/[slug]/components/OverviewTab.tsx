import { BattleData } from "./types";
import { formatMatchFormat } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";

interface OverviewTabProps {
  battle: BattleData;
  teamList: any[];
  matchupString: string;
  scoreDisplay: string | null;
  hasJudgments: boolean;
  winnerDisplay: string | null;
}

export function OverviewTab({
  battle,
  teamList,
  matchupString,
  scoreDisplay,
  hasJudgments,
  winnerDisplay,
}: OverviewTabProps) {
  // Extract all emcees from teamList to show in the "Cast" section
  const allEmcees = teamList.flat().filter(p => p.emcee);

  const getNaturalSynopsis = () => {
    const isPromo = battle.is_promo;
    const isTryout = battle.is_tryout;
    const isNoShow = false; // We can't access `status` easily unless we add it, but we can check if winner is "No Show" or "Cancelled"
    const isViral = battle.view_count && battle.view_count > 1000000;
    const isClassic = battle.effective_date && (new Date().getFullYear() - new Date(battle.effective_date).getFullYear()) >= 10;
    const language = battle.primary_language ? `${battle.primary_language}-language` : "";
    const format = battle.match_format ? formatMatchFormat(battle.match_format) : "1v1";
    const vocal = battle.vocal_format ? ` (${battle.vocal_format.replace('_', ' ').toLowerCase()})` : "";

    const adjectives = [
      isClassic ? "classic archival" : "",
      isViral ? "viral" : "",
      isPromo ? "promotional" : "",
      isTryout ? "tryout" : "",
      language,
      format
    ].filter(Boolean).join(" ");

    const league = battle.event?.organization?.name;
    const event = battle.event?.event_name;
    const venue = battle.event?.venue_name;
    const locationStr = league && event ? ` at ${league}'s ${event}` : (event ? ` at ${event}` : "");
    const venueStr = venue ? `, held at ${venue}` : "";

    const tournament = battle.tournament;
    const division = battle.division;
    let tournamentStr = "";
    if (tournament) {
      const stage = battle.tournament_stage ? `${battle.tournament_stage} matchup` : "matchup";
      tournamentStr = ` This was a ${stage} in the ${tournament.name} ${tournament.year || ""} tournament`;
      if (division) {
        tournamentStr += ` (${division.name} Division)`;
      }
      tournamentStr += ".";
    } else if (division) {
      tournamentStr = ` This was a ${division.name} Division matchup.`;
    }

    if (!winnerDisplay || winnerDisplay === "Unjudged") {
      return (
        <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{matchupString}</span>{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    if (winnerDisplay === "Draw") {
      return (
        <><span className="font-semibold text-foreground">A Draw</span> between <span className="font-semibold text-foreground">{matchupString}</span> in a {adjectives} rap battle{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    const allEmceesNames = teamList.flat().map(p => p.emcee?.stage_name || p.billed_as);
    const winners = winnerDisplay.split(" / ");
    const losers = allEmceesNames.filter(name => !winners.includes(name));

    if (winners.length > 0 && losers.length > 0) {
      return (
        <><span className="font-semibold text-foreground">{winnerDisplay}</span> defeated <span className="font-semibold text-foreground">{losers.join(" and ")}</span> in a {adjectives} rap battle{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    return (
      <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{matchupString}</span>{vocal}{locationStr}{venueStr}.{tournamentStr}</>
    );
  };

  return (
    <div className="flex flex-col gap-10">
      {/* Synopsis Section */}
      <section className="flex flex-col gap-3">
        <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">
          {getNaturalSynopsis()}
          {hasJudgments && scoreDisplay ? <span className="ml-2 font-medium">Result: {scoreDisplay}</span> : ""}
        </p>
      </section>

      {/* Featured Emcees (Cast) */}
      {allEmcees.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground border-b border-border/50 pb-2">
            Emcees
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-2">
            {allEmcees.map((p: any) => (
              <Link
                key={p.id}
                href={`/emcees/${p.emcee?.slug}`}
                className="flex items-center gap-3 group bg-card border border-border/50 hover:border-foreground/30 hover:bg-muted transition-all p-2 rounded"
              >
                <div className="w-12 h-12 relative rounded-sm overflow-hidden shrink-0 border border-border bg-black/50">
                  {p.emcee?.avatar?.storage_path ? (
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}`}
                      alt={p.emcee.stage_name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground text-xs font-bold uppercase">
                      {p.emcee?.stage_name?.substring(0, 2) || "??"}
                    </div>
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-foreground truncate group-hover:text-blue-400 transition-colors">
                    {p.emcee?.stage_name || p.billed_as}
                  </span>
                  {p.billed_as && p.billed_as !== p.emcee?.stage_name && (
                    <span className="text-[10px] text-muted-foreground truncate">
                      as {p.billed_as}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Key Details (Crew) */}
      <section className="flex flex-col gap-3">
        <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground border-b border-border/50 pb-2">
          Details
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {battle.event?.organization && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">League</span>
              <Link href={`/leagues/${battle.event.organization.slug}`} className="text-sm font-medium text-foreground hover:text-blue-400 transition-colors">
                {battle.event.organization.name}
              </Link>
            </div>
          )}

          {battle.event && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Event</span>
              <Link href={`/events/${battle.event.slug}`} className="text-sm font-medium text-foreground hover:text-blue-400 transition-colors truncate">
                {battle.event.event_name || "Official Event"}
              </Link>
            </div>
          )}

          {battle.event?.venue_name && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Venue</span>
              <span className="text-sm font-medium text-foreground truncate">
                {battle.event.venue_name}
              </span>
            </div>
          )}

          {battle.division && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Division</span>
              <span className="text-sm font-medium text-foreground">
                {battle.division.name}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
