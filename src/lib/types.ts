export type Gender = "M" | "F";

export type ScoringMode = "IPF" | "WEIGHT";

export type AttemptResult = "GOOD" | "NO_LIFT";

export type ParticipantRow = {
  id: number;
  name: string;
  bodyweight: number;
  gender: Gender;
  opener_weight: number;
  attempt_number: number;
  current_weight: number | null;
  attempt1_weight: number | null;
  attempt1_result: AttemptResult | null;
  attempt2_weight: number | null;
  attempt2_result: AttemptResult | null;
  attempt3_weight: number | null;
  attempt3_result: AttemptResult | null;
  declared2_at: string | null;
  declared3_at: string | null;
  last_attempt_at: string | null;
  changes_first_attempt: number;
  changes_third_attempt: number;
  created_at: string;
};

export type TournamentSettings = {
  scoringMode: ScoringMode;
  firstAttemptLocked: boolean;
};

export type ParticipantComputed = ParticipantRow & {
  bestLift: number;
  score: number;
  pending: boolean;
  done: boolean;
};

export type RankingEntry = {
  rank: number;
  participantId: number;
  name: string;
  bodyweight: number;
  gender: Gender;
  bestLift: number;
  projectedBest: number;
  score: number;
  attemptsLeft: number;
  requiredToBeatAbove: number | null;
  requiredAttemptToBeatAbove: number | null;
};

export type TournamentState = {
  settings: TournamentSettings;
  participants: ParticipantComputed[];
  pendingOrder: ParticipantComputed[];
  ranking: RankingEntry[];
};
