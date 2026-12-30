import { basename } from "node:path";

                                          
import { uploadName } from "./client.js";

                                                                               
                                                                                                                      
                      
     
                                                                                                                     
                                                                                                              
     
                                                  
                                     
                                                                                                
                                                                                                
                                                                                                                                           
                          
                                                                  
  

export const ASPECTS = ["look", "camera", "pacing", "story", "sound"]         ;
const ASPECT_WORDS                                           = { 画面风格: "look", 运镜和动作: "camera", 运镜: "camera", 节奏和剪辑: "pacing", 节奏: "pacing", 内容和情节: "story", 内容: "story", 音乐和声音: "sound", 声音: "sound" };

export function parseSegment(value                    )                                            {
  if (!value) return undefined;
  const m = /^\s*(\d+(?:\.\d+)?)?\s*(?:-|–|~|到)\s*(\d+(?:\.\d+)?)?\s*$/u.exec(value) ?? /^\s*(\d+(?:\.\d+)?)\s*$/u.exec(value);
  if (!m || (m[1] === undefined && m[2] === undefined)) throw new Error(`片段「${value}」看不懂：写秒数，如 3-8`);
  const from = m[1] === undefined ? 0 : Number(m[1]), to = m[2] === undefined ? undefined : Number(m[2]);
  if (to !== undefined && to <= from) throw new Error(`片段「${value}」的结束时间要晚于开始时间`);
  return { from, ...(to === undefined ? {} : { to }) };
}

export function parseAspects(values                   )           {
  const out = values.flatMap((v) => v.split(/[,，、]/u)).map((v) => v.trim()).filter(Boolean).map((v) => {
    const key = (ASPECTS                     ).includes(v) ? v : ASPECT_WORDS[v];
    if (!key) throw new Error(`借鉴的方面「${v}」不认识：可选 ${ASPECTS.join(" / ")}`);
    return key;
  });
  return [...new Set(out)];
}

export function remakeBrief(r        )         {
  const avatars = (r.assets ?? []).filter((a) => a.role === "avatar").length;
  return [
    r.sellingPoints?.length && r.useBrand ? `重点卖点：${r.sellingPoints.join("；")}` : "",
    avatars ? `人物：${avatars > 1 ? "用客户上传的人物形象出镜，每张形象的说明写了这是谁、在视频里演什么" : "用客户上传的人物形象出镜，每个出镜镜头都是这个人"}` : "",
    r.language ? `台词语言：${r.language}` : "", r.duration ? `时长：${r.duration}` : "", r.style ? `风格：${r.style}` : "",
    r.note?.trim() ? `补充要求：${r.note.trim()}` : "",
  ].filter(Boolean).join("\n");
}

export function assetPath(teamId        , role      , file        )         {
  const folder = role === "avatar" || role === "product" || role === "screen" ? `${role}/` : "";
  return `footage/${teamId}/${folder}${uploadName(basename(file))}`;
}

export const ASSET_LIMITS                                 = { avatar: 4, product: 6, footage: 12, screen: 8, inspiration: 4 };
export const MAX_ASSETS = 12;
const ROLE_WORDS                                                    = { avatar: ["人物形象", "张"], product: ["产品图", "张"], footage: ["素材", "个"], screen: ["产品界面", "张"], inspiration: ["参考视频", "个"] };

export function checkAssetCounts(assets                  )       {
  for (const role of Object.keys(ASSET_LIMITS)          ) {
    const n = assets.filter((a) => a.role === role).length, max = ASSET_LIMITS[role], [name, unit] = ROLE_WORDS[role];
    if (n > max) throw new Error(`${name}最多 ${max} ${unit}，现在给了 ${n} ${unit}，请去掉 ${n - max} ${unit}（还没有上传）`);
  }
  if (assets.length > MAX_ASSETS) throw new Error(`一次最多 ${MAX_ASSETS} 个素材，现在给了 ${assets.length} 个，请去掉 ${assets.length - MAX_ASSETS} 个（还没有上传）`);
}

export async function uploadAssets(api        , teamId        , assets                  )                                     {
  checkAssetCounts(assets);
  const out                            = [];
  for (const a of assets) {
    let got                                    ;
    if (a.link) {
      if (a.role !== "footage" && a.role !== "inspiration") throw new Error("只有视频素材可以用链接");
      got = await api.json                                    ("POST", "/api/footage/link", { url: a.link });
    } else if (a.file) {
      got = { name: basename(a.file), pathname: (await api.upload(assetPath(teamId, a.role, a.file), a.file)).pathname };
    } else throw new Error("素材需要 file 或 link");
    const segment = parseSegment(a.segment);
    out.push({ name: got.name, pathname: got.pathname, role: a.role, ...(a.note ? { note: a.note } : {}), ...(segment ? { segment } : {}),
      ...(a.role === "inspiration" && a.aspects?.length ? { aspects: parseAspects(a.aspects) } : {}), ...(a.link ? { link: a.link } : {}) });
  }
  return out;
}

function options(r        )                          {
  return {
    ...(r.model ? { model: r.model } : {}), ...(r.station ? { station: r.station } : {}), ...(r.director ? { director: r.director } : {}), ...(r.resolution ? { resolution: r.resolution } : {}),
    ...(r.keyframes ? { keyframes: true } : {}), ...(r.avatarRights ? { avatarRights: true } : {}), ...(r.keepUploads === false ? { keepUploads: false } : {}),
    ...(typeof r.videoAnalysis === "boolean" ? { videoAnalysis: r.videoAnalysis } : {}),
  };
}

export async function createRemake   (api        , teamId        , r        )             {
  const given = [r.url, r.file, r.candidate].filter(Boolean).length;
  if (given > 1) throw new Error("参考视频要且只能给一个：--url、--file 或 --candidate");
  const compose = !given;
  if (compose && !(r.assets ?? []).some((a) => a.role === "inspiration")) {
    throw new Error("给参考视频 --url、--file 或 --candidate；不设主参考（多视频编排）时至少给一个借鉴的 --reference");
  }
  if ((r.assets ?? []).some((a) => a.role === "avatar") && !r.avatarRights) {
    throw new Error("上传了人物形象，需要加 --avatar-rights 确认：我确认有权使用此人物形象（本人，或已获得本人授权），并对其使用负责");
  }
  const footage = await uploadAssets(api, teamId, r.assets ?? []);
  const brief = remakeBrief(r);
  if (r.candidate) {
    const [discoveryId, candidateId] = r.candidate.split(":");
    if (!discoveryId || !candidateId) throw new Error("--candidate 的格式是 <找爆款批次 id>:<视频 id>");
    return api.json   ("POST", `/api/discoveries/${discoveryId}/start`, { candidateId, extra: brief, footage, ...options(r) });
  }
  const input = compose ? { compose: true } : r.file
    ? { upload: { name: basename(r.file), pathname: (await api.upload(`uploads/${teamId}/${uploadName(basename(r.file))}`, r.file)).pathname } }
    : { url: r.url };
  return api.json   ("POST", "/api/jobs", { brief, ...input, footage, ...options(r),
    ...(r.brand ? { brandId: r.brand, ...(r.useBrand ? {} : { useBrand: false, brandPhotos: [] }) } : {}) });
}
