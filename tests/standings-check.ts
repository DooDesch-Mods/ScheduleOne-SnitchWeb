// Checks of the standings maths behind the dashboard and the phone remote: the slowest mark, the share of the
// frame, the place of the game row and the bar scale. Run with `npm run check`; prints PASS or FAIL per check and
// exits 1 when any check fails.
import { computeStandings, riderKey, type HistoryStore, type Sample } from "../src/history";
import { UNATTRIBUTED } from "../src/identity";
import { shareText } from "../src/Standings";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `  - ${detail}` : ""}`);
}

// One window of three samples: a 20 ms frame, two mods (3 ms and 0.1 ms) and 16.9 ms outside any section.
function store(): HistoryStore {
  const s: HistoryStore = { last: null, samples: [], seen: new Map(), mods: new Set(["Alpha", "Beta"]), newestAt: 0 };
  for (let i = 0; i < 3; i++) {
    const at = 1000 + i * 1000;
    const secs = new Map([
      [riderKey("Alpha", "Alpha Update"), { ms: 3, calls: 1, pct: 15, max: 4 }],
      [riderKey("Beta", "Beta Tick"), { ms: 0.1, calls: 1, pct: 0.5, max: 0.2 }],
    ]);
    const sample: Sample = { at, frameMs: 20, fps: 50, minMs: 18, maxMs: 25, p95: 22, p99: 24, gc0: 0, gc1: 0, secs };
    s.samples.push(sample);
    s.seen.set(riderKey("Alpha", "Alpha Update"), { group: "Alpha", label: "Alpha Update", lastAt: at });
    s.seen.set(riderKey("Beta", "Beta Tick"), { group: "Beta", label: "Beta Tick", lastAt: at });
    s.newestAt = at;
  }
  return s;
}

const st = computeStandings(store(), 30_000, 3000, false);
const names = st.riders.map((r) => r.label).join(", ");
const alpha = st.riders.find((r) => r.mod === "Alpha");
const beta = st.riders.find((r) => r.mod === "Beta");
const game = st.riders.find((r) => r.unattributed);

check("the first row is the slowest mod, not the game row", st.riders[0]?.mod === "Alpha" && !!alpha?.isSlowest, names);
check("the game row follows the mods", st.riders[st.riders.length - 1]?.label === UNATTRIBUTED, names);
check("the game row never takes the slowest mark and has no rank", !!game && !game.isSlowest && game.rank === 0,
  `isSlowest=${game?.isSlowest} rank=${game?.rank}`);
check("share is ms over the mean frame ms of the window", !!alpha && Math.abs(alpha.share - 15) < 1e-9 &&
  !!beta && Math.abs(beta.share - 0.5) < 1e-9, `alpha=${alpha?.share} beta=${beta?.share}`);
check("the game row carries no share", game?.share === 0, `game=${game?.share}`);
check("bar scale fits the largest running row (game included)", st.scaleMax === 20, `scaleMax=${st.scaleMax}`);
check("share text: whole percent", shareText(15) === "15 %" && shareText(2.4) === "2 %" && shareText(1) === "1 %",
  `${shareText(15)} | ${shareText(2.4)} | ${shareText(1)}`);
check("share text: below one percent reads <1 %", shareText(0.5) === "<1 %" && shareText(0) === "<1 %",
  `${shareText(0.5)} | ${shareText(0)}`);

const total = 8;
console.log(`${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
