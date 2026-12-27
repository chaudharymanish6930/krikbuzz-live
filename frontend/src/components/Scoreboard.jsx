function formatOvers(legalBalls = 0) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export default function Scoreboard({ match, wsStatus }) {
  if (!match) return null;

  const overs = formatOvers(match.legal_balls);
  const crr =
    match.legal_balls > 0
      ? ((match.runs / match.legal_balls) * 6).toFixed(2)
      : '0.00';

  return (
    <section className="scoreboard">
      <div className="sb-top">
        <span className="pill">{match.status?.toUpperCase() || 'LIVE'}</span>
        <span className={`ws-dot ws-${wsStatus}`}>WS: {wsStatus}</span>
      </div>
      <h1>{match.title}</h1>
      <div className="sb-score">
        <div>
          <div className="team">{match.batting_team}</div>
          <div className="runs">
            {match.runs}/{match.wickets}
            <span className="overs"> ({overs} ov)</span>
          </div>
        </div>
        <div className="meta">
          <div>Innings {match.innings}</div>
          <div>CRR {crr}</div>
          <div>Seq #{match.last_seq}</div>
        </div>
      </div>
    </section>
  );
}