#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";

import { UsageError, bool, list, number, parseArgs, text, unknownFlags } from "./lib/args.js";
                                           
import { ApiError, client } from "./lib/client.js";
                                              
import { SITES, configPath, keyProblem, parseEnv, readConfig, target, writeConfig } from "./lib/config.js";
import { createRemake, uploadAssets } from "./lib/remake.js";
import { CLI_VERSION } from "./version.js";
                                                           
import { buildLine, loadState, readManifest, runBatch, saveState, statePath, summary, toCsv } from "./lib/batch.js";
                                                                
import { byJob, grouped, holdingsOf, sinceOf, spendSince, totals } from "./lib/usage.js";
import { ESTIMATE_MARGIN, withMargin } from "./shared/margin.js";
import { POST_DONE, accountLine, exactTimes, hashtagsOf, orderLine, postLine, postState, schedule } from "./lib/publish.js";
                                                                      
import { estimateOf } from "./lib/batch.js";
                                            


const HELP = [`groove —— Groove 复刻流程的命令行

登录
  groove login --env dev|prod [--key gk_…]   保存 API 密钥（网站「API 与命令行」页生成）
  groove whoami                                   账号、团队、网站版本和它的指纹（提交、规则、Skill 快照）
  groove releases [--limit N]                     网站发布过的版本：版本号、提交、上线时间
  groove credits                                  可用、冻结中、即将过期的积分
  groove usage [--since 7d] [--job <任务id>] [--batch <清单>] [--detail] [--limit N]
                                                  花费：按任务 / 找爆款 / 品牌汇总（--detail 逐笔），最后合计

品牌
  groove brands list
  groove brands create --site <官网> [--note "…"]   或  --describe "没有官网时的品牌介绍"
  groove brands show <品牌id> [--wait]
  groove brands photo <品牌id> <图片…>             上传产品图到品牌库

找爆款
  groove discover start <品牌id> [--min-views N] [--days N] [--market cn|global]
  groove discover list <品牌id>
  groove discover show <批次id> [--wait]           列出挑出的视频（<批次id>:<视频id> 可直接复刻）

复刻
  groove jobs create [--url <链接> | --file <视频> | --candidate <批次id>:<视频id>]   都不给：多视频编排，按各 --reference 的片段重新编排
      [--brand <品牌id> [--use-brand] [--selling-point "…"]…] [--note "…"]
      [--language 中文] [--duration "15 秒以内"] [--style "…"]
      [--model seedance-2-mini|seedance-2|seedance-2.5|seedance-2.5-flash|seedance-2-fast|minimax-h3|happywan-prime|happywan|muse-video-2] [--director sonnet|opus|…]
      [--resolution 480p|720p|1080p] [--keyframes] [--station vectrust] [--video-analysis | --no-video-analysis]
      [--avatar 图] [--avatar-rights] [--product 图]… [--screen 图]… [--footage 视频]…
      （产品图最多 6 张、人物形象 4 张、产品界面 8 张，素材合计最多 12 个）
      [--reference 视频或链接 [--segment 3-8] [--aspects camera,pacing] [--use borrow|cut] [--ref-note "…"]]…
      [--wait]
  groove jobs list [--limit N]
  groove jobs show <任务id> [--wait [--until plan|delivered]]
  groove jobs quote <任务id>
  groove jobs model <任务id> <生成模型>                         脚本不重写，换一个生成模型（报价跟着变）
  groove jobs approve <任务id> --max-credits N [--model <生成模型>] [--note "…"]    按预估 × 1.5 判断是否超过 N（多退少补）
  groove jobs answer <任务id> [--answer <问题id>=<回答>]… [--note "…"] [--product 图]… [--footage 视频]… [--skip]
  groove jobs revise <任务id> "<怎么改脚本>" [--product 图]… [--footage 视频]…
  groove jobs edit <任务id> "<成片怎么改>" [--footage 视频]…
  groove jobs download <任务id> [--to 目录] [--files final.mp4,PLAN.md,ANALYSIS.md,quote.json]

批量评测
  groove batch run <清单.json|.jsonl|.csv|.yaml> [--concurrency 2] [--until plan|delivered]
      [--max-credits N] [--max-total N] [--results 目录] [--batch 标签]
  groove batch status <清单>

账号（TikTok 号由 Groove 养好后交付，归团队所有；只有充值过的团队能买；买号、代发费和写文案都计入密钥的积分上限）
  groove accounts list [--brand <品牌id>]          团队的号：状态、现在能不能发、服务哪些品牌、今天已排几条；买号的单和价格
  groove accounts show <账号id>                    一个号的历史、最近的帖子和告警
  groove accounts buy 1|4 [--yes]                  买号（价格以 accounts list 显示的为准，默认 300 积分 / 个、1000 积分 / 4 个），
                                                  不加 --yes 只显示要扣多少积分；从团队积分扣，没现成的号约 3–4 天养好后交付
  groove accounts cancel <订单id>                  取消没交付完的单，没交付的号退回积分

发布（每发出一条扣 10 积分代发费，以价目表为准，发布成功才扣；一条视频最多发 3 个号）
  groove publish create --brand <品牌id> (--job <任务id> | --file <视频>)
      [--caption "…"] [--hashtag <词>]… [--brand-tag <品牌词>] [--auto-caption]
      [--accounts 1-3 | --account <账号id>…] [--at <账号id>=<时间>]…
                                                  排期发布：交付的复刻或本地视频；--auto-caption 按品牌写文案（扣少量积分）；
                                                  不给 --at 由系统挑号和时段；团队开了「发布前确认」时帖子会等你 publish approve
  groove publish list [--since 30d] [--status queued,succeeded]   团队的帖子：状态、账号、时间、链接、最新数据
  groove publish show <帖子id> [--wait]            一条帖子；--wait 等到发布成功或失败
  groove publish approve <帖子id> [--caption "…"] [--hashtag <词>]…   确认发布（可顺手改文案）
  groove publish cancel <帖子id>                   取消还没发出的帖子
  groove publish plan                              团队的发布规则：每号每天几条、间隔、时段、是否要确认`,
  "通用：--env dev|prod 选环境，--json 输出 JSON。退出码：0 成功，1 出错，2 用法不对。"].join("\n\n");

                             
