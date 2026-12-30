import { ESTIMATE_MARGIN, withMargin } from "../shared/margin.js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, resolve } from "node:path";

                                                       


                                            

export const estimateOf = (e                                                            ) => Number(e.typical ?? e.maxCredits);
                                         

                                                                                                                                            
                                                 

export const buildLine = (b                   ) => [b.commit && `提交 ${b.commit}`, b.rules && `规则 ${b.rules}`, b.snapshot && `快照 ${b.snapshot}`,
  b.director && `导演 ${b.director}`, b.video?.length && `视频 ${b.video.join("+")}`, b.provider && `通道 ${b.provider}`].filter(Boolean).join(" · ");

                         
                                                                                                              
                                                                                                 
                                                                                                     
  
                                                                                                             

const LIST_FIELDS = new Set(["sellingPoints", "avatar", "product", "screen", "footage", "reference"]);

export function readManifest(path        )         {
  const text = readFileSync(path, "utf8");
  const ext = extname(path).toLowerCase();
  const raw = ext === ".csv" ? parseCsv(text) : ext === ".jsonl" ? text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)                           )
    : ext === ".yaml" || ext === ".yml" ? parseYamlList(text) : asList(JSON.parse(text));
  const base = dirname(resolve(path));
  const seen = new Set        ();
  return raw.map((r, i) => {
    const item = toItem(r, i, base);
    if (seen.has(item.key)) throw new Error(`清单里有重复的 name：${item.key}`);
    seen.add(item.key);
    return item;
  });
}

function asList(value         )                            {
  const list = Array.isArray(value) ? value : (value                       )?.items;
  if (!Array.isArray(list)) throw new Error("清单应是一个列表，或 { \"items\": [...] }");
  return list                             ;
}

const strings = (v         )           => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(/[;；|]/u).map((s) => s.trim()).filter(Boolean) : []);
const flag = (v         ) => v === true || v === "true" || v === "1" || v === "yes";

function toItem(r                         , index        , base        )       {
  const at = (p        ) => (isAbsolute(p) || /^https?:\/\//u.test(p) ? p : join(base, p));
  const files = (role      ) => strings(r[role]).map((f)        => ({ file: at(f), role }));
  const references = (Array.isArray(r.reference) ? r.reference : strings(r.reference)).map((ref)        => {
    const o = (typeof ref === "string" ? { src: ref } : ref)                                                                                                                    ;
    const src = o.link ?? o.file ?? o.src ?? "";
    const link = /^https?:\/\//u.test(src);
    return { ...(link ? { link: src } : { file: at(src) }), role: o.use === "cut" || o.use === "剪进成片" ? "footage" : "inspiration",
      ...(o.segment ? { segment: String(o.segment) } : {}), ...(o.note ? { note: o.note } : {}), ...(o.aspects ? { aspects: strings(o.aspects) } : {}) };
  });
  const url = typeof r.url === "string" && r.url.trim() ? r.url.trim() : undefined;
  const file = typeof r.file === "string" && r.file.trim() ? at(r.file.trim()) : undefined;
  const candidate = typeof r.candidate === "string" && r.candidate.trim() ? r.candidate.trim() : undefined;
  if ([url, file, candidate].filter(Boolean).length > 1) throw new Error(`第 ${index + 1} 条：url、file、candidate 最多给一个`);
  const key = typeof r.name === "string" && r.name.trim() ? r.name.trim() : `item-${String(index + 1).padStart(3, "0")}`;
  const text = (k        ) => (typeof r[k] === "string" && (r[k]          ).trim() ? (r[k]          ).trim() : undefined);
  return {
    key, ...(url ? { url } : {}), ...(file ? { file } : {}), ...(candidate ? { candidate } : {}),
    ...(text("brand") ? { brand: text("brand")  } : {}), ...(flag(r.useBrand) ? { useBrand: true } : {}),
    ...(text("note") ? { note: text("note")  } : {}), ...(strings(r.sellingPoints).length ? { sellingPoints: strings(r.sellingPoints) } : {}),
    ...(text("language") ? { language: text("language")  } : {}), ...(text("duration") ? { duration: text("duration")  } : {}),
    ...(text("style") ? { style: text("style")  } : {}), ...(text("model") ? { model: text("model")  } : {}),
    ...(text("director") ? { director: text("director")  } : {}), ...(text("resolution") ? { resolution: text("resolution")  } : {}),
    ...(flag(r.keyframes) ? { keyframes: true } : {}), ...(flag(r.avatarRights) ? { avatarRights: true } : {}),
    ...(flag(r.videoAnalysis) ? { videoAnalysis: true } : r.videoAnalysis === false || r.videoAnalysis === "false" ? { videoAnalysis: false } : {}),
    assets: [...files("avatar"), ...files("product"), ...files("screen"), ...files("footage"), ...references],
  };
}

export function parseCsv(text        )                           {
  const rows             = [];
  let row           = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] ;
    if (quoted) {
      if (c === "\"" && text[i + 1] === "\"") { field += "\""; i++; } else if (c === "\"") quoted = false; else field += c;
    } else if (c === "\"") quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()]).filter(([, v]) => v !== "")));
}

