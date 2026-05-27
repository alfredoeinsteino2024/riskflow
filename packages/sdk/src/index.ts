// ============================================================
// RiskFlow SDK — Main Entry Point
// This is your public API. Users of the SDK only need this file.
// The client and engine are implementation details — hidden
// behind this clean interface. Same as how you expose a HAL
// without leaking hardware register addresses.
// ============================================================

import { DDxyzClient } from "./api/client";
import { RiskScoringEngine } from "./engine/scoring";
import {
  RiskFlowConfig,
  RiskResult,
  TransactionContext,
} from "./types";

export class RiskFlow {
  private client: DDxyzClient;
  private engine: RiskScoringEngine;

  constructor(config: RiskFlowConfig) {
    this.client = new DDxyzClient(config);
    this.engine = new RiskScoringEngine(config);
  }

  // ── Checkpoint 1: Wallet connect ─────────────────────────
  // Call this as soon as the user connects their wallet.
  // Runs: threat + exposure + approval (wallet-level signals)
  //
  // Usage:
  //   const result = await riskflow.checkWallet("So11...abc")
  async checkWallet(walletAddress: string): Promise<RiskResult> {
    const signals = await this.client.fetchAll({ walletAddress });

    return this.engine.evaluate(signals, "wallet_connect");
  }

  // ── Checkpoint 2: Pre-sign transaction ───────────────────
  // Call this when the user clicks "Swap" or "Send" — before
  // showing the wallet signing prompt.
  // Runs: all 5 signals relevant to the transaction context.
  //
  // Usage:
  //   const result = await riskflow.checkTransaction({
  //     walletAddress: "So11...abc",
  //     targetAddress: "TokenkegQ...", // the contract/token
  //   })
  async checkTransaction(ctx: TransactionContext): Promise<RiskResult> {
    const signals = await this.client.fetchAll({
      walletAddress: ctx.walletAddress,
      targetAddress: ctx.targetAddress ?? ctx.tokenAddress,
      url: ctx.url,
    });

    return this.engine.evaluate(signals, "pre_sign");
  }

  // ── Checkpoint 3: URL scan ────────────────────────────────
  // Call this when a user submits a URL (quest, social, etc.)
  // Runs: url risk only — fast single-signal check.
  //
  // Usage:
  //   const result = await riskflow.checkUrl(
  //     "So11...abc",
  //     "https://somelink.xyz"
  //   )
  async checkUrl(walletAddress: string, url: string): Promise<RiskResult> {
    const signals = await this.client.fetchAll({ walletAddress, url });

    return this.engine.evaluate(signals, "url_scan");
  }
}

// Re-export types so SDK consumers can use them without
// digging into internal paths
export * from "./types";