const print = (o     , value         , human              ) => console.log(o.json ? JSON.stringify(value, null, 2) : human());

                                                                                                               
                                                                
                                                                                           
  

const waitNote = (o     ) => (seconds        , why        ) => { if (!o.json) console.error(`${why || "请求太频繁"}：${seconds} 秒后重试`); };
function keyLine(me    )         {
  if (!me.key) return "";
  const used = me.keySpent ? Math.round((me.keySpent.charged + me.keySpent.held) * 100) / 100 : undefined;
  const cap = me.key.creditCap === undefined ? "不设上限" : `上限 ${me.key.creditCap} 积分`;
  return `\n密钥「${me.key.name}」：${used === undefined ? "" : `已用 ${used} 积分（已扣 ${me.keySpent .charged}，冻结中 ${me.keySpent .held}） · `}${cap}${
    me.key.creditCap !== undefined && used !== undefined ? ` · 还剩 ${Math.max(0, Math.round((me.key.creditCap - used) * 100) / 100)}` : ""}`;
}
                                                                                                                                                     
                                                                                                                             
                                                                                                                                      

const STATE_NAMES                         = { queued: "排队中", starting: "准备中", planning: "写脚本中", plan_question: "导演提问，等你回答", plan_ready: "脚本好了，待确认",
  queued_produce: "制作排队中", starting_produce: "准备制作", producing: "制作中", finalizing: "收尾中", delivered: "已交付", blocked: "制作中止", failed: "失败" };
const stateName = (s        ) => `${STATE_NAMES[s] ?? s}（${s}）`;

async function main(argv          )                {
  const { positionals, flags } = parseArgs(argv);
  const o      = { json: bool(flags, "json") };
  const [group, action, ...rest] = positionals;
  if (group === "version" || bool(flags, "version")) { console.log(CLI_VERSION); return; }
  if (!group || group === "help" || bool(flags, "help")) { console.log(HELP); return; }
  const stray = unknownFlags(HELP, positionals, flags);
  if (stray) throw new UsageError(`groove ${stray.command} 不认识 ${stray.unknown.map((f) => `--${f}`).join("、")}（它接受：${
    stray.allowed.map((f) => `--${f}`).join(" ") || "无"}；通用：--env --json）。可能是命令行版本旧了：groove version 看版本，按 README 更新`);
  if (group === "login") return login(flags, o);
  const api = client(target(text(flags, "env")), { ...(text(flags, "batch") ? { batch: text(flags, "batch")  } : {}), onWait: waitNote(o) });
  switch (group) {
    case "whoami": {
      const me = await api.json    ("GET", "/api/me");
      return print(o, { env: api.target.env, url: api.target.url, cli: CLI_VERSION, ...me },
        () => `${me.email} · 团队「${me.team?.name ?? "—"}」 · ${api.target.env}（${api.target.url}）${me.version ? ` · 网站版本 ${me.version}` : ""} · 命令行 ${CLI_VERSION}${
          me.site && buildLine(me.site) ? `\n现在新建的任务用：${buildLine(me.site)}` : ""}${keyLine(me)}${[
        ].join("")}`);
    }
    case "releases": return releases(api, flags, o);
    case "credits": return credits(api, o);
    case "usage": return usage(api, flags, o);
    case "brands": return brands(api, action, rest, flags, o);
    case "discover": return discover(api, action, rest, flags, o);
    case "jobs": return jobs(api, action, rest, flags, o);
    case "batch": return batch(api, action, rest, flags, o);
    case "accounts": return accounts(api, action, rest, flags, o);
    case "publish": return publish(api, action, rest, flags, o);
    default: throw new UsageError(`不认识的命令：${group}。运行 groove help 查看用法`);
  }
}

async function login(flags       , o     )                {
  const env = parseEnv(text(flags, "env"));
  if (!env) throw new UsageError("请用 --env dev（测试环境 dev.groove.work）或 --env prod（正式环境 groove.work）");
  let key = text(flags, "key") ?? process.env.GROOVE_API_KEY;
  if (!key) {
    if (!process.stdin.isTTY) throw new UsageError("没有终端可输入：用 --key 或环境变量 GROOVE_API_KEY 传入密钥");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    key = (await rl.question(`粘贴 ${SITES[env]} 「API 与命令行」页生成的 API 密钥：`)).trim();
    rl.close();
  }
  const problem = keyProblem(key, env);
  if (problem) throw new Error(problem);
  const url = text(flags, "url");
  const me = await client({ env, key, url: (url ?? SITES[env]).replace(/\/+$/u, "") }).json    ("GET", "/api/me");
  const config = readConfig();
  writeConfig({ current: env, envs: { ...config.envs, [env]: { key, ...(url ? { url } : {}) } } });
  print(o, { env, email: me.email, team: me.team, config: configPath() }, () => `已登录 ${env}：${me.email} · 团队「${me.team?.name ?? "—"}」。密钥保存在 ${configPath()}`);
}

                                                                                                                                             

