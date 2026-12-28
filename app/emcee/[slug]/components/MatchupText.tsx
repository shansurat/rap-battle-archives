import { Fragment } from "react";

function renderTeamNames(teamStr: string, keyPrefix: string) {
  const members = teamStr
    .split(/\s*\/\s*/)
    .map((m) => m.trim())
    .filter(Boolean);

  if (members.length <= 1) {
    return <span>{teamStr}</span>;
  }

  return members.map((member, idx) => (
    <Fragment key={`${keyPrefix}-m-${idx}`}>
      {idx > 0 && (
        <>
          {" "}
          <span className="text-muted-foreground/60 font-light">/</span>{" "}
        </>
      )}
      <span>{member}</span>
    </Fragment>
  ));
}

/**
 * Renders a full battle matchup string (e.g. "GL / Plaridhel vs Duo A / Duo B")
 * using the exact /battle/[slug] typography for "vs" and "/".
 */
export function MatchupText({ text }: { text: string }) {
  const teams = text.split(/\s+vs\.?\s+/i);

  if (teams.length <= 1) {
    return <>{renderTeamNames(text, "single")}</>;
  }

  return (
    <>
      {teams.map((team, idx) => (
        <Fragment key={`team-${idx}`}>
          {idx > 0 && (
            <>
              {" "}
              <span className="text-muted-foreground/60 font-medium italic lowercase">
                vs
              </span>{" "}
            </>
          )}
          {renderTeamNames(team.trim(), `t-${idx}`)}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Renders an emcee-perspective opponent line ("vs Vitrum", "as Alias vs Vitrum",
 * or "as Alias w/ Plaridhel vs Duo A / Duo B") using the exact /battle/[slug]
 * typography for "vs" and "/".
 */
export function OpponentMatchupText({
  opponentsLabel,
  teammatesLabel,
  billedAs,
  primaryStageName,
}: {
  opponentsLabel: string;
  teammatesLabel?: string | null;
  billedAs?: string | null;
  primaryStageName?: string | null;
}) {
  const trimmedBilled = billedAs?.trim() || "";
  const trimmedPrimary = primaryStageName?.trim() || "";
  const showBilledAs =
    Boolean(trimmedBilled) &&
    Boolean(trimmedPrimary) &&
    trimmedBilled.toLowerCase() !== trimmedPrimary.toLowerCase();

  return (
    <>
      {showBilledAs && (
        <>
          <span className="text-muted-foreground/60 font-normal">as</span>{" "}
          <span className="text-foreground/80 font-semibold">
            {trimmedBilled}
          </span>{" "}
        </>
      )}
      {teammatesLabel && (
        <>
          <span className="text-muted-foreground/70 font-normal">w/</span>{" "}
          {renderTeamNames(teammatesLabel, "mates")}{" "}
        </>
      )}
      <span className="text-muted-foreground/60 font-medium italic lowercase">
        vs
      </span>{" "}
      {renderTeamNames(opponentsLabel, "opps")}
    </>
  );
}