export function parseYamlList(text        )                            {
  const scalar = (v        )          => {
    const s = v.trim();
    if (/^\[.*\]$/u.test(s)) return s.slice(1, -1).split(",").map((x) => scalar(x)).filter((x) => x !== "");
    if (/^".*"$|^'.*'$/u.test(s)) return s.slice(1, -1);
    if (s === "true" || s === "false") return s === "true";
    return s;
  };
  const items                            = [];
  let item                                     , listKey                    , listItem                                     ;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+#.*$/u, "").replace(/^#.*$/u, "");
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    const body = line.trim();
    if (indent === 0 && body.startsWith("- ")) {
      item = {}; items.push(item); listKey = undefined; listItem = undefined;
      const kv = /^([\w]+):\s*(.*)$/u.exec(body.slice(2));
      if (kv) item[kv[1] ] = scalar(kv[2] );
      continue;
    }
    if (!item) throw new Error(`YAML 清单要以「- 」开头的列表项开始：${raw}`);
    if (body.startsWith("- ") && listKey) {
      const rest = body.slice(2);
      const kv = /^([\w]+):\s*(.*)$/u.exec(rest);
      const list = item[listKey]             ;
      if (kv) { listItem = { [kv[1] ]: scalar(kv[2] ) }; list.push(listItem); } else { list.push(scalar(rest)); listItem = undefined; }
      continue;
    }
    const kv = /^([\w]+):\s*(.*)$/u.exec(body);
    if (!kv) throw new Error(`YAML 这一行看不懂：${raw}`);
    if (listItem && indent > 2 && listKey) { listItem[kv[1] ] = scalar(kv[2] ); continue; }
    if (kv[2] === "" && LIST_FIELDS.has(kv[1] )) { listKey = kv[1] ; item[listKey] = []; listItem = undefined; continue; }
    listKey = undefined; listItem = undefined;
    item[kv[1] ] = scalar(kv[2] );
  }
  return items;
}

export const statePath = (manifest        ) => join(dirname(resolve(manifest)), `${basename(manifest, extname(manifest))}.state.json`);

export function loadState(manifest        , until       , batch         )             {
  const path = statePath(manifest);
  if (existsSync(path)) {
    const s = JSON.parse(readFileSync(path, "utf8"))              ;
    return { ...s, until };
  }
  const label = batch ?? `${basename(manifest, extname(manifest)).replace(/[^\w.-]/gu, "_").slice(0, 40)}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/gu, "")}`;
  return { batch: label, manifest: resolve(manifest), until, items: {} };
}

export const saveState = (manifest        , s            ) => writeFileSync(statePath(manifest), JSON.stringify(s, null, 2) + "\n");

                        
                                                                                 
                                                                                                                                                                                                                    
                                                                                                  
                                                                                                        
                                        
                                                                                                     
                                                                          
  
                                                                                                                                        
                                                                                                        

const FINAL = new Set(["delivered", "failed", "blocked"]);