async function releases(api        , flags       , o     )                {
  const r = await api.json          ("GET", "/api/releases");
  const shown = r.releases.slice(0, number(flags, "limit") ?? 20);
  return print(o, { current: r.current, releases: shown }, () => [`网站现在是 ${r.current ?? "—"}（${api.target.env}）`,
    ...shown.map((x) => `${x.version === r.current ? "*" : " "} ${x.version}  ${x.commit}  ${x.at.slice(0, 16).replace("T", " ")} UTC${
      x.prs?.length ? `\n${x.prs.map((p) => `      #${p.number} ${p.title}`).join("\n")}` : ""}`), ...(shown.length ? [] : ["还没有发布记录"])].join("\n"));
}

async function credits(api        , o     )                {
  const b = await api.json                                            ("GET", "/api/billing");
  if (b.disabled) return print(o, { disabled: true }, () => "这个环境没有开启计费");
  const h = holdingsOf(b.holdings);
  print(o, h ?? { holdings: b.holdings }, () => (h ? [`可用 ${h.available} 积分`, `冻结中 ${h.held} 积分（进行中的任务先冻结，结束后按实际用量扣，多退少补）`,
    ...(h.debt ? [`欠 ${h.debt} 积分`] : []), ...(h.expiresAt ? [`最近一批积分 ${h.expiresAt.slice(0, 10)} 过期`] : [])].join("\n") : "没有读到积分"));
}

const day = (iso        ) => iso.replace("T", " ").slice(0, 16);
const STATUS_NAMES                         = { settled: "已扣", reserved: "冻结中", pending: "结算中", failed: "未扣", refunded: "已退回" };

async function usage(api        , flags       , o     )                {
  const job = text(flags, "job"), manifest = text(flags, "batch"), limit = number(flags, "limit");
  let since = sinceOf(text(flags, "since"));
  let jobIds                         ;
  if (job) {
    jobIds = new Set([job]);
    const j = await api.json     ("GET", `/api/jobs/${job}`);
    since ??= j.createdAt;
  } else if (manifest) {
    const state = loadState(manifest, "plan");
    const items = Object.values(state.items).filter((i) => i.jobId);
    if (!items.length) throw new Error(`清单 ${manifest} 还没有创建过任务（找不到 ${statePath(manifest)} 里的任务）`);
    jobIds = new Set(items.map((i) => i.jobId ));
    since ??= items.map((i) => i.createdAt).filter((t)              => !!t).sort()[0];
  } else since ??= sinceOf("30d");
  let list = (await spendSince(api, since)).filter((r) => !jobIds || (r.jobId && jobIds.has(r.jobId)));
  if (limit) list = list.slice(0, limit);
  const sum = totals(list);
  const scope = job ? `任务 ${job}` : manifest ? `批次清单 ${manifest}（${jobIds .size} 个任务）` : `${since ? `${day(since)} 以来` : "全部"}`;
  const groups = grouped(list);
  print(o, { scope, since, totals: sum, groups, ...(bool(flags, "detail") ? { records: list } : {}) }, () => [
    ...(bool(flags, "detail")
      ? list.map((r       ) => `${day(r.at)}  ${r.stage}  ${r.jobId ?? r.discoveryId ?? r.brandId ?? ""}  ${STATUS_NAMES[r.status] ?? r.status}  ${r.charged || r.held} 积分`)
      : groups.map((g) => `${day(g.at)}  ${g.kind}  ${g.target}  已扣 ${g.charged}${g.held ? `，冻结中 ${g.held}` : ""}  （${Object.entries(g.stages).map(([k, v]) => `${k} ${v}`).join("，")}；${g.count} 笔）`)),
    `${scope}：已扣 ${sum.charged} 积分，冻结中 ${sum.held} 积分（共 ${sum.count} 笔）`].join("\n"));
}

async function waitFor                             (read                  , done                   , o     , label        )             {
  let delay = 5_000, last = "";
  for (;;) {
    const v = await read();
    if (v.state !== last && !o.json) console.error(`${label}：${stateName(v.state)}`);
    last = v.state;
    if (done(v)) return v;
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(30_000, Math.round(delay * 1.5));
  }
}

