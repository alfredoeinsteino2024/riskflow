# RiskFlow

**Transaction risk SDK for Solana dApps, powered by DD.xyz**

RiskFlow fuses 5 DD.xyz API signals into a real-time composite risk score that gates, warns, or blocks transactions before the user signs. It's a reusable SDK — any Solana dApp can integrate in minutes.

---

## Architecture

```
User action → RiskFlow checkpoint → DD.xyz APIs (parallel) → Score engine → UI state
```

**3 checkpoints:**
1. `checkWallet()` — fires on wallet connect (threat + exposure + approval)
2. `checkTransaction()` — fires on pre-sign (all 5 signals in parallel)
3. `checkUrl()` — fires on URL submission (URL risk signal)

**4 UI states:**
| Score | Level    | Action             |
|-------|----------|--------------------|
| 0–30  | Safe     | Proceed            |
| 31–65 | Caution  | Show breakdown     |
| 66–85 | High     | Soft block         |
| 86+   | Critical | Hard block         |

---

## Quick start

```ts
import { RiskFlow } from "riskflow-sdk";

const riskflow = new RiskFlow({
  apiKey: "your-ddxyz-api-key",
  chain: "solana",
});

// Checkpoint 1 — on wallet connect
const walletRisk = await riskflow.checkWallet(walletAddress);

// Checkpoint 2 — before showing sign prompt
const txRisk = await riskflow.checkTransaction({
  walletAddress,
  targetAddress: tokenContractAddress,
});

if (txRisk.level === "critical") {
  // block the transaction
} else {
  // show RiskGate UI component, let user decide
}
```

---

## Project structure

```
riskflow/
├── packages/
│   ├── sdk/                  # Core TypeScript SDK
│   │   └── src/
│   │       ├── api/client.ts     # DD.xyz API wrappers (all 5 endpoints)
│   │       ├── engine/scoring.ts # Weighted signal fusion engine
│   │       ├── types/index.ts    # Shared types
│   │       └── index.ts          # Public API
│   └── ui/                   # React component library (coming soon)
└── apps/
    └── demo/                 # Solana swap demo dApp
        └── src/
            ├── App.tsx           # Swap UI with 3-checkpoint integration
            ├── mockSdk.ts        # Mock DD.xyz responses for development
            └── components/
                └── RiskGate.tsx  # Risk state UI component
```

---

## Running the demo

```bash
cd apps/demo
npm install
npm run dev
```

The demo runs in **mock mode** — no API key needed. Use the scenario selector to see all 4 risk states (Safe, Caution, High, Critical).

To use real DD.xyz APIs, swap `MockRiskFlow` for `RiskFlow` in `App.tsx` and provide your API key.

---

## DD.xyz APIs used

| Endpoint | Used at | Purpose |
|----------|---------|---------|
| Threat Risk | wallet connect + pre-sign | Sanctions, malicious flags |
| Exposure Risk | wallet connect + pre-sign | Risky activity proximity |
| Approval Risk | wallet connect + pre-sign | Dangerous token approvals |
| Contract Risk | pre-sign | Vulnerability + deployer risk |
| URL Risk | url scan | Phishing/malware detection |

---

## Scoring

Composite score = weighted average of available signals:

```
score = Σ(signal_score × weight) / Σ(weights)
```

Default weights: threat 35%, contract 20%, exposure 20%, approval 15%, url 10%

All weights are configurable per dApp context.

---

Built for the DD.xyz Startup Accelerator Grant · Superteam Earn · 2026
