import { useState } from "react";
import { MockRiskFlow, RiskResult } from "./mockSdk";

const sdk = new MockRiskFlow();

const T = {
  bg0:         "#020c18",
  bg1:         "#040f1e",
  bg2:         "#030d1a",
  border:      "#0d3a5c",
  borderActive:"#00b4ff",
  textPrimary: "#c8eaff",
  textMuted:   "#3a7fa8",
  textDim:     "#1a6fa8",
  cyan:        "#60d8ff",
  cyanBright:  "#00e5ff",
  teal:        "#00e5c8",
  fontMono:    "'Share Tech Mono', monospace",
  fontUI:      "'Rajdhani', sans-serif",
};

const LEVEL_COLORS = {
  low:      { text: "#00e5c8", bg: "rgba(0,229,200,0.05)",  border: "#00664a" },
  medium:   { text: "#ffaa00", bg: "rgba(255,170,0,0.05)",  border: "#664400" },
  high:     { text: "#ff6b35", bg: "rgba(255,107,53,0.05)", border: "#662800" },
  critical: { text: "#ff4444", bg: "rgba(255,68,68,0.05)",  border: "#660000" },
};

const RISK_BORDER = {
  low:      "#004a40",
  medium:   "#4a3000",
  high:     "#4a1500",
  critical: "#660000",
};

const SCENARIOS = [
  { label: "Clean swap",        wallet: "SAFE_wallet_abc123",   token: "SOL_verified_token", desc: "USDC → SOL normal swap"    },
  { label: "Suspicious token",  wallet: "CAUTION_wallet_xyz",   token: "warn_token_xyz",     desc: "Unverified token detected"  },
  { label: "Risky contract",    wallet: "HIGH_wallet_111",      token: "risk_contract_999",  desc: "Known vulnerability"        },
  { label: "Sanctioned wallet", wallet: "CRITICAL_scam_wallet", token: "SOL_token",          desc: "OFAC-listed address"        },
];

type AppState = "idle" | "checking_wallet" | "wallet_checked" | "swapping" | "checking_tx" | "tx_checked" | "done";

const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;500;600&display=swap";
document.head.appendChild(fontLink);

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize:10, color:T.textDim, fontFamily:T.fontMono, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:7, display:"flex", alignItems:"center", gap:8 }}>
      {children}
      <span style={{ flex:1, height:1, background:T.border }} />
    </div>
  );
}

function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background:T.bg1, border:`1px solid ${T.border}`, borderRadius:4, padding:"1.1rem 1.25rem", marginBottom:12, position:"relative", overflow:"hidden", ...style }}>
      <div style={{ position:"absolute", top:0, left:0, right:0, height:2, background:"linear-gradient(90deg,transparent,#00b4ff,transparent)", opacity:0.5 }} />
      <div style={{ position:"absolute", inset:0, pointerEvents:"none", borderRadius:"inherit", background:"repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,180,255,0.012) 2px,rgba(0,180,255,0.012) 4px)" }} />
      {children}
    </div>
  );
}

function SwapBox({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ background:T.bg2, border:"1px solid #0a2d45", borderRadius:3, padding:"10px 12px", marginBottom:5 }}>
      <div style={{ fontSize:10, color:"#1e5a78", fontFamily:T.fontMono, letterSpacing:"0.1em", marginBottom:6 }}>{label}</div>
      {children}
    </div>
  );
}

function TokenBadge({ symbol, variant }: { symbol: string; variant: "usdc"|"sol" }) {
  const s = { usdc:{ background:"#0a1e40", color:"#4da6ff", border:"1px solid #1a4080" }, sol:{ background:"#001a20", color:"#00e5c8", border:"1px solid #004a40" } };
  return <span style={{ fontSize:12, fontWeight:600, padding:"4px 12px", borderRadius:2, fontFamily:T.fontMono, letterSpacing:"0.05em", ...s[variant] }}>{symbol}</span>;
}

function ActionButton({ onClick, disabled, variant, pulse, children }: { onClick?:()=>void; disabled?:boolean; variant:"primary"|"blocked"|"success"; pulse?:boolean; children:React.ReactNode }) {
  const v = {
    primary: { background:"#00446e", color:T.cyan,   border:"1px solid #0088cc" },
    blocked: { background:"#1a0505", color:"#ff5555", border:"1px solid #660000" },
    success: { background:"#001a12", color:T.teal,   border:"1px solid #00664a" },
  };
  return (
    <button onClick={onClick} disabled={disabled} style={{ width:"100%", padding:"11px 0", borderRadius:3, fontSize:14, fontWeight:600, fontFamily:T.fontUI, cursor:disabled?"not-allowed":"pointer", letterSpacing:"0.1em", textTransform:"uppercase", opacity:(disabled&&variant==="primary")?0.55:1, animation:pulse?"rfpulse 1.4s ease-in-out infinite":"none", ...v[variant] }}>
      {children}
    </button>
  );
}

