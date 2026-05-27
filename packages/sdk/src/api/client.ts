// ============================================================
// RiskFlow SDK — DD.xyz API Client
// This is the I/O layer — like your HAL (Hardware Abstraction
// Layer) in embedded. It knows how to talk to DD.xyz so the
// rest of the SDK doesn't need to care about HTTP.
// ============================================================

import {
  ThreatRiskResponse,
  ExposureRiskResponse,
  ApprovalRiskResponse,
  ContractRiskResponse,
  UrlRiskResponse,
  RiskFlowConfig,
} from "../types";

const BASE_URL = "https://api.dd.xyz/v1";

// All 5 API results bundled together — returned from fetchAll()
export interface AllSignals {
  threat: ThreatRiskResponse | null;
  exposure: ExposureRiskResponse | null;
  approval: ApprovalRiskResponse | null;
  contract: ContractRiskResponse | null;
  url: UrlRiskResponse | null;
}

export class DDxyzClient {
  private apiKey: string;
  private chain: string;

  constructor(config: RiskFlowConfig) {
    this.apiKey = config.apiKey;
    this.chain = config.chain ?? "solana";
  }

  // ── Private helper — one authenticated GET/POST ───────────
  private async request<T>(
    path: string,
    params: Record<string, string>
  ): Promise<T> {
    const url = new URL(`${BASE_URL}${path}`);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

    const res = await fetch(url.toString(), {
      headers: {
        "X-API-Key": this.apiKey,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`DD.xyz API error ${res.status}: ${path}`);
    }

    return res.json() as Promise<T>;
  }

  // ── The 5 individual API calls ────────────────────────────

  async getThreatRisk(address: string): Promise<ThreatRiskResponse> {
    return this.request<ThreatRiskResponse>("/threat", {
      address,
      chain: this.chain,
    });
  }

  async getExposureRisk(address: string): Promise<ExposureRiskResponse> {
    return this.request<ExposureRiskResponse>("/exposure", {
      address,
      chain: this.chain,
    });
  }

  async getApprovalRisk(address: string): Promise<ApprovalRiskResponse> {
    return this.request<ApprovalRiskResponse>("/approvals", {
      address,
      chain: this.chain,
    });
  }

  async getContractRisk(address: string): Promise<ContractRiskResponse> {
    return this.request<ContractRiskResponse>("/contract", {
      address,
      chain: this.chain,
    });
  }

  async getUrlRisk(url: string): Promise<UrlRiskResponse> {
    return this.request<UrlRiskResponse>("/url", { url });
  }

  // ── fetchAll — fires all relevant APIs in PARALLEL ────────
  // This is the key performance trick. Instead of sequential:
  //   threat (300ms) → exposure (300ms) → contract (300ms) = 900ms
  // We do:
  //   threat  ─┐
  //   exposure ─┤→ all resolve together ≈ 300ms
  //   contract ─┘
  //
  // Same pattern as DMA bursts in embedded — don't poll, fire
  // everything and wait for all to complete.

  async fetchAll(params: {
    walletAddress: string;
    targetAddress?: string;
    url?: string;
  }): Promise<AllSignals> {
    const { walletAddress, targetAddress, url } = params;

    // Promise.allSettled = fire all, collect results even if
    // some fail. We don't want one failing API to kill the whole
    // risk evaluation. Null = that signal unavailable.
    const [threat, exposure, approval, contract, urlRisk] =
      await Promise.allSettled([
        this.getThreatRisk(walletAddress),
        this.getExposureRisk(walletAddress),
        this.getApprovalRisk(walletAddress),
        targetAddress
          ? this.getContractRisk(targetAddress)
          : Promise.reject("no target"),
        url
          ? this.getUrlRisk(url)
          : Promise.reject("no url"),
      ]);

    // Helper to unwrap settled promises cleanly
    const unwrap = <T>(r: PromiseSettledResult<T>): T | null =>
      r.status === "fulfilled" ? r.value : null;

    return {
      threat: unwrap(threat),
      exposure: unwrap(exposure),
      approval: unwrap(approval),
      contract: unwrap(contract),
      url: unwrap(urlRisk),
    };
  }
}
