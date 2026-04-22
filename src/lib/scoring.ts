import { Gender, ScoringMode } from "@/lib/types";

export const BARBELL_STEP_KG = 2.5;

type Coeff = {
  a: number;
  b: number;
  c: number;
};

const CLASSIC_BENCH_GL: Record<Gender, Coeff> = {
  M: { a: 320.98041, b: 281.40258, c: 0.01008 },
  F: { a: 142.40398, b: 442.52671, c: 0.04724 },
};

export function roundToHalf(value: number): number {
  return Math.ceil(value / BARBELL_STEP_KG) * BARBELL_STEP_KG;
}

export function isLoadableWeight(value: number): boolean {
  const ratio = value / BARBELL_STEP_KG;
  return Math.abs(ratio - Math.round(ratio)) < 1e-9;
}

export function ipfCoeff(bodyweight: number, gender: Gender): number {
  const safeBw = Math.max(bodyweight, 30);
  const coeff = CLASSIC_BENCH_GL[gender];
  return 100 / (coeff.a - coeff.b * Math.exp(-coeff.c * safeBw));
}

export function ipfPoints(lift: number, bodyweight: number, gender: Gender): number {
  if (lift <= 0) {
    return 0;
  }
  return ipfCoeff(bodyweight, gender) * lift;
}

export function scoreByMode(
  mode: ScoringMode,
  lift: number,
  bodyweight: number,
  gender: Gender,
): number {
  if (mode === "WEIGHT") {
    return lift;
  }
  return ipfPoints(lift, bodyweight, gender);
}

export function requiredLiftForScore(
  mode: ScoringMode,
  targetScore: number,
  bodyweight: number,
  gender: Gender,
): number {
  if (mode === "WEIGHT") {
    return targetScore;
  }
  return targetScore / ipfCoeff(bodyweight, gender);
}
