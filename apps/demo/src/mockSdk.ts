// RiskFlow Mock SDK — updated to match new UI data contract

export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface RiskResult {
  score: number;          // 0-100 composite score
  level: RiskLevel;       // low / medium / high / critical
  checkpoint: string;
  message: string;        // plain-English summary
  findings: string[];     // bullet-point breakdown
  timestamp: number;
}

function simulateResult(address: string, checkpoint: string): RiskResult {
  const scenarios: Record<string, RiskResult> = {
    SAFE: {
      score: 12, level: "low", checkpoint,
      message: "No significant risk signals detected. This address has a clean on-chain history with no flags across all DD.xyz data providers.",
      findings: [
        "Threat risk: 5/100 — no sanctions or malicious flags",
        "Exposure risk: 10/100 — no proximity to risky entities",
        "Approval risk: 20/100 — no unlimited approvals detected",
        "Contract risk: 15/100 — contract verified and clean",
      ],
      timestamp: Date.now(),
    },
    CAUTION: {
      score: 48, level: "medium", checkpoint,
      message: "Some risk signals detected. Review the findings before proceeding — this transaction carries moderate risk.",
      findings: [
        "Threat risk: 30/100 — low-activity wallet, behaviorally unusual",
        "Exposure risk: 55/100 — wallet has been near scam activity",
        "Approval risk: 70/100 — 2 unlimited token approvals active",
        "Contract risk: 40/100 — contract is unverified on-chain",
      ],
      timestamp: Date.now(),
    },
    HIGH: {
      score: 74, level: "high", checkpoint,
      message: "High risk detected. Multiple DD.xyz signals are elevated. Proceeding is strongly discouraged without further due diligence.",
      findings: [
        "Threat risk: 80/100 — flagged as malicious, BOT activity detected",
        "Exposure risk: 75/100 — direct exposure to sanctioned entities",
        "Approval risk: 85/100 — 5 unlimited approvals, 3 risky approvals",
        "Contract risk: 60/100 — known vulnerabilities in contract code",
      ],
      timestamp: Date.now(),
    },
    CRITICAL: {
      score: 100, level: "critical", checkpoint,
      message: "CRITICAL: This address appears on OFAC sanctions list. Transaction has been hard-blocked to protect your wallet.",
      findings: [
        "Threat risk: 100/100 — OFAC sanctioned, SCAM flagged",
        "Exposure risk: 100/100 — direct link to sanctioned + scam entities",
        "Approval risk: 90/100 — 8 unlimited approvals detected",
        "Contract risk: 95/100 — rug pull pattern detected by DD.xyz engine",
      ],
      timestamp: Date.now(),
    },
  };

  if (address.startsWith("CRITICAL") || address.includes("scam")) return scenarios.CRITICAL;
  if (address.startsWith("HIGH")     || address.includes("risk"))  return scenarios.HIGH;
  if (address.startsWith("CAUTION")  || address.includes("warn"))  return scenarios.CAUTION;
  return scenarios.SAFE;
}

export class MockRiskFlow {
  async checkWallet(walletAddress: string): Promise<RiskResult> {
    await delay(600);
    return simulateResult(walletAddress, "wallet_connect");
  }
  async checkTransaction(ctx: { walletAddress: string; targetAddress?: string }): Promise<RiskResult> {
    await delay(800);
    return simulateResult(ctx.targetAddress ?? ctx.walletAddress, "pre_sign");
  }
  async checkUrl(walletAddress: string, url: string): Promise<RiskResult> {
    await delay(400);
    return simulateResult(url.includes("phish") ? "CRITICAL" : "SAFE", "url_scan");
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