async function brands(api        , action                    , rest          , flags       , o     )                {
                                                                                                 
  if (action === "list") {
    const list = await api.json         ("GET", "/api/brands");
    return print(o, list, () => list.map((b) => `${b.id}  ${b.name ?? ""}  ${b.state}  ${b.siteUrl ?? ""}`).join("\n") || "还没有品牌");
  }
  if (action === "create") {
    const site = text(flags, "site"), describe = text(flags, "describe");
    if (!site && !describe) throw new UsageError("给 --site <官网>，或没有官网时 --describe \"品牌介绍\"");
    const b = await api.json       ("POST", "/api/brands", describe ? { describe: { text: describe } } : { siteUrl: site, note: text(flags, "note") ?? "" });
    const done = bool(flags, "wait") ? await waitFor(() => api.json       ("GET", `/api/brands/${b.id}`), (x) => x.state !== "analyzing", o, `品牌 ${b.id}`) : b;
    return print(o, done, () => `品牌 ${done.id}：${done.state === "analyzing" ? "分析中（groove brands show " + done.id + " --wait 等它完成）" : done.state}`);
  }
  if (action === "show") {
    const id = need(rest[0], "品牌 id");
    const b = bool(flags, "wait") ? await waitFor(() => api.json       ("GET", `/api/brands/${id}`), (x) => x.state !== "analyzing", o, `品牌 ${id}`)
      : await api.json       ("GET", `/api/brands/${id}`);
    return print(o, b, () => `${b.id}  ${b.name ?? ""}  ${b.state}\n${b.oneLiner ?? ""}`);
  }
  if (action === "photo") {
    const id = need(rest[0], "品牌 id");
    const files = rest.slice(1);
    if (!files.length) throw new UsageError("给至少一张图片");
    const done = [];
    for (const file of files) {
      const form = new FormData();
      const { readFileSync } = await import("node:fs");
      const { basename } = await import("node:path");
      form.set("file", new Blob([readFileSync(file)]), basename(file));
      const res = await fetch(`${api.target.url}/api/brands/${id}/photos`, { method: "POST", body: form, headers: { authorization: `Bearer ${api.target.key}` } });
      const body = await res.json().catch(() => ({}))                      ;
      if (!res.ok) throw new ApiError(body.error ?? `HTTP ${res.status}`, res.status);
      done.push(file);
    }
    return print(o, { uploaded: done }, () => `已上传 ${done.length} 张到品牌库`);
  }
  throw new UsageError("brands 的子命令：list / create / show / photo");
}

                                                                                                                                                                                                        
                                                                                                                                   

async function discover(api        , action                    , rest          , flags       , o     )                {
  if (action === "start") {
    const brand = need(rest[0], "品牌 id");
    const market = text(flags, "market");
    const d = await api.json           ("POST", `/api/brands/${brand}/discover`, {
      ...(number(flags, "min-views") !== undefined ? { minViews: number(flags, "min-views") } : {}),
      ...(number(flags, "days") !== undefined ? { days: number(flags, "days") } : {}), ...(market ? { market } : {}) });
    return print(o, d, () => `已开始找爆款：批次 ${d.id}（约 3–6 分钟）。groove discover show ${d.id} --wait 等结果`);
  }
  if (action === "list") {
    const brand = need(rest[0], "品牌 id");
    const runs = await api.json             ("GET", `/api/brands/${brand}/discoveries`);
    return print(o, runs, () => runs.map((d) => `${d.id}  ${d.state}  挑出 ${d.picks?.length ?? 0} 条`).join("\n") || "还没有找过");
  }
  if (action === "show") {
    const id = need(rest[0], "批次 id");
    const d = bool(flags, "wait") ? await waitFor(() => api.json           ("GET", `/api/discoveries/${id}`), (x) => x.state === "done" || x.state === "failed", o, `批次 ${id}`)
      : await api.json           ("GET", `/api/discoveries/${id}`);
    const pool = new Map([...(d.candidates ?? []), ...(d.shortlist ?? [])].map((c) => [c.id, c]));
    const picks = (d.picks ?? []).map((pid) => ({ ...pool.get(pid), id: pid, ref: `${d.id}:${pid}`, judged: d.judged?.[pid] }));
    return print(o, { id: d.id, state: d.state, ...(d.error ? { error: d.error } : {}), picks }, () => [`批次 ${d.id}：${d.state}${d.error ? `（${d.error}）` : ""}`,
      ...picks.map((p, i) => `${i + 1}. ${p.ref}  ${p.platform ?? ""}  ${p.views ?? "?"} 播放  ${p.title ?? ""}\n   ${p.url ?? ""}`)].join("\n"));
  }
  throw new UsageError("discover 的子命令：start / list / show");
}

const filesAs = (flags       , name        , role      )          => list(flags, name).map((file) => ({ file: resolve(file), role }));

function references(flags       )          {
  const refs = list(flags, "reference"), segments = list(flags, "segment"), aspects = list(flags, "aspects"), uses = list(flags, "use"), notes = list(flags, "ref-note");
  return refs.map((src, i) => {
    const link = /^https?:\/\//u.test(src);
    const use = uses[i] ?? "borrow";
    return { ...(link ? { link: src } : { file: resolve(src) }), role: use === "cut" ? "footage" : "inspiration",
      ...(segments[i] ? { segment: segments[i] } : {}), ...(aspects[i] ? { aspects: [aspects[i] ] } : {}), ...(notes[i] ? { note: notes[i] } : {}) };
  });
}

function remakeOf(flags       )         {
  const file = text(flags, "file");
  return {
    ...(text(flags, "url") ? { url: text(flags, "url")  } : {}), ...(file ? { file: resolve(file) } : {}), ...(text(flags, "candidate") ? { candidate: text(flags, "candidate")  } : {}),
    ...(text(flags, "brand") ? { brand: text(flags, "brand")  } : {}), ...(bool(flags, "use-brand") ? { useBrand: true } : {}),
    ...(text(flags, "note") ? { note: text(flags, "note")  } : {}), ...(list(flags, "selling-point").length ? { sellingPoints: list(flags, "selling-point") } : {}),
    ...(text(flags, "language") ? { language: text(flags, "language")  } : {}), ...(text(flags, "duration") ? { duration: text(flags, "duration")  } : {}),
    ...(text(flags, "style") ? { style: text(flags, "style")  } : {}), ...(text(flags, "model") ? { model: text(flags, "model")  } : {}),
    ...(text(flags, "director") ? { director: text(flags, "director")  } : {}), ...(text(flags, "resolution") ? { resolution: text(flags, "resolution")  } : {}), ...(text(flags, "station") ? { station: text(flags, "station")  } : {}),
    ...(bool(flags, "keyframes") ? { keyframes: true } : {}), ...(bool(flags, "avatar-rights") ? { avatarRights: true } : {}),
    ...(typeof flags["video-analysis"] === "boolean" ? { videoAnalysis: flags["video-analysis"] } : {}),
    assets: [...filesAs(flags, "avatar", "avatar"), ...filesAs(flags, "product", "product"), ...filesAs(flags, "screen", "screen"), ...filesAs(flags, "footage", "footage"), ...references(flags)],
  };
}