function RiskGate({ result, checkpoint, onProceed, onCancel }: { result:RiskResult; checkpoint:string; onProceed?:()=>void; onCancel:()=>void }) {
  const lvl = (result?.level ?? "low") as keyof typeof LEVEL_COLORS;
  const lc  = LEVEL_COLORS[lvl] ?? LEVEL_COLORS.low;
  const rb  = RISK_BORDER[lvl]  ?? RISK_BORDER.low;
  if (!result) return null;
  return (
    <>
      <SectionLabel>{checkpoint}</SectionLabel>
      <div style={{ background:T.bg1, border:`1px solid ${rb}`, borderRadius:4, padding:"1rem 1.1rem", marginBottom:10, position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", inset:0, pointerEvents:"none", background:"repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,180,255,0.01) 2px,rgba(0,180,255,0.01) 4px)" }} />
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
          <span style={{ fontSize:11, fontFamily:T.fontMono, letterSpacing:"0.12em", padding:"3px 10px", borderRadius:2, fontWeight:600, color:lc.text, background:lc.bg, border:`1px solid ${lc.border}` }}>
            {lvl.toUpperCase()}
          </span>
          <span style={{ fontSize:26, fontWeight:600, fontFamily:T.fontMono, color:lc.text }}>
            {result.score}<span style={{ fontSize:12, opacity:0.4 }}>/100</span>
          </span>
        </div>
        <div style={{ fontSize:12, color:T.textMuted, fontFamily:T.fontMono, marginBottom:12, lineHeight:1.65 }}>
          {result.message}
        </div>
        <ul style={{ listStyle:"none", padding:0, margin:"0 0 12px 0" }}>
          {result.findings.map((f, i) => (
            <li key={i} style={{ fontSize:12, fontFamily:T.fontMono, color:"#5a8faa", padding:"4px 0", borderBottom:"1px solid #0a2030", display:"flex", alignItems:"flex-start", gap:7 }}>
              <span style={{ color:T.textDim, flexShrink:0 }}>▸</span>{f}
            </li>
          ))}
        </ul>
        {lvl === "critical" ? (
          <button onClick={onCancel} style={{ width:"100%", padding:"8px 0", borderRadius:3, fontSize:12, fontWeight:600, fontFamily:T.fontUI, letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer", background:"#1a0505", color:"#ff5555", border:"1px solid #440000" }}>
            Cancel & Reset ✕
          </button>
        ) : (
          <div style={{ display:"flex", gap:8 }}>
            {onProceed && (
              <button onClick={onProceed} style={{ flex:1, padding:"8px 0", borderRadius:3, fontSize:12, fontWeight:600, fontFamily:T.fontUI, letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer", background:"#001a12", color:T.teal, border:"1px solid #00664a" }}>
                Proceed ▶
              </button>
            )}
            <button onClick={onCancel} style={{ flex:1, padding:"8px 0", borderRadius:3, fontSize:12, fontWeight:600, fontFamily:T.fontUI, letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer", background:"#1a0505", color:"#ff5555", border:"1px solid #440000" }}>
              Cancel ✕
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default function App() {
  const [scenario,     setScenarioIdx]  = useState(0);
  const [appState,     setAppState]     = useState<AppState>("idle");
  const [walletResult, setWalletResult] = useState<RiskResult | null>(null);
  const [txResult,     setTxResult]     = useState<RiskResult | null>(null);
  const [fromAmount,   setFromAmount]   = useState("100");

  const current = SCENARIOS[scenario];

  function reset() { setAppState("idle"); setWalletResult(null); setTxResult(null); }

  async function connectWallet() {
    try {
      setAppState("checking_wallet");
      const result = await sdk.checkWallet(current.wallet);
      setWalletResult(result);
      setAppState("wallet_checked");
    } catch(e) {
      console.error("checkWallet failed:", e);
      setAppState("idle");
    }
  }

  async function initiateSwap() {
    try {
      setAppState("checking_tx");
      const result = await sdk.checkTransaction({ walletAddress: current.wallet, targetAddress: current.token });
      setTxResult(result);
      setAppState("tx_checked");
    } catch(e) {
      console.error("checkTransaction failed:", e);
      setAppState("wallet_checked");
    }
  }

  function proceedSwap() { setAppState("done"); }

  const isConnected = appState !== "idle" && appState !== "checking_wallet";
  const isBlocked   = walletResult?.level === "critical" || txResult?.level === "critical";
  const solOut      = (parseFloat(fromAmount || "0") * 0.0067).toFixed(4);

  return (
    <>
      <style>{`@keyframes rfpulse{0%,100%{opacity:.5}50%{opacity:1}} body{background:#020c18;margin:0;}`}</style>
      <div style={{ minHeight:"100vh", background:"#020c18", display:"flex", flexDirection:"column", alignItems:"center", padding:"2rem 1rem", fontFamily:T.fontUI }}>
        <div style={{ width:"100%", maxWidth:520 }}>

          {/* Header */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"1.5rem" }}>
            <div>
              <div style={{ fontSize:20, fontWeight:600, color:T.cyan, letterSpacing:"0.08em", textTransform:"uppercase" }}>RiskFlow</div>
              <div style={{ fontSize:11, color:"#3a7fa8", fontFamily:T.fontMono, marginTop:3 }}>DD.xyz · Solana · v2.4.1</div>
            </div>
            <div style={{ fontSize:10, fontFamily:T.fontMono, color:T.cyanBright, border:"1px solid rgba(0,229,255,0.27)", background:"rgba(0,229,255,0.04)", padding:"4px 10px", borderRadius:2, letterSpacing:"0.1em" }}>
              MOCK MODE
            </div>
          </div>

          {/* Scenario selector */}
          <SectionLabel>Select scenario</SectionLabel>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6, marginBottom:14 }}>
            {SCENARIOS.map((s, i) => (
              <button key={i} onClick={() => { setScenarioIdx(i); reset(); }} style={{ padding:"9px 10px", borderRadius:3, cursor:"pointer", textAlign:"left", fontFamily:T.fontUI, border: i===scenario ? `1px solid ${T.borderActive}` : `1px solid ${T.border}`, background: i===scenario ? "rgba(0,180,255,0.05)" : T.bg2, color: i===scenario ? T.cyan : "#5a8faa" }}>
                <div style={{ fontSize:12, fontWeight:600 }}>{s.label}</div>
                <div style={{ fontSize:10, opacity:0.55, marginTop:2, fontFamily:T.fontMono }}>{s.desc}</div>
              </button>
            ))}
          </div>

          {/* Swap card */}
          <Panel>
            <SectionLabel>Swap</SectionLabel>
            <SwapBox label="YOU PAY">
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <input type="number" value={fromAmount} onChange={e => setFromAmount(e.target.value)} style={{ fontSize:26, fontWeight:600, color:T.textPrimary, background:"transparent", border:"none", outline:"none", width:140, fontFamily:T.fontMono }} />
                <TokenBadge symbol="USDC" variant="usdc" />
              </div>
            </SwapBox>
            <div style={{ textAlign:"center", color:T.border, fontSize:13, margin:"3px 0", fontFamily:T.fontMono, letterSpacing:"0.2em" }}>— ▼ —</div>
            <SwapBox label="YOU RECEIVE">
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <span style={{ fontSize:26, fontWeight:600, color:T.textPrimary, fontFamily:T.fontMono }}>{solOut}</span>
                <TokenBadge symbol="SOL" variant="sol" />
              </div>
            </SwapBox>
            <div style={{ marginTop:14 }}>
              {!isConnected ? (
                <ActionButton onClick={connectWallet} disabled={appState==="checking_wallet"} variant="primary" pulse={appState==="checking_wallet"}>
                  {appState==="checking_wallet" ? "[ SCANNING WALLET... ]" : "[ CONNECT WALLET ]"}
                </ActionButton>
              ) : isBlocked ? (
                <ActionButton disabled variant="blocked">[ TRANSACTION BLOCKED ]</ActionButton>
              ) : appState==="done" ? (
                <ActionButton onClick={reset} variant="success">[ SWAP CONFIRMED ✓ ] — RESET</ActionButton>
              ) : (
                <ActionButton onClick={appState==="wallet_checked"?initiateSwap:undefined} disabled={appState==="checking_tx"||appState==="tx_checked"} variant="primary" pulse={appState==="checking_tx"}>
                  {appState==="checking_tx" ? "[ SCANNING TRANSACTION... ]" : appState==="tx_checked" ? "[ REVIEW RISK BELOW ]" : "[ SWAP ]"}
                </ActionButton>
              )}
            </div>
          </Panel>

          {walletResult && appState !== "idle" && (
            <RiskGate result={walletResult} checkpoint="Checkpoint 1 — Wallet scan" onCancel={reset} />
          )}
          {txResult && (
            <RiskGate result={txResult} checkpoint="Checkpoint 2 — Transaction scan" onProceed={txResult.level!=="critical"?proceedSwap:undefined} onCancel={reset} />
          )}

          <div style={{ marginTop:"1rem", fontSize:10, color:"#1a4060", textAlign:"center", fontFamily:T.fontMono, letterSpacing:"0.08em" }}>
            RISKFLOW · DD.XYZ API · SOLANA · OPEN SOURCE
          </div>
        </div>
      </div>
    </>
  );
}