export async function runBatch(items                 , state            , api          , o              )                      {
  const sleep = o.sleep ?? ((ms        ) => new Promise((r) => setTimeout(r, ms)));
  const log = o.log ?? (() => {});
  const save = o.save ?? (() => {});
  const committed = () => Object.values(state.items).reduce((sum, s) => sum + (s.approved ? withMargin(Number(s.quoteCredits ?? 0)) : 0), 0);
  const capReached = () => o.maxTotal !== undefined && committed() >= o.maxTotal;
  for (;;) {
    const open = items.filter((i) => !state.items[i.key]?.outcome);
    if (!open.length) return state;
    const running = open.filter((i) => state.items[i.key]?.jobId);
    for (const item of open.filter((i) => !state.items[i.key]?.jobId)) {
      if (running.length >= o.concurrency) break;
      if (capReached()) { state.items[item.key] = { outcome: "skipped", reason: `整批已确认 ${committed()} 积分，达到上限 ${o.maxTotal}` }; save(state); continue; }
      try {
        const job = await api.create(item);
        state.items[item.key] = { jobId: job.id, state: job.state, ...(job.createdAt ? { createdAt: job.createdAt } : {}) };
        running.push(item);
        log(`${item.key}: 已创建任务 ${job.id}`);
      } catch (error) {
        state.items[item.key] = { outcome: "failed", error: (error         ).message };
        log(`${item.key}: 创建失败：${(error         ).message}`);
      }
      save(state);
    }
    for (const item of running) {
      const s = state.items[item.key] ;
      let job;
      try { job = await api.job(s.jobId ); } catch (error) { log(`${item.key}: 读取失败，稍后重试：${(error         ).message}`); continue; }
      Object.assign(s, { state: job.state, ...(job.version ? { version: job.version } : {}), ...(job.builds?.length ? { build: job.builds.at(-1) } : {}), ...(job.createdAt ? { createdAt: job.createdAt } : {}),
        ...(job.stateTimes?.plan_ready ? { planReadyAt: job.stateTimes.plan_ready } : {}), ...(job.deliveredAt ? { deliveredAt: job.deliveredAt } : {}),
        ...(job.error ? { error: job.error } : {}) });
      const dir = join(o.results, item.key);
      if (FINAL.has(job.state)) {
        s.outcome = job.state === "delivered" ? "done" : "failed";
        if (job.state === "blocked") s.reason = "制作中途停止（blocked）";
        s.outputs = await api.collect(s.jobId , dir, job.state === "delivered").catch(() => []);
      } else if (job.state === "plan_question") {
        s.outcome = "needs_answer"; s.reason = "导演在提问，等你回答：groove jobs answer " + s.jobId;
        s.outputs = await api.collect(s.jobId , dir, false).catch(() => []);
      } else if (job.state === "plan_ready" && !s.approved) {
        const quote = await api.quote(s.jobId ).catch(() => ({ estimate: undefined }));
        if (quote.estimate && Number.isFinite(estimateOf(quote.estimate))) s.quoteCredits = estimateOf(quote.estimate);
        if (o.until === "plan") {
          s.outcome = "done";
          s.outputs = await api.collect(s.jobId , dir, false).catch(() => []);
        } else if (s.quoteCredits === undefined) {
          log(`${item.key}: 报价还没出，稍后再看`);
        } else if (o.maxCredits === undefined || withMargin(s.quoteCredits) > o.maxCredits) {
          s.outcome = "needs_approval";
          s.reason = o.maxCredits === undefined ? `没有给 --max-credits，不自动确认（预计约 ${s.quoteCredits} 积分）`
            : `预计约 ${s.quoteCredits} 积分，按 ${ESTIMATE_MARGIN} 倍余量算 ${withMargin(s.quoteCredits)}，超过单条上限 ${o.maxCredits}`;
          s.outputs = await api.collect(s.jobId , dir, false).catch(() => []);
        } else if (o.maxTotal !== undefined && committed() + withMargin(s.quoteCredits) > o.maxTotal) {
          s.outcome = "needs_approval"; s.reason = `确认后整批可能超过上限 ${o.maxTotal} 积分（已确认的按 ${ESTIMATE_MARGIN} 倍余量算 ${committed()}）`;
          s.outputs = await api.collect(s.jobId , dir, false).catch(() => []);
        } else {
          try { await api.approve(s.jobId ); s.approved = true; log(`${item.key}: 已确认制作（预计约 ${s.quoteCredits} 积分，多退少补）`); }
          catch (error) { s.outcome = "needs_approval"; s.reason = `确认失败：${(error         ).message}`; }
        }
      }
      if (s.outcome) log(`${item.key}: ${s.outcome}${s.reason ? `（${s.reason}）` : ""}`);
      save(state);
    }
    if (items.some((i) => !state.items[i.key]?.outcome)) await sleep(o.pollMs);
  }
}

export function summary(items                 , state            , spent                                                         )                                    {
  const minutes = (from         , to         ) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 6000) / 10 : "");
  return items.map((i) => {
    const s = state.items[i.key] ?? {};
    return {
      name: i.key, input: i.url ?? (i.file ? basename(i.file) : i.candidate ?? "多视频编排"), job: s.jobId ?? "", state: s.state ?? "", outcome: s.outcome ?? "running",
      reason: s.reason ?? "", version: s.version ?? "", commit: s.build?.commit ?? "", rules: s.build?.rules ?? "", snapshot: s.build?.snapshot ?? "",
      director: s.build?.director ?? "", video_models: (s.build?.video ?? []).join(" "), quote_credits: s.quoteCredits ?? "", approved: s.approved ? "yes" : "",
      charged_credits: s.jobId ? spent?.get(s.jobId)?.charged ?? "" : "", held_credits: s.jobId ? spent?.get(s.jobId)?.held ?? "" : "",
      plan_minutes: minutes(s.createdAt, s.planReadyAt), total_minutes: minutes(s.createdAt, s.deliveredAt),
      outputs: (s.outputs ?? []).join(" "), error: s.error ?? "",
    };
  });
}

export function toCsv(rows                                            )         {
  if (!rows.length) return "";
  const cell = (v                 ) => (/[",\n]/u.test(String(v)) ? `"${String(v).replaceAll("\"", "\"\"")}"` : String(v));
  const header = Object.keys(rows[0] );
  return [header.join(","), ...rows.map((r) => header.map((h) => cell(r[h] ?? "")).join(","))].join("\n") + "\n";
}