const PLAN_DONE = new Set(["plan_question", "plan_ready", "delivered", "failed", "blocked"]);
const ALL_DONE = new Set(["plan_question", "delivered", "failed", "blocked"]);

function showJob(j     )         {
  const lines = [`${j.id}  ${stateName(j.state)}${j.version ? `  版本 ${j.version}` : ""}`];
  if (j.error) lines.push(`原因：${j.error}`);
  if (j.builds?.length) lines.push("各阶段的版本：", ...j.builds.map((b) => `  ${b.phase}  ${b.at.slice(0, 16).replace("T", " ")}  ${b.version ?? "—"}  ${buildLine(b)}`));
  if (j.questions) lines.push("导演的问题（groove jobs answer " + j.id + " --answer <问题id>=<回答>）：",
    ...j.questions.items.map((q) => `  [${q.id}] ${q.question}${q.options?.length ? `（可选：${q.options.join(" / ")}）` : ""}${q.wants && q.wants !== "text" ? `（需要上传${q.wants === "image" ? "图片" : "视频"}）` : ""}`));
  if (j.state === "plan_ready") lines.push(`脚本好了：groove jobs quote ${j.id} 看报价，groove jobs download ${j.id} --files PLAN.md 看脚本`);
  if (j.state === "delivered") lines.push(`成片：groove jobs download ${j.id}`);
  return lines.join("\n");
}

async function teamId(api        )                  {
  const me = await api.json    ("GET", "/api/me");
  if (!me.team) throw new Error("这个密钥没有对应的团队");
  return me.team.id;
}

async function download(api        , id        , dir        , names                   )                    {
  mkdirSync(dir, { recursive: true });
  const done           = [];
  for (const name of names) {
    const dest = join(dir, name);
    if (name === "quote.json") {
      const q = await api.json                        ("GET", `/api/jobs/${id}/quote`).catch(() => undefined);
      if (q?.estimate) { writeFileSync(dest, JSON.stringify(q, null, 2) + "\n"); done.push(dest); }
      continue;
    }
    try { await api.download(`/api/jobs/${id}/files/${name}`, dest); done.push(dest); }
    catch (error) { if (!(error instanceof ApiError && error.status === 404)) throw error; }
  }
  return done;
}

