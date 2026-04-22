import { db } from "@/lib/db";
import {
  AttemptResult,
  ParticipantComputed,
  ParticipantRow,
  RankingEntry,
  ScoringMode,
  TournamentSettings,
  TournamentState,
} from "@/lib/types";
import {
  isLoadableWeight,
  requiredLiftForScore,
  roundToHalf,
  scoreByMode,
} from "@/lib/scoring";

function getSettings(): TournamentSettings {
  const rows = db
    .prepare("SELECT key, value FROM settings WHERE key IN ('scoringMode', 'firstAttemptLocked')")
    .all() as Array<{ key: string; value: string }>;

  const map = new Map(rows.map((row) => [row.key, row.value]));

  return {
    scoringMode: (map.get("scoringMode") as ScoringMode | undefined) ?? "WEIGHT",
    firstAttemptLocked: map.get("firstAttemptLocked") === "1",
  };
}

function setSetting(key: string, value: string): void {
  db.prepare("UPDATE settings SET value = ? WHERE key = ?").run(value, key);
}

function getAllParticipants(): ParticipantRow[] {
  return db
    .prepare("SELECT * FROM participants ORDER BY id ASC")
    .all() as ParticipantRow[];
}

function attemptResultForCurrentAttempt(row: ParticipantRow): AttemptResult | null {
  if (row.attempt_number === 1) return row.attempt1_result;
  if (row.attempt_number === 2) return row.attempt2_result;
  if (row.attempt_number === 3) return row.attempt3_result;
  return "GOOD";
}

function isPending(row: ParticipantRow): boolean {
  if (row.attempt_number < 1 || row.attempt_number > 3) {
    return false;
  }
  return row.current_weight !== null && attemptResultForCurrentAttempt(row) === null;
}

function bestLift(row: ParticipantRow): number {
  const lifts: number[] = [];
  if (row.attempt1_result === "GOOD" && row.attempt1_weight) lifts.push(row.attempt1_weight);
  if (row.attempt2_result === "GOOD" && row.attempt2_weight) lifts.push(row.attempt2_weight);
  if (row.attempt3_result === "GOOD" && row.attempt3_weight) lifts.push(row.attempt3_weight);
  return lifts.length ? Math.max(...lifts) : 0;
}

function attemptsLeft(row: ParticipantRow): number {
  return Math.max(0, 4 - row.attempt_number);
}

function buildComputed(
  rows: ParticipantRow[],
  mode: ScoringMode,
): ParticipantComputed[] {
  return rows.map((row) => {
    const lift = bestLift(row);
    const score = scoreByMode(mode, lift, row.bodyweight, row.gender);

    return {
      ...row,
      bestLift: lift,
      score,
      pending: isPending(row),
      done: row.attempt_number > 3,
    };
  });
}

function buildPendingOrder(rows: ParticipantComputed[]): ParticipantComputed[] {
  return [...rows]
    .filter((row) => row.pending)
    .sort((a, b) => {
      if (a.attempt_number !== b.attempt_number) return a.attempt_number - b.attempt_number;
      const byWeight = (a.current_weight ?? 9999) - (b.current_weight ?? 9999);
      if (byWeight !== 0) return byWeight;
      return a.id - b.id;
    });
}

function buildRanking(rows: ParticipantComputed[], mode: ScoringMode): RankingEntry[] {
  const ranked = [...rows].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.bestLift !== a.bestLift) return b.bestLift - a.bestLift;
    if (a.bodyweight !== b.bodyweight) return a.bodyweight - b.bodyweight;
    return a.id - b.id;
  });

  return ranked.map((row, index) => {
    const projectedBest = Math.max(row.bestLift, row.current_weight ?? 0);

    if (index === 0) {
      return {
        rank: index + 1,
        participantId: row.id,
        name: row.name,
        bodyweight: row.bodyweight,
        gender: row.gender,
        bestLift: row.bestLift,
        projectedBest,
        score: row.score,
        attemptsLeft: attemptsLeft(row),
        requiredToBeatAbove: null,
        requiredAttemptToBeatAbove: null,
      };
    }

    const above = ranked[index - 1];
    const targetScore = mode === "WEIGHT" ? above.score + 0.5 : above.score + 0.01;
    const neededBest = requiredLiftForScore(mode, targetScore, row.bodyweight, row.gender);
    const requiredBest = roundToHalf(Math.max(row.bestLift + 0.5, neededBest));
    const requiredDelta = roundToHalf(Math.max(0, requiredBest - row.bestLift));

    return {
      rank: index + 1,
      participantId: row.id,
      name: row.name,
      bodyweight: row.bodyweight,
      gender: row.gender,
      bestLift: row.bestLift,
      projectedBest,
      score: row.score,
      attemptsLeft: attemptsLeft(row),
      requiredToBeatAbove: requiredDelta,
      requiredAttemptToBeatAbove: requiredBest,
    };
  });
}

