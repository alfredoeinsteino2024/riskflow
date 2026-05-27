// ============================================================
// RiskFlow SDK — Risk Scoring Engine
// This is the brain. It takes raw API signals and fuses them
// into a single composite score + decision.
//
// Think of it like a sensor fusion algorithm in an IMU:
//   raw accel + raw gyro → Kalman filter → stable orientation
// Here:
//   5 API scores × weights → composite → RiskLevel decision
// ============================================================

import {
  RiskResult,
  RiskLevel,
  RiskFlowConfig,
  SignalBreakdown,
  Checkpoint,
} from "../types";
import { AllSignals } from "../api/client";

// Default weights — must sum to 1.0
// Threat is highest because a sanctioned wallet is a hard stop.
const DEFAULT_WEIGHTS = {
  threat: 0.35,
  exposure: 0.20,
  approval: 0.15,
  contract: 0.20,
  url: 0.10,
};

// Default thresholds — map composite score to risk level
const DEFAULT_THRESHOLDS = {
  caution: 31,
  high: 66,
  critical: 86,
};

// Plain-English recommendations per level
const RECOMMENDATIONS: Record<RiskLevel, string> = {
  safe: "This transaction looks clean. No significant risk signals detected.",
  caution:
    "Some risk signals detected. Review the breakdown below before proceeding.",
  high:
    "High risk detected. We strongly recommend not proceeding without understanding the risks.",
  critical:
    "Critical risk detected. This transaction has been blocked to protect your wallet.",
};

export class RiskScoringEngine {
  private weights: Required<NonNullable<RiskFlowConfig["weights"]>>;
  private thresholds: Required<NonNullable<RiskFlowConfig["thresholds"]>>;

  constructor(config: RiskFlowConfig) {
    // Merge user config with defaults
    this.weights = { ...DEFAULT_WEIGHTS, ...config.weights };
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...config.thresholds };
  }

  // ── scoreToLevel — the threshold comparator ───────────────
  // Like a switch/case state machine over a numeric value.
  private scoreToLevel(score: number): RiskLevel {
    if (score >= this.thresholds.critical) return "critical";
    if (score >= this.thresholds.high) return "high";
    if (score >= this.thresholds.caution) return "caution";
    return "safe";
  }

  // ── buildBreakdown — extract per-signal scores ────────────
  // Turns raw API responses into comparable SignalBreakdown
  // objects. Each signal has: its raw score, its weight, and
  // any human-readable flags.
  private buildBreakdown(signals: AllSignals): SignalBreakdown[] {
    const breakdown: SignalBreakdown[] = [];

    if (signals.threat) {
      breakdown.push({
        endpoint: "threat",
        score: signals.threat.riskScore,
        weight: this.weights.threat,
        flags: [
          ...(signals.threat.isSanctioned ? ["Sanctioned address"] : []),
          ...(signals.threat.isMalicious ? ["Flagged as malicious"] : []),
          ...signals.threat.flags,
        ],
      });
    }

    if (signals.exposure) {
      breakdown.push({
        endpoint: "exposure",
        score: signals.exposure.exposureScore,
        weight: this.weights.exposure,
        flags: [
          ...(signals.exposure.exposedToSanctioned
            ? ["Exposed to sanctioned entities"]
            : []),
          ...(signals.exposure.exposedToScam ? ["Exposed to scam activity"] : []),
        ],
      });
    }

    if (signals.approval) {
      breakdown.push({
        endpoint: "approval",
        score: signals.approval.approvalRiskScore,
        weight: this.weights.approval,
        flags: [
          ...(signals.approval.unlimitedApprovals > 0
            ? [`${signals.approval.unlimitedApprovals} unlimited approvals`]
            : []),
          ...(signals.approval.riskyApprovals > 0
            ? [`${signals.approval.riskyApprovals} risky approvals`]
            : []),
        ],
      });
    }

    if (signals.contract) {
      breakdown.push({
        endpoint: "contract",
        score: signals.contract.contractRiskScore,
        weight: this.weights.contract,
        flags: [
          ...(signals.contract.hasKnownVulnerabilities
            ? ["Known vulnerabilities"]
            : []),
          ...(!signals.contract.isVerified ? ["Unverified contract"] : []),
          ...signals.contract.flags,
        ],
      });
    }

    if (signals.url) {
      breakdown.push({
        endpoint: "url",
        score: signals.url.urlRiskScore,
        weight: this.weights.url,
        flags: [
          ...(signals.url.isPhishing ? ["Phishing site detected"] : []),
          ...(signals.url.isMalicious ? ["Malicious URL"] : []),
        ],
      });
    }

    return breakdown;
  }

  // ── evaluate — the main fusion function ───────────────────
  // Takes raw signals + checkpoint context, returns a full
  // RiskResult with composite score + level + breakdown.
  //
  // The math: weighted average of available signals.
  //   composite = Σ(score_i × weight_i) / Σ(weight_i)
  //
  // Dividing by sum of available weights (not total weights)
  // means missing signals don't artificially lower the score.
  // If contract API fails, the other 4 signals still give a
  // meaningful result.
  evaluate(signals: AllSignals, checkpoint: Checkpoint): RiskResult {
    const breakdown = this.buildBreakdown(signals);

    // Hard override: if wallet is sanctioned, immediately critical
    // This is a non-negotiable — like a hardware failsafe.
    if (signals.threat?.isSanctioned) {
      return {
        compositeScore: 100,
        level: "critical",
        checkpoint,
        signals: breakdown,
        recommendation: "This address is on a sanctions list. Transaction blocked.",
        timestamp: Date.now(),
      };
    }

    // Weighted average over available signals
    const totalWeight = breakdown.reduce((sum, s) => sum + s.weight, 0);
    const weightedSum = breakdown.reduce(
      (sum, s) => sum + s.score * s.weight,
      0
    );

    const compositeScore =
      totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;

    const level = this.scoreToLevel(compositeScore);

    return {
      compositeScore,
      level,
      checkpoint,
      signals: breakdown,
      recommendation: RECOMMENDATIONS[level],
      timestamp: Date.now(),
    };
  }
}
