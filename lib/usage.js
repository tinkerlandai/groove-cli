import { usageOf } from "../shared/usage-of.js";
                                          


                                                                                                                    
                                                  
                                                                      
                                                                                             

                                                                                                                               

const num = (v                           ) => (v ? Number(v) || 0 : 0);
const round = (v        ) => Math.round(v * 100) / 100;

export function spendOf(r             )        {
  const u = usageOf(r.operation), settled = r.status === "settled", open = r.status === "reserved" || r.status === "pending";
  return { id: r.id, at: r.createdAt, stage: u.stage["zh-Hans"], status: r.status,
    ...(u.jobId ? { jobId: u.jobId } : {}), ...(u.discoveryId ? { discoveryId: u.discoveryId } : {}), ...(u.brandId ? { brandId: u.brandId } : {}),
    charged: settled ? num(r.credits) : 0, held: open ? num(r.held ?? r.credits) : 0 };
}

export function totals(list                  )         {
  return { charged: round(list.reduce((s, r) => s + r.charged, 0)), held: round(list.reduce((s, r) => s + r.held, 0)), count: list.length };
}

export function holdingsOf(raw         )                       {
  const balances = (raw                                                                                                                                  )?.balances ?? [];
  const b = balances.find((x) => x.key === "groove_credits") ?? balances[0];
  if (!b) return undefined;
  return { available: round(num(b.available)), held: round(num(b.held)), debt: round(num(b.debt)), ...(b.nextExpiresAt ? { expiresAt: b.nextExpiresAt } : {}) };
}

export async function spendSince(api        , since         , maxPages = 40)                   {
  const out          = [];
  let cursor                    ;
  for (let page = 0; page < maxPages; page++) {
    const r = await api.json                                                                      ("GET", `/api/billing${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`);
    if (r.disabled) return out;
    const records = r.records ?? [];
    for (const rec of records) if (!since || rec.createdAt >= since) out.push(spendOf(rec));
    if (!r.nextCursor || (since && records.some((rec) => rec.createdAt < since))) break;
    cursor = r.nextCursor;
  }
  return out;
}

export function byJob(list                  )                                                           {
  const map = new Map                                                     ();
  for (const r of list) {
    if (!r.jobId) continue;
    const t = map.get(r.jobId) ?? { charged: 0, held: 0, count: 0, stages: {} };
    t.charged = round(t.charged + r.charged); t.held = round(t.held + r.held); t.count++;
    t.stages[r.stage] = round((t.stages[r.stage] ?? 0) + r.charged + r.held);
    map.set(r.jobId, t);
  }
  return map;
}

export function grouped(list                  )                                                                                                                               {
  const map = new Map                                                                                                                                    ();
  for (const r of list) {
    const target = r.jobId ?? r.discoveryId ?? r.brandId ?? "—";
    const kind = r.jobId ? "视频制作" : r.discoveryId ? "找爆款" : r.brandId ? "品牌分析" : "其他";
    const g = map.get(target) ?? { target, kind, at: r.at, charged: 0, held: 0, count: 0, stages: {} };
    g.charged = round(g.charged + r.charged); g.held = round(g.held + r.held); g.count++;
    if (r.at > g.at) g.at = r.at;
    const stage = r.stage.split(" · ")[1] ?? r.stage;
    g.stages[stage] = round((g.stages[stage] ?? 0) + r.charged + r.held);
    map.set(target, g);
  }
  return [...map.values()].sort((a, b) => b.at.localeCompare(a.at));
}

export function sinceOf(text                    , now = Date.now())                     {
  if (!text) return undefined;
  const m = /^(\d+)([dhm])$/u.exec(text.trim());
  if (m) return new Date(now - Number(m[1]) * { d: 86_400_000, h: 3_600_000, m: 60_000 }[m[2]                   ]).toISOString();
  const t = Date.parse(text);
  if (Number.isNaN(t)) throw new Error(`看不懂 --since ${text}：用 7d / 24h / 30m，或日期如 2026-12-01`);
  return new Date(t).toISOString();
}