async function jobs(api        , action                    , rest          , flags       , o     )                {
  if (action === "create") {
    const job = await createRemake     (api, await teamId(api), remakeOf(flags));
    if (!bool(flags, "wait")) return print(o, job, () => `已创建任务 ${job.id}（${stateName(job.state)}）。groove jobs show ${job.id} --wait 等脚本`);
    const done = await waitFor(() => api.json     ("GET", `/api/jobs/${job.id}`), (j) => PLAN_DONE.has(j.state), o, `任务 ${job.id}`);
    return print(o, done, () => showJob(done));
  }
  if (action === "list") {
    const all = await api.json       ("GET", `/api/jobs?limit=${number(flags, "limit") ?? 50}`);
    return print(o, all, () => all.map((j) => `${j.id}  ${stateName(j.state)}  ${j.input?.kind === "compose" ? "多视频编排" : j.input?.url ?? j.input?.name ?? ""}`).join("\n") || "还没有任务");
  }
  const id = need(rest[0], "任务 id");
  if (action === "show") {
    const until        = text(flags, "until") === "delivered" ? "delivered" : "plan";
    const j = bool(flags, "wait") ? await waitFor(() => api.json     ("GET", `/api/jobs/${id}`), (x) => (until === "plan" ? PLAN_DONE : ALL_DONE).has(x.state), o, `任务 ${id}`)
      : await api.json     ("GET", `/api/jobs/${id}`);
    const spent = byJob(await spendSince(api, j.createdAt)).get(id) ?? { charged: 0, held: 0, count: 0, stages: {} };
    return print(o, { ...j, credits: spent }, () => [showJob(j), `积分：已扣 ${spent.charged}，冻结中 ${spent.held}${Object.keys(spent.stages).length
      ? `（${Object.entries(spent.stages).map(([k, v]) => `${k} ${v}`).join("，")}）` : ""}`].join("\n"));
  }
  if (action === "quote") {
    const q = await api.json                                                                                                   ("GET", `/api/jobs/${id}/quote`);
    return print(o, q, () => (q.estimate ? `制作预计约 ${estimateOf(q.estimate)} 积分（多退少补，按实际用量结算）` : q.estimateError ?? "报价已生成，但没有积分估算"));
  }
  if (action === "model") {
    const model = need(rest[1], "生成模型");
    const j = await api.json     ("POST", `/api/jobs/${id}/model`, { model });
    const q = await api.json                                                                           ("GET", `/api/jobs/${id}/quote`);
    return print(o, { ...j, estimate: q.estimate }, () => `已换成 ${model}，脚本不变${q.estimate ? `；制作预计约 ${estimateOf(q.estimate)} 积分` : ""}`);
  }
  if (action === "approve") {
    const cap = number(flags, "max-credits");
    if (cap === undefined) throw new UsageError("确认制作会扣积分：用 --max-credits N 写明最多愿意花多少积分");
    if (text(flags, "model")) await api.json     ("POST", `/api/jobs/${id}/model`, { model: text(flags, "model") });
    const q = await api.json                                                                           ("GET", `/api/jobs/${id}/quote`);
    if (!q.estimate) throw new Error("还拿不到积分估算，不能确认；稍后再试");
    const estimate = estimateOf(q.estimate), counted = withMargin(estimate);
    if (counted > cap) throw new Error(`制作预计约 ${estimate} 积分，多退少补可能超出，按 ${ESTIMATE_MARGIN} 倍余量算 ${counted}，超过 --max-credits ${cap}，没有确认`);
    const j = await api.json     ("POST", `/api/jobs/${id}/approve`, { ...(text(flags, "note") ? { note: text(flags, "note") } : {}) });
    return print(o, j, () => `已确认制作（预计约 ${estimate} 积分，多退少补）：${stateName(j.state)}`);
  }
  if (action === "answer") {
    const answers = list(flags, "answer").map((a) => {
      const eq = a.indexOf("=");
      if (eq < 1) throw new UsageError(`--answer 的格式是 <问题id>=<回答>，收到「${a}」`);
      return { id: a.slice(0, eq), text: a.slice(eq + 1) };
    });
    const footage = await uploadAssets(api, await teamId(api), [...filesAs(flags, "product", "product"), ...filesAs(flags, "screen", "screen"), ...filesAs(flags, "footage", "footage")]);
    const j = await api.json     ("POST", `/api/jobs/${id}/answers`, { answers, ...(text(flags, "note") ? { note: text(flags, "note") } : {}),
      ...(footage.length ? { footage } : {}), ...(bool(flags, "skip") ? { skip: true } : {}) });
    return print(o, j, () => `已提交回答，导演继续写脚本：${stateName(j.state)}`);
  }
  if (action === "revise" || action === "edit") {
    const instruction = need(rest[1], action === "revise" ? "怎么改脚本" : "成片怎么改");
    const footage = await uploadAssets(api, await teamId(api), [...filesAs(flags, "product", "product"), ...filesAs(flags, "screen", "screen"), ...filesAs(flags, "footage", "footage")]);
    const j = await api.json     ("POST", `/api/jobs/${id}/${action}`, { instruction, ...(text(flags, "director") ? { director: text(flags, "director") } : {}), ...(footage.length ? { footage } : {}) });
    return print(o, j, () => `${action === "revise" ? "已开始改脚本" : "已开始修改成片"}：${stateName(j.state)}`);
  }
  if (action === "download") {
    const names = (text(flags, "files") ?? "final.mp4,PLAN.md,ANALYSIS.md,quote.json,poster.jpg").split(",").map((s) => s.trim()).filter(Boolean);
    const paths = await download(api, id, resolve(text(flags, "to") ?? id), names);
    return print(o, { files: paths }, () => (paths.length ? paths.join("\n") : "没有可下载的文件（脚本或成片还没出来）"));
  }
  throw new UsageError("jobs 的子命令：create / list / show / quote / model / approve / answer / revise / edit / download");
}

async function batch(api        , action                    , rest          , flags       , o     )                {
  const manifest = need(rest[0], "清单文件");
  const until        = text(flags, "until") === "delivered" ? "delivered" : "plan";
  const items = readManifest(manifest);
  const state = loadState(manifest, until, text(flags, "batch"));
  const results = resolve(text(flags, "results") ?? join(resolve(manifest, ".."), `${state.batch}-results`));
  let spent                                      ;
  const readSpent = async () => {
    const since = Object.values(state.items).map((i) => i.createdAt).filter((t)              => !!t).sort()[0];
    if (since) spent = byJob(await spendSince(api, since));
  };
  const writeSummary = () => {
    mkdirSync(results, { recursive: true });
    const rows = summary(items, state, spent);
    writeFileSync(join(results, "summary.json"), JSON.stringify(rows, null, 2) + "\n");
    writeFileSync(join(results, "summary.csv"), toCsv(rows));
    return rows;
  };
  const spentLine = () => {
    const jobs = [...(spent?.entries() ?? [])].filter(([id]) => Object.values(state.items).some((i) => i.jobId === id)).map(([, t]) => t);
    const charged = Math.round(jobs.reduce((s, t) => s + t.charged, 0) * 100) / 100, held = Math.round(jobs.reduce((s, t) => s + t.held, 0) * 100) / 100;
    return { charged, held, text: `整批已扣 ${charged} 积分，冻结中 ${held} 积分` };
  };
  if (action === "status") {
    await readSpent();
    const rows = writeSummary(), total = spentLine();
    return print(o, { items: rows, credits: { charged: total.charged, held: total.held } }, () =>
      [...rows.map((r) => `${r.name}  ${r.job}  ${r.outcome}  ${r.state}  已扣 ${r.charged_credits || 0}  ${r.reason}`), total.text].join("\n"));
  }
  if (action !== "run") throw new UsageError("batch 的子命令：run / status");
  const maxCredits = number(flags, "max-credits"), maxTotal = number(flags, "max-total");
  if (until === "delivered" && maxCredits === undefined) throw new UsageError("--until delivered 会自动确认制作并扣积分：请用 --max-credits 给单条上限（可再加 --max-total 给整批上限）");
  const run = client(api.target, { batch: state.batch, onWait: waitNote(o) });
  const team = await teamId(run);
  const deliveredFiles = ["final.mp4", "PLAN.md", "ANALYSIS.md", "quote.json", "poster.jpg"], planFiles = ["PLAN.md", "ANALYSIS.md", "quote.json"];
  const batchApi           = {
    create: (item) => createRemake(run, team, item),
    job: (id) => run.json("GET", `/api/jobs/${id}`),
    quote: (id) => run.json("GET", `/api/jobs/${id}/quote`),
    approve: (id) => run.json("POST", `/api/jobs/${id}/approve`, {}),
    collect: (id, dir, delivered) => download(run, id, dir, delivered ? deliveredFiles : planFiles),
  };
  if (!o.json) console.error(`批次 ${state.batch}：${items.length} 条，同时跑 ${number(flags, "concurrency") ?? 2} 条，跑到${until === "plan" ? "脚本和报价" : "成片"}。进度存在 ${statePath(manifest)}`);
  await runBatch(items, state, batchApi, { concurrency: Math.max(1, number(flags, "concurrency") ?? 2), until, results, pollMs: 30_000,
    ...(maxCredits !== undefined ? { maxCredits } : {}), ...(maxTotal !== undefined ? { maxTotal } : {}),
    log: (line) => { if (!o.json) console.error(line); }, save: (s) => { saveState(manifest, s); writeSummary(); } });
  await readSpent().catch((error         ) => { if (!o.json) console.error(`没读到实际扣费：${(error         ).message}（稍后 groove batch status 再看）`); });
  const rows = writeSummary(), total = spentLine();
  print(o, { batch: state.batch, results, items: rows, credits: { charged: total.charged, held: total.held } }, () => [`批次 ${state.batch} 完成，结果在 ${results}（summary.csv）`,
    ...rows.map((r) => `${r.name}  ${r.outcome}  ${r.job}  已扣 ${r.charged_credits || 0}  ${r.reason}`), total.text].join("\n"));
}