export function getTournamentState(): TournamentState {
  const settings = getSettings();
  const participants = buildComputed(getAllParticipants(), settings.scoringMode);
  const pendingOrder = buildPendingOrder(participants);
  const ranking = buildRanking(participants, settings.scoringMode);

  return { settings, participants, pendingOrder, ranking };
}

export function createParticipant(input: {
  name: string;
  bodyweight: number;
  gender: "M" | "F";
  openerWeight: number;
}): void {
  if (!isLoadableWeight(input.openerWeight)) {
    throw new Error("Na činku lze naložit jen váhy po 2.5 kg.");
  }

  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO participants (
      name,
      bodyweight,
      gender,
      opener_weight,
      attempt_number,
      current_weight,
      attempt1_weight,
      created_at
    ) VALUES (?, ?, ?, ?, 1, ?, ?, ?)
  `,
  ).run(
    input.name.trim(),
    input.bodyweight,
    input.gender,
    input.openerWeight,
    input.openerWeight,
    input.openerWeight,
    now,
  );
}

export function updateSettings(input: {
  scoringMode?: ScoringMode;
  firstAttemptLocked?: boolean;
}): void {
  if (input.scoringMode) {
    const started = db
      .prepare(
        `SELECT EXISTS(
          SELECT 1 FROM participants
          WHERE attempt1_result IS NOT NULL
        ) AS started`,
      )
      .get() as { started: number };

    if (started.started) {
      throw new Error("Režim nelze změnit — již existují výsledky pokusů.");
    }
    setSetting("scoringMode", input.scoringMode);
  }
  if (typeof input.firstAttemptLocked === "boolean") {
    setSetting("firstAttemptLocked", input.firstAttemptLocked ? "1" : "0");
  }
}

function getParticipantById(id: number): ParticipantRow {
  const row = db.prepare("SELECT * FROM participants WHERE id = ?").get(id) as
    | ParticipantRow
    | undefined;
  if (!row) {
    throw new Error("Závodník nebyl nalezen.");
  }
  return row;
}

function withinSeconds(isoDate: string | null, seconds: number): boolean {
  if (!isoDate) return false;
  const diffMs = Date.now() - new Date(isoDate).getTime();
  return diffMs <= seconds * 1000;
}

function thirdAttemptTop3Lock(id: number): boolean {
  const state = getTournamentState();
  const queue = state.pendingOrder.filter((p) => p.attempt_number === 3);
  const idx = queue.findIndex((p) => p.id === id);
  return idx >= 0 && idx <= 2;
}

export function declareWeight(id: number, weight: number): void {
  if (!isLoadableWeight(weight)) {
    throw new Error("Na činku lze naložit jen váhy po 2.5 kg.");
  }

  const row = getParticipantById(id);
  const settings = getSettings();

  if (row.attempt_number < 1 || row.attempt_number > 3) {
    throw new Error("Závodník už nemá další pokus.");
  }

  if (row.attempt_number === 1) {
    if (settings.firstAttemptLocked) {
      throw new Error("Uzávěrka 1. pokusů je zamčená.");
    }

    const changed = row.current_weight === null || row.current_weight !== weight;
    if (changed && row.changes_first_attempt >= 1) {
      throw new Error("1. pokus lze změnit jen jednou.");
    }

    db.prepare(
      `
      UPDATE participants
      SET current_weight = ?,
          attempt1_weight = ?,
          changes_first_attempt = changes_first_attempt + ?
      WHERE id = ?
    `,
    ).run(weight, weight, changed ? 1 : 0, id);
    return;
  }

  if (row.attempt_number === 2) {
    if (row.attempt2_result !== null) {
      throw new Error("2. pokus už byl odliftován, váhu nelze měnit.");
    }

    db.prepare(
      `
      UPDATE participants
      SET current_weight = ?,
          attempt2_weight = ?,
          declared2_at = ?
      WHERE id = ?
    `,
    ).run(weight, weight, new Date().toISOString(), id);
    return;
  }

  if (row.attempt_number === 3) {
    if (row.attempt3_weight === null) {
      db.prepare(
        `
        UPDATE participants
        SET current_weight = ?,
            attempt3_weight = ?,
            declared3_at = ?
        WHERE id = ?
      `,
      ).run(weight, weight, new Date().toISOString(), id);
      return;
    }

    const changed = row.current_weight === null || row.current_weight !== weight;
    if (!changed) return;

    if (row.changes_third_attempt >= 1) {
      throw new Error("3. pokus lze změnit jen jednou.");
    }
    if (thirdAttemptTop3Lock(id)) {
      throw new Error(
        "Top 3 lock: jakmile je závodník mezi dalšími 3 na řadě, změna už není povolena.",
      );
    }

    db.prepare(
      `
      UPDATE participants
      SET current_weight = ?,
          attempt3_weight = ?,
          changes_third_attempt = changes_third_attempt + 1
      WHERE id = ?
    `,
    ).run(weight, weight, id);
  }
}

export function markAttemptResult(id: number, success: boolean): void {
  const row = getParticipantById(id);
  const result: AttemptResult = success ? "GOOD" : "NO_LIFT";
  const now = new Date().toISOString();

  if (!isPending(row)) {
    throw new Error("U tohoto pokusu už není co označit.");
  }

  if (row.attempt_number === 1) {
    db.prepare(
      `
      UPDATE participants
      SET attempt1_result = ?,
          last_attempt_at = ?,
          attempt_number = 2,
          current_weight = NULL
      WHERE id = ?
    `,
    ).run(result, now, id);
    return;
  }

  if (row.attempt_number === 2) {
    db.prepare(
      `
      UPDATE participants
      SET attempt2_result = ?,
          last_attempt_at = ?,
          attempt_number = 3,
          current_weight = NULL
      WHERE id = ?
    `,
    ).run(result, now, id);
    return;
  }

  db.prepare(
    `
    UPDATE participants
    SET attempt3_result = ?,
        last_attempt_at = ?,
        attempt_number = 4,
        current_weight = NULL
    WHERE id = ?
  `,
  ).run(result, now, id);
}

export function adminCorrectDeclaredWeight(id: number, weight: number): void {
  if (!isLoadableWeight(weight)) {
    throw new Error("Na činku lze naložit jen váhy po 2.5 kg.");
  }

  const row = getParticipantById(id);

  if (row.attempt_number < 1 || row.attempt_number > 3) {
    throw new Error("Závodník už nemá aktivní pokus pro opravu váhy.");
  }

  if (attemptResultForCurrentAttempt(row) !== null) {
    throw new Error("Aktuální pokus už je uzavřený, váhu nelze opravit.");
  }

  if (row.attempt_number === 1) {
    db.prepare(
      `
      UPDATE participants
      SET current_weight = ?,
          attempt1_weight = ?
      WHERE id = ?
    `,
    ).run(weight, weight, id);
    return;
  }

  if (row.attempt_number === 2) {
    db.prepare(
      `
      UPDATE participants
      SET current_weight = ?,
          attempt2_weight = ?
      WHERE id = ?
    `,
    ).run(weight, weight, id);
    return;
  }

  db.prepare(
    `
    UPDATE participants
    SET current_weight = ?,
        attempt3_weight = ?
    WHERE id = ?
  `,
  ).run(weight, weight, id);
}
