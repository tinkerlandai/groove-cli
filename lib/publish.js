import { basename } from "node:path";

import { UsageError } from "./args.js";
                                          
import { uploadName } from "./client.js";


                                                                                                                                               
                                                                                                                                        
                                                                                                                        
                                                                          
                                                                                                                                    
                                                                                                                                     
                                                                                                                              
                                                                                                                 
                                                                                                                                              
                                                                                                                              
                                                                                                                         
                                                                                                                                             

const ACCOUNT_NAMES                         = { warming: "养号中", active: "可用", throttled: "限流", banned: "封禁", retired: "停用" };
const POST_NAMES                         = { awaiting_approval: "等你确认", queued: "已排期", running: "发布中", succeeded: "已发布", failed: "失败",
  needs_intervention: "结果待核实", no_account: "缺号（没有能发的号）", awaiting_credits: "积分不足，暂停", cancelled: "已取消" };
const ORDER_NAMES                         = { awaiting_payment: "待付款", open: "待交付", fulfilled: "已交付", cancelled: "已取消" };
export const POST_DONE = new Set(["succeeded", "failed", "cancelled", "needs_intervention"]);

const named = (names                        , s        ) => `${names[s] ?? s}（${s}）`;
export const postState = (s        ) => named(POST_NAMES, s);
const when = (iso                    ) => (iso ? iso.replace("T", " ").slice(0, 16) + " UTC" : "—");

export const publishPath = (teamId        , file        ) => `uploads/${teamId}/publish/${uploadName(basename(file))}`;

export function exactTimes(values                   )                                     {
  if (!values.length) return undefined;
  const out                         = {};
  for (const v of values) {
    const i = v.indexOf("=");
    const id = v.slice(0, i).trim(), at = Date.parse(v.slice(i + 1).trim());
    if (i < 1 || Number.isNaN(at)) throw new UsageError(`看不懂 --at ${v}：写成 <账号id>=<时间>，如 --at 3f2c…=2026-12-12T19:30:00+08:00`);
    out[id] = new Date(at).toISOString();
  }
  return out;
}

export const hashtagsOf = (values                   ) => values.flatMap((v) => v.split(/[,，\s]+/u)).map((h) => h.replace(/^#/u, "").trim()).filter(Boolean);

                              
                                                                                                          
                                                                                              
  

export async function schedule(api        , teamId        , r                , log                         = () => {}) 
                                                                                                      {
  if (!!r.jobId === !!r.file) throw new UsageError("视频要且只能给一个：--job <任务id>（交付的复刻）或 --file <本地视频>");
  if (r.accounts !== undefined && (!Number.isInteger(r.accounts) || r.accounts < 1 || r.accounts > 3)) throw new UsageError("--accounts 是 1 到 3");
  let upload                                            ;
  if (r.file) {
    log(`上传 ${basename(r.file)}…`);
    upload = { path: (await api.upload(publishPath(teamId, r.file), r.file)).pathname, name: basename(r.file) };
  }
  let caption = r.caption, hashtags = r.hashtags, brandTag = r.brandTag;
  if (r.autoCaption && (caption === undefined || !hashtags.length)) {
    log("用品牌资料写文案…");
    const id = r.jobId ?? "u:1";
    const d = await api.json                                                                                                                  ("POST", "/api/accounts/caption",
      { brandId: r.brandId, jobIds: r.jobId ? [r.jobId] : [], ...(upload ? { uploads: [{ id, path: upload.path, name: upload.name }] } : {}) });
    const draft = d.drafts[id];
    if (!draft) throw new Error("没写出文案：用 --caption 和 --hashtag 自己写");
    caption ??= draft.caption;
    if (!hashtags.length) hashtags = draft.hashtags;
    brandTag ??= d.brandTag ?? undefined;
  }
  if (caption === undefined) throw new UsageError("给 --caption \"…\" 和 3–5 个 --hashtag，或加 --auto-caption 让 Groove 按品牌写");
  const accounts = r.accountIds.length ? (r.accounts ?? r.accountIds.length) : r.at ? Object.keys(r.at).length : (r.accounts ?? 1);
  const placed = await api.json                                    ("POST", "/api/accounts/publish", {
    brandId: r.brandId, platform: "tiktok", ...(r.jobId ? { jobId: r.jobId } : { upload }), caption, hashtags,
    ...(brandTag ? { brandTag } : {}), accounts, ...(r.accountIds.length ? { accountIds: r.accountIds } : {}), ...(r.at ? { at: r.at } : {}) });
  return { ...placed, caption, hashtags, ...(brandTag ? { brandTag } : {}) };
}

export function postLine(p      , handles                             )         {
  const m = p.result?.metrics?.at(-1);
  const video = p.input.video?.kind === "job" ? `任务 ${p.input.video.jobId}` : p.input.video?.name ?? "";
  return [`${p.id}  ${postState(p.status)}  @${handles.get(p.accountId) ?? p.accountId}  ${when(p.result?.publishedAt ?? p.scheduleAt)}  ${video}`,
    ...(p.result?.postUrl ? [`   ${p.result.postUrl}`] : []),
    ...(m ? [`   ${m.views} 播放${m.likes !== undefined ? ` · ${m.likes} 赞` : ""}${m.comments !== undefined ? ` · ${m.comments} 评论` : ""}${m.shares !== undefined ? ` · ${m.shares} 转发` : ""}（${when(m.at)}）`] : []),
    ...(p.error ? [`   ${p.error}`] : [])].join("\n");
}

export function accountLine(a         , room                  , brands                             )         {
  const serves = a.brandIds?.length ? a.brandIds.map((b) => brands.get(b) ?? b).join("、") : "所有品牌";
  return [`${a.id}  @${a.handle}  ${named(ACCOUNT_NAMES, a.status)}${a.free ? "  免费" : ""}${a.managedBy === "owner" ? "  自己管" : ""}`,
    `   ${a.notPostable ? `现在不能发：${a.notPostable}` : "能发"} · 服务：${serves}${room ? ` · 今天（${room.tz}）已排 ${room.used}/${room.limit}` : ""}`].join("\n");
}

export const orderLine = (o       ) => `${o.id}  ${o.quantity} 个${o.free ? "（免费）" : ""}  ${named(ORDER_NAMES, o.status)}  已交付 ${o.delivered}/${o.quantity}${
  o.charge?.credits ? `  ${o.charge.credits} 积分${o.charge.refundCredits ? `（已退 ${o.charge.refundCredits}）` : ""}` : ""}  ${when(o.createdAt)}`;