async function handles(api        )                               {
  return new Map((await api.json          ("GET", "/api/accounts")).accounts.map((a) => [a.id, a.handle]));
}

async function accounts(api        , action                    , rest          , flags       , o     )                {
  if (action === "list") {
    const [d, brandList] = await Promise.all([api.json          ("GET", "/api/accounts"), api.json                                 ("GET", "/api/brands")]);
    const brand = text(flags, "brand");
    const own = d.accounts.filter((a) => !brand || !a.brandIds?.length || a.brandIds.includes(brand));
    const names = new Map(brandList.map((b) => [b.id, b.name ?? b.id]));
    return print(o, { ...d, accounts: own }, () => [
      ...(own.length ? own.map((a) => accountLine(a, d.room[a.id], names)) : ["还没有号：groove accounts buy 1 买一个"]),
      ...(d.orders.length ? ["", "买号的单：", ...d.orders.map(orderLine)] : []),
      ...(d.alerts.length ? ["", "告警：", ...d.alerts.map((x) => `${x.level}  @${d.accounts.find((a) => a.id === x.accountId)?.handle ?? x.accountId}  ${x.message}`)] : []),
      "", d.prices ? `价格：${d.prices[1]} 积分 / 个，${d.prices[4]} 积分 / 4 个` : "价格：按价目表收积分",
      ...(d.canBuy === false ? ["团队还没充值过，暂时不能买号：先到网站「积分」页充值"] : [])].join("\n"));
  }
  if (action === "show") {
    const id = need(rest[0], "账号 id");
    const a = await api.json                                                                                                
                                                                                          ("GET", `/api/accounts/${id}`);
    const self = new Map([[a.id, a.handle]]);
    return print(o, a, () => [accountLine(a, undefined, new Map()),
      ...(a.events.length ? ["", "历史：", ...a.events.slice(-10).map((e) => `${e.at.slice(0, 16).replace("T", " ")}  ${e.from && e.from !== e.to ? `${e.from} → ` : ""}${e.to}  ${e.reason}`)] : []),
      ...(a.tasks.filter((t) => t.input && "caption" in t.input).length ? ["", "帖子：", ...a.tasks.filter((t) => t.input && "caption" in t.input).slice(0, 10).map((t) => postLine(t, self))] : []),
      ...(a.alerts.length ? ["", "告警：", ...a.alerts.map((x) => `${x.level}  ${x.message}${x.closedAt ? "（已处理）" : ""}`)] : [])].join("\n"));
  }
  if (action === "buy") {
    const quantity = Number(need(rest[0], "数量（1 或 4）"));
    if (quantity !== 1 && quantity !== 4) throw new UsageError("一次买 1 个或 4 个");
    const d = await api.json          ("GET", "/api/accounts");
    const price = d.prices?.[quantity];
    if (d.canBuy === false) throw new Error("团队还没充值过，暂时不能买号：先到网站「积分」页充值");
    if (!bool(flags, "yes")) {
      return print(o, { quantity, credits: price ?? null, placed: false },
        () => `买 ${quantity} 个 TikTok 号要 ${price ?? "（价目表里的价格）"} 积分，从团队积分扣。确认就加 --yes：groove accounts buy ${quantity} --yes`);
    }
    const order = await api.json                                                                                                                        (
      "POST", "/api/accounts/orders", { platform: "tiktok", quantity, requestId: randomUUID() });
    return print(o, order, () => `已下单 ${order.id}：${order.quantity} 个，${order.charge?.credits ? `扣了 ${order.charge.credits} 积分，` : ""}已交付 ${order.delivered}/${order.quantity}${
      order.delivered < order.quantity ? "，其余的养好后（约 3–4 天）自动交付，groove accounts list 查看" : ""}`);
  }
  if (action === "cancel") {
    const id = need(rest[0], "订单 id");
    const order = await api.json                                                                     ("PATCH", `/api/accounts/orders/${id}`, { action: "cancel" });
    return print(o, order, () => `订单 ${order.id} 已取消：已交付的 ${order.delivered} 个留在团队，其余退回积分`);
  }
  throw new UsageError("accounts 的子命令：list / show / buy / cancel");
}

