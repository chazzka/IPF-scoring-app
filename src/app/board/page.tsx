"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TournamentState } from "@/lib/types";

export default function BoardPage() {
  const [state, setState] = useState<TournamentState | null>(null);

  async function loadState() {
    const res = await fetch("/api/state", { cache: "no-store" });
    const data = (await res.json()) as TournamentState;
    setState(data);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadState().catch(() => undefined);
    const timer = setInterval(() => {
      loadState().catch(() => undefined);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="page-shell board-shell">
      <header className="top-nav">
        <h1>BenchPress Live Board</h1>
        <div className="tabs">
          <Link href="/" className="tab">
            Ovládání
          </Link>
          <Link href="/board" className="tab active">
            Pořadí + matice
          </Link>
        </div>
        {state && (
          <span className={`mode-badge ${state.settings.scoringMode === "IPF" ? "mode-ipf" : "mode-weight"}`}>
            {state.settings.scoringMode === "IPF" ? "IPF GL body" : "Zvednutá váha"}
          </span>
        )}
      </header>

      <main className="layout-grid two-col">
        <section className="panel">
          <div className="panel-heading">
            <h2>Na řadě podle nahlášené váhy</h2>
            <span className="badge">
              Režim: {state?.settings.scoringMode === "IPF" ? "IPF GL" : "Zvednutá váha"}
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Poř.</th>
                  <th>Jméno</th>
                  <th>Pokus</th>
                  <th>Váha</th>
                </tr>
              </thead>
              <tbody>
                {(state?.pendingOrder ?? []).map((p, index) => (
                  <tr key={p.id} className={index === 0 ? "on-deck" : ""}>
                    <td>{index + 1}</td>
                    <td>{p.name}</td>
                    <td>{p.attempt_number}.</td>
                    <td>{p.current_weight?.toFixed(1)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>Matice: kolik musí kdo zvednout</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Jméno</th>
                  <th>Best</th>
                  <th>Teor. best</th>
                  <th>Skóre</th>
                  <th>Potřeba na soupeře nad ním</th>
                  <th>Pokusů zbývá</th>
                </tr>
              </thead>
              <tbody>
                {(state?.ranking ?? []).map((r) => (
                  <tr key={r.participantId}>
                    <td>{r.rank}</td>
                    <td>{r.name}</td>
                    <td>{r.bestLift.toFixed(1)} kg</td>
                    <td style={{ color: r.projectedBest > r.bestLift ? "var(--ok)" : "var(--muted)" }}>
                      {r.projectedBest > 0 ? `${r.projectedBest.toFixed(1)} kg` : "—"}
                    </td>
                    <td>{r.score.toFixed(2)}</td>
                    <td>
                      {r.requiredToBeatAbove === null
                        ? "Vede"
                        : `+${r.requiredToBeatAbove.toFixed(1)} kg (tj. ${r.requiredAttemptToBeatAbove?.toFixed(1)} kg)`}
                    </td>
                    <td>{r.attemptsLeft}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
