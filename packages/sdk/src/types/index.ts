// ============================================================
// RiskFlow SDK — Core Types
// Think of these like your .h header files in C — they define
// the data shapes everything else depends on.
// ============================================================

// The 5 DD.xyz API endpoints we wrap
export type ApiEndpoint =
  | "threat"      // Is this wallet/address malicious or sanctioned?
  | "exposure"    // What risky activity has this wallet been near?
  | "approval"    // Has this wallet given dangerous token approvals?
  | "contract"    // Is this smart contract safe to interact with?
  | "url";        // Is this URL a phishing/malware site?

// ── Raw API response shapes ──────────────────────────────────

export interface ThreatRiskResponse {
  address: string;
  riskScore: number;         // 0–100, higher = more dangerous
  isSanctioned: boolean;     // OFAC or similar blacklist
  isMalicious: boolean;      // historically flagged
  flags: string[];           // e.g. ["SCAM", "OFAC", "BOT"]
}

export interface ExposureRiskResponse {
  address: string;
  exposureScore: number;     // 0–100
  riskLevel: "low" | "medium" | "high" | "critical";
  exposedToSanctioned: boolean;
  exposedToScam: boolean;
}

export interface ApprovalRiskResponse {
  address: string;
  riskyApprovals: number;    // count of dangerous approvals
  unlimitedApprovals: number;
  approvalRiskScore: number; // 0–100
}

export interface ContractRiskResponse {
  address: string;
  contractRiskScore: number; // 0–100
  isVerified: boolean;
  hasKnownVulnerabilities: boolean;
  deployerRisk: number;      // risk score of who deployed it
  flags: string[];
}

export interface UrlRiskResponse {
  url: string;
  isMalicious: boolean;
  isPhishing: boolean;
  urlRiskScore: number;      // 0–100
  category: string;          // e.g. "phishing", "malware", "safe"
}

// ── The 3 checkpoints in our transaction state machine ────────
// (like interrupt vectors in embedded — each fires at a
//  specific moment in the user's journey)

export type Checkpoint =
  | "wallet_connect"   // fires when user connects wallet
  | "pre_sign"         // fires when user initiates a transaction
  | "url_scan";        // fires when a URL is submitted

// ── Composite risk result — output of the scoring engine ─────

export type RiskLevel = "safe" | "caution" | "high" | "critical";

export interface SignalBreakdown {
  endpoint: ApiEndpoint;
  score: number;       // 0–100, this signal's contribution
  weight: number;      // how much this signal matters (0–1)
  flags: string[];     // human-readable reasons
}

export interface RiskResult {
  compositeScore: number;       // 0–100, the final fused score
  level: RiskLevel;             // safe / caution / high / critical
  checkpoint: Checkpoint;
  signals: SignalBreakdown[];   // breakdown per API (for explainability)
  recommendation: string;       // plain-English action for the user
  timestamp: number;            // Unix ms — when this was evaluated
}

// ── SDK config — passed once at initialisation ───────────────

export interface RiskFlowConfig {
  apiKey: string;
  chain?: "solana" | "ethereum" | "base" | "arbitrum"; // default: solana
  // Scoring thresholds — tune per dApp context
  thresholds?: {
    caution?: number;   // default: 31
    high?: number;      // default: 66
    critical?: number;  // default: 86
  };
  // Signal weights — must sum to 1.0
  weights?: {
    threat?: number;    // default: 0.35
    exposure?: number;  // default: 0.20
    approval?: number;  // default: 0.15
    contract?: number;  // default: 0.20
    url?: number;       // default: 0.10
  };
}

// ── Transaction context — what we know about the tx ──────────
// Mirrors how you'd describe a packet in a network protocol

export interface TransactionContext {
  walletAddress: string;
  targetAddress?: string;   // contract or recipient
  tokenAddress?: string;    // token being swapped/sent
  url?: string;             // any URL in the interaction
  chain?: string;
}