async function publish(api        , action                    , rest          , flags       , o     )                {
  if (action === "create") {
    const brandId = text(flags, "brand");
    if (!brandId) throw new UsageError("给 --brand <品牌id>（groove brands list 查看）");
    const file = text(flags, "file");
    const r = await schedule(api, file ? await teamId(api) : "", {
      brandId, ...(text(flags, "job") ? { jobId: text(flags, "job")  } : {}), ...(file ? { file: resolve(file) } : {}),
      ...(text(flags, "caption") !== undefined ? { caption: text(flags, "caption")  } : {}), hashtags: hashtagsOf(list(flags, "hashtag")),
      ...(text(flags, "brand-tag") ? { brandTag: text(flags, "brand-tag") .replace(/^#/u, "") } : {}),
      ...(number(flags, "accounts") !== undefined ? { accounts: number(flags, "accounts")  } : {}), accountIds: list(flags, "account"),
      ...(exactTimes(list(flags, "at")) ? { at: exactTimes(list(flags, "at"))  } : {}), autoCaption: bool(flags, "auto-caption"),
    }, (line) => { if (!o.json) console.error(line); });
    const names = await handles(api);
    const waiting = r.tasks.some((t) => t.status === "awaiting_approval");
    return print(o, r, () => [`文案：${r.caption} ${r.hashtags.map((h) => `#${h}`).join(" ")}`,
      ...r.tasks.map((t) => postLine(t, names)),
      ...(r.missing ? [`有 ${r.missing} 个号没排上：能发的号不够，或这条视频已经在这些号上发过`] : []),
      ...(!r.tasks.length ? ["一条也没排上：groove accounts list 看看号能不能发"] : []),
      ...(waiting ? ["团队开了发布前确认：groove publish approve <帖子id> 确认后才会发"] : [])].join("\n"));
  }
  if (action === "list") {
    const since = sinceOf(text(flags, "since") ?? "30d") , statuses = list(flags, "status").flatMap((s) => s.split(",")).filter(Boolean);
    const [posts, names] = await Promise.all([api.json        ("GET", "/api/accounts/publish"), handles(api)]);
    const shown = posts.filter((p) => (p.scheduleAt >= since || p.createdAt >= since) && (!statuses.length || statuses.includes(p.status)))
      .sort((a, b) => b.scheduleAt.localeCompare(a.scheduleAt));
    return print(o, shown, () => shown.map((p) => postLine(p, names)).join("\n") || "没有帖子");
  }
  if (action === "plan") {
    const p = await api.json      ("GET", "/api/accounts/plan");
    return print(o, p, () => [`每个号每天最多 ${p.perAccountDaily} 条，两条至少隔 ${p.minGapHours} 小时`,
      `发布时段（号所在地时间）：${p.windows.map(([a, b]) => `${a}:00–${b}:00`).join("、")}`,
      p.approval ? "发布前要团队确认（groove publish approve）" : "排好就发，不用确认", "改规则请到网站「分发」页"].join("\n"));
  }
  const id = need(rest[0], "帖子 id");
  const one = async () => {
    const p = (await api.json        ("GET", "/api/accounts/publish")).find((x) => x.id === id);
    if (!p) throw new Error(`找不到帖子 ${id}（只列最近 30 天和已排期的）`);
    return p;
  };
  if (action === "show") {
    let p = await one();
    if (bool(flags, "wait")) {
      let delay = 15_000, last = "";
      while (!POST_DONE.has(p.status)) {
        if (p.status !== last && !o.json) console.error(`帖子 ${id}：${postState(p.status)}，排在 ${p.scheduleAt.replace("T", " ").slice(0, 16)} UTC`);
        last = p.status;
        await new Promise((r) => setTimeout(r, delay));
        delay = Math.min(120_000, Math.round(delay * 1.5));
        p = await one();
      }
    }
    const names = o.json ? new Map                () : await handles(api);
    return print(o, p, () => postLine(p, names));
  }
  if (action === "approve") {
    const hashtags = hashtagsOf(list(flags, "hashtag"));
    const p = await api.json      ("PATCH", `/api/accounts/tasks/${id}`, { action: "approve",
      ...(text(flags, "caption") !== undefined ? { caption: text(flags, "caption") } : {}), ...(hashtags.length ? { hashtags } : {}) });
    return print(o, p, () => `已确认：${postState(p.status)}，排在 ${p.scheduleAt.replace("T", " ").slice(0, 16)} UTC`);
  }
  if (action === "cancel") {
    const p = await api.json      ("PATCH", `/api/accounts/tasks/${id}`, { action: "cancel" });
    return print(o, p, () => `帖子 ${p.id}：${postState(p.status)}`);
  }
  throw new UsageError("publish 的子命令：create / list / show / approve / cancel / plan");
}

function need(value                    , what        )         {
  if (!value) throw new UsageError(`缺少${what}。运行 groove help 查看用法`);
  return value;
}

main(process.argv.slice(2)).catch((error         ) => {
  const usage = error instanceof UsageError;
  console.error(`错误：${(error         ).message}`);
  process.exit(usage ? 2 : 1);
});
