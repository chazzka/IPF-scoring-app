"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { TournamentState } from "@/lib/types";

type NewParticipantForm = {
  name: string;
  bodyweight: string;
  openerWeight: string;
  gender: "M" | "F";
};

const emptyForm: NewParticipantForm = {
  name: "",
  bodyweight: "",
  openerWeight: "",
  gender: "M",
};

export default function AdminPage() {
  const [state, setState] = useState<TournamentState | null>(null);
  const [form, setForm] = useState<NewParticipantForm>(emptyForm);
  const [declaredWeights, setDeclaredWeights] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<string>("");
  const [isBusy, setIsBusy] = useState(false);
  const [modeDraft, setModeDraft] = useState<"IPF" | "WEIGHT">("WEIGHT");

  type EditForm = { name: string; bodyweight: string; gender: "M" | "F"; openerWeight: string };
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ name: "", bodyweight: "", gender: "M", openerWeight: "" });
  const [editWarningAck, setEditWarningAck] = useState(false);

  const [backupName, setBackupName] = useState("amateri");
  const [restoreFile, setRestoreFile] = useState<File | null>(null);

  async function loadState(syncMode = false) {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = (await res.json()) as TournamentState;
      setState(data);
      if (syncMode) setModeDraft(data.settings.scoringMode);
    } catch {
      // silent fail
    }
  }

  useEffect(() => {
    loadState(true).catch(() => undefined);
    const timer = setInterval(() => {
      loadState().catch(() => undefined);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const speakerText =
    "Třetí pokusy lze jednou změnit, ale jen dokud nejste v Top 3 na řadě. Jakmile jste třetí na řadě, pokus se uzavírá.";

  const sortedParticipants = useMemo(() => {
    if (!state) return [];
    return [...state.participants].sort((a, b) => {
      if (a.pending !== b.pending) return a.pending ? -1 : 1;
      if (a.attempt_number !== b.attempt_number) return a.attempt_number - b.attempt_number;
      const aWeight = a.current_weight ?? 9999;
      const bWeight = b.current_weight ?? 9999;
      if (aWeight !== bWeight) return aWeight - bWeight;
      return a.id - b.id;
    });
  }, [state]);

  async function handleAddParticipant(event: FormEvent) {
    event.preventDefault();
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          bodyweight: Number(form.bodyweight),
          openerWeight: Number(form.openerWeight),
          gender: form.gender,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se přidat závodníka."); return; }
      setForm(emptyForm);
      await loadState();
      setMessage("Závodník přidán.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function saveSettings(next: Partial<{ scoringMode: "IPF" | "WEIGHT"; firstAttemptLocked: boolean }>) {
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se uložit nastavení."); return; }
      await loadState(true);
      setMessage("Nastavení uloženo.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function sendAttemptResult(id: number, success: boolean) {
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/participants/${id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ success }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se uložit výsledek pokusu."); return; }
      await loadState();
      setMessage("Výsledek pokusu uložen.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function declare(id: number) {
    const value = Number(declaredWeights[id]);
    if (!Number.isFinite(value) || value <= 0) { setMessage("Vyplň platnou váhu."); return; }

    const participant = state?.participants.find((p) => p.id === id);
    const current = participant?.current_weight ?? participant?.opener_weight ?? 0;
    if (value < current) {
      const ok = window.confirm(`Nová váha ${value} kg je nižší než aktuální ${current} kg. Opravdu snížit?`);
      if (!ok) return;
    }

    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/participants/${id}/declare-weight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weight: value }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se uložit váhu."); return; }
      await loadState();
      setMessage("Váha byla uložena.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function deleteParticipant(id: number, name: string) {
    if (!window.confirm(`Opravdu smazat závodníka ${name}?`)) return;
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/participants/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se smazat závodníka."); return; }
      await loadState();
      setMessage("Závodník byl smazán.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  function openEdit(p: TournamentState["participants"][number]) {
    setEditId(p.id);
    setEditForm({
      name: p.name,
      bodyweight: String(p.bodyweight),
      gender: p.gender,
      openerWeight: String(p.opener_weight),
    });
    setEditWarningAck(false);
  }

  async function resetTournament() {
    if (!window.confirm("Opravdu smazat všechny závodníky a resetovat nastavení?\nTato akce je nevratná.")) return;
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Reset se nezdařil."); return; }
      await loadState(true);
      setMessage("Soutěž byla resetována.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function restoreDb() {
    if (!restoreFile) return;
    if (!window.confirm(`Opravdu nahradit celou databázi souborem „${restoreFile.name}"?\nVšechna aktuální data budou přepsána.`)) return;
    setIsBusy(true);
    setMessage("");
    try {
      const buf = await restoreFile.arrayBuffer();
      const res = await fetch("/api/restore", { method: "POST", body: buf });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se obnovit databázi."); return; }
      setRestoreFile(null);
      await loadState(true);
      setMessage("Databáze obnovena.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  async function saveEdit() {
    if (!editId) return;
    setIsBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/participants/${editId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          bodyweight: Number(editForm.bodyweight),
          gender: editForm.gender,
          openerWeight: Number(editForm.openerWeight),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? "Nepodařilo se uložit změny."); return; }
      setEditId(null);
      await loadState();
      setMessage("Závodník byl upraven.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setIsBusy(false);
    }
  }

  const hasResults = !!state?.participants.some((p) => p.attempt1_result !== null);

  return (
    <div className="page-shell">
      <header className="top-nav">
        <h1>BenchPress Live Scoring</h1>
        <div className="tabs">
          <Link href="/" className="tab active">Ovládání</Link>
          <Link href="/board" className="tab">Pořadí + matice</Link>
        </div>
        {state && (
          <span className={`mode-badge ${state.settings.scoringMode === "IPF" ? "mode-ipf" : "mode-weight"}`}>
            {state.settings.scoringMode === "IPF" ? "IPF GL body" : "Zvednutá váha"}
          </span>
        )}
      </header>

      <main className="layout-grid">
        <section className="panel full">
          <details className="rules-box">
            <summary>📋 Pravidla soutěže</summary>
            <div className="rules-content">
              <h3>Pořadí pokusů</h3>
              <p>Závodníci nastupují od nejnižší váhy na čince. Při shodné váze rozhoduje nižší ID (dřívější registrace).</p>
              <h3>1. pokus</h3>
              <ul>
                <li>Nahlásí se při registraci.</li>
                <li>Lze změnit <strong>jednou</strong> — ale pouze dokud není uzamčena uzávěrka 1. pokusů.</li>
              </ul>
              <h3>2. pokus</h3>
              <ul>
                <li>Musí být nahlášen před tím, než nastoupí další závodník.</li>
                <li>Po odliftování je <strong>fixní</strong> — nelze měnit.</li>
              </ul>
              <h3>3. pokus</h3>
              <ul>
                <li>Musí být nahlášen před tím, než nastoupí další závodník.</li>
                <li>Lze změnit <strong>jednou</strong> — pokud závodník <strong>není v Top 3 na řadě</strong>.</li>
              </ul>
              <h3>Hodnocení</h3>
              <ul>
                <li><strong>WEIGHT</strong> — pořadí podle zvednuté váhy (kg).</li>
                <li><strong>IPF GL body</strong> — přepočet přes IPF GoodLift koeficient (bench press).</li>
              </ul>
              <h3>Nakládání osy</h3>
              <p>Všechny váhy musí být násobkem <strong>2,5 kg</strong>.</p>
              <h3>Změna váhy administrátorem</h3>
              <p>Tlačítko ✏️ umožňuje opravit údaje závodníka. Nestandardní operace — používat jen při prokazatelné chybě.</p>
            </div>
          </details>
        </section>

        <section className="panel">
          <h2>Nastavení soutěže</h2>
          <div className="setting-row">
            <label>
              Režim hodnocení
              <select
                value={modeDraft}
                onChange={(e) => setModeDraft(e.target.value as "IPF" | "WEIGHT")}
                disabled={isBusy || hasResults}
              >
                <option value="WEIGHT">Zvednutá váha (amatéři)</option>
                <option value="IPF">IPF GL body</option>
              </select>
            </label>
            <button type="button" onClick={() => saveSettings({ scoringMode: modeDraft })} disabled={isBusy || hasResults}>
              Uložit režim
            </button>
            <button type="button" onClick={() => saveSettings({ firstAttemptLocked: true })} disabled={isBusy || state?.settings.firstAttemptLocked}
              title="Klikni cca 3 minuty před startem — po uzamčení nelze 1. pokusy měnit">
              Uzamknout 1. pokusy
            </button>
          </div>
          {hasResults && <p className="hint">Režim nelze změnit — již existují výsledky pokusů.</p>}
          <p className="hint">Uzávěrka prvních pokusů: {state?.settings.firstAttemptLocked ? "zamčeno" : "odemčeno"}</p>
          <p className="hint">Speaker věta: {speakerText}</p>
          <div className="setting-row" style={{ marginTop: "0.75rem" }}>
            <button type="button" className="danger" onClick={resetTournament} disabled={isBusy}>
              🗑 Nová soutěž (reset)
            </button>
          </div>
        </section>

        <section className="panel">
          <h2>Záloha databáze</h2>
          <div className="setting-row">
            <label>
              Název souboru
              <input value={backupName} onChange={(e) => setBackupName(e.target.value)} placeholder="amateri" />
            </label>
            <a className="button-link" href={`/api/backup?name=${encodeURIComponent(backupName || "backup")}`} download>
              ⬇ Stáhnout zálohu
            </a>
          </div>
          <div className="setting-row" style={{ marginTop: "0.75rem" }}>
            <label>
              Obnovit ze zálohy
              <input type="file" accept=".sqlite,.db" onChange={(e) => setRestoreFile(e.target.files?.[0] ?? null)} />
            </label>
            <button type="button" onClick={restoreDb} disabled={isBusy || !restoreFile}>
              ⬆ Načíst zálohu
            </button>
          </div>
          <p className="hint">Záloha obsahuje celou databázi včetně závodníků a výsledků.</p>
        </section>

        <section className="panel">
          <h2>Přidat závodníka</h2>
          <form className="form-grid" onSubmit={handleAddParticipant}>
            <label>
              Jméno
              <input value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} required />
            </label>
            <label>
              Hmotnost (kg)
              <input type="number" min="1" step="0.1" value={form.bodyweight} onChange={(e) => setForm((prev) => ({ ...prev, bodyweight: e.target.value }))} required />
            </label>
            <label>
              Pohlaví (pro IPF)
              <select value={form.gender} onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value as "M" | "F" }))}>
                <option value="M">Muž</option>
                <option value="F">Žena</option>
              </select>
            </label>
            <label>
              1. nahlášená váha (kg)
              <input type="number" min="2.5" step="2.5" value={form.openerWeight} onChange={(e) => setForm((prev) => ({ ...prev, openerWeight: e.target.value }))} required />
            </label>
            <button type="submit" disabled={isBusy}>Přidat</button>
          </form>
        </section>

        <section className="panel full">
          <div className="panel-heading">
            <h2>Aktuální pořadí pokusů</h2>
            <a className="button-link" href="/api/export/csv">Uložit jako CSV</a>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Jméno</th>
                  <th>BW</th>
                  <th>Pohlaví</th>
                  <th>Pokus</th>
                  <th>Na čince</th>
                  <th>Best</th>
                  <th>Skóre</th>
                  <th>Pokusy</th>
                  <th>Další / změna</th>
                  <th>Akce</th>
                </tr>
              </thead>
              <tbody>
                {sortedParticipants.map((p) => (
                  <tr key={p.id} className={p.pending && state?.pendingOrder[0]?.id === p.id ? "on-deck" : p.pending ? "pending" : "idle"}>
                    <td>{p.id}</td>
                    <td>{p.name}</td>
                    <td>{p.bodyweight.toFixed(1)}</td>
                    <td>{p.gender}</td>
                    <td>{p.attempt_number <= 3 ? `${p.attempt_number}.` : "Hotovo"}</td>
                    <td>{p.current_weight ? `${p.current_weight.toFixed(1)} kg` : "-"}</td>
                    <td>{p.bestLift.toFixed(1)} kg</td>
                    <td>{p.score.toFixed(2)}</td>
                    <td>
                      {[
                        { w: p.attempt1_weight, r: p.attempt1_result },
                        { w: p.attempt2_weight, r: p.attempt2_result },
                        { w: p.attempt3_weight, r: p.attempt3_result },
                      ].filter(a => a.w !== null).map((a, i, arr) => (
                        <span key={i}>
                          <span style={a.r === "GOOD" ? { fontWeight: 700 } : a.r === "NO_LIFT" ? { textDecoration: "line-through" } : {}}>
                            {a.w?.toFixed(1)}
                          </span>
                          {i < arr.length - 1 ? "; " : ""}
                        </span>
                      ))}
                    </td>
                    <td>
                      <div className="inline-input">
                        <input
                          type="number"
                          min="2.5"
                          step="2.5"
                          value={declaredWeights[p.id] ?? ""}
                          onChange={(e) => setDeclaredWeights((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          placeholder="kg"
                          disabled={p.attempt_number > 3}
                        />
                        <button type="button" onClick={() => declare(p.id)} disabled={isBusy || p.attempt_number > 3}>
                          {p.attempt_number === 1
                            ? "Uložit změnu"
                            : p.attempt_number === 2 && p.attempt2_weight === null
                              ? "Uložit další"
                              : p.attempt_number === 2 && p.attempt2_weight !== null
                                ? "Uložit změnu"
                                : p.attempt_number === 3 && p.attempt3_weight === null
                                  ? "Uložit další"
                                  : p.attempt_number === 3 && p.attempt3_weight !== null
                                    ? "Uložit změnu"
                                    : "Uložit váhu"}
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button type="button" onClick={() => sendAttemptResult(p.id, true)} disabled={isBusy || !p.pending}>DAL</button>
                        <button type="button" className="danger" onClick={() => sendAttemptResult(p.id, false)} disabled={isBusy || !p.pending}>NEDAL</button>
                        <button type="button" className="danger" onClick={() => deleteParticipant(p.id, p.name)} disabled={isBusy}>Smazat</button>
                        <button type="button" title="Upravit závodníka (nestandardní operace)" onClick={() => openEdit(p)} disabled={isBusy}>✏️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {message ? <p className="status-line">{message}</p> : null}
        </section>
      </main>

      {editId !== null && (
        <div className="modal-overlay" onClick={() => setEditId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Upravit závodníka</h2>
            <div className="modal-warning">
              ⚠️ <strong>Pozor:</strong> Ruční editace závodníka není standardní operace IPF.
              <label className="modal-ack">
                <input type="checkbox" checked={editWarningAck} onChange={(e) => setEditWarningAck(e.target.checked)} />
                Rozumím, chci přesto upravit závodníka.
              </label>
            </div>
            <div className="form-grid">
              <label>Jméno<input value={editForm.name} onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))} /></label>
              <label>Hmotnost (kg)<input type="number" min="1" step="0.1" value={editForm.bodyweight} onChange={(e) => setEditForm((prev) => ({ ...prev, bodyweight: e.target.value }))} /></label>
              <label>Pohlaví
                <select value={editForm.gender} onChange={(e) => setEditForm((prev) => ({ ...prev, gender: e.target.value as "M" | "F" }))}>
                  <option value="M">Muž</option>
                  <option value="F">Žena</option>
                </select>
              </label>
              <label>1. nahlášená váha (kg)<input type="number" min="2.5" step="2.5" value={editForm.openerWeight} onChange={(e) => setEditForm((prev) => ({ ...prev, openerWeight: e.target.value }))} /></label>
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setEditId(null)}>Zrušit</button>
              <button type="button" onClick={saveEdit} disabled={isBusy || !editWarningAck}>Uložit změny</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
