
                                              

                                                                                                              

const text = (zh        , en        )       => ({ "zh-Hans": zh, en });
const JOB                       = {
  plan: text("视频制作 · 写脚本", "Video · Script"),
  produce: text("视频制作 · 生成视频", "Video · Production"),
  edit: text("视频制作 · 修改成片", "Video · Edit"),
};
const BRAND                       = {
  regenerate: text("品牌分析 · 重新生成搜索词", "Brand · Regenerate keywords"),
  expand: text("品牌分析 · AI 扩展搜索词", "Brand · Expand keywords"),
  probe: text("品牌分析 · 试搜搜索词", "Brand · Test-search keywords"),
};
const DISCOVERY                       = {
  screen: text("找爆款 · 初筛视频", "Discover · Screening"),
  judge: text("找爆款 · 精判视频", "Discover · Judging"),
};

export function usageOf(operation        )        {
  if (operation.startsWith("run:")) return usageOf(operation.slice("run:".length));
  const [kind, id = "", ...rest] = operation.split(":");
  if (kind === "job") {
    const resumed = rest[0] === "produce" && (Number(rest[1]) > 0 || rest.some((p) => p.startsWith("retry")));
    return { stage: resumed ? text("视频制作 · 生成视频（续跑）", "Video · Production (resumed)") : JOB[rest[0] ?? ""] ?? text("视频制作", "Video production"), jobId: id };
  }
  if (kind === "discovery") {
    const at = rest.findIndex((p) => p in DISCOVERY), candidate = at < 0 ? undefined : rest[at + 1];
    return { stage: DISCOVERY[rest[at] ?? ""] ?? text("找爆款", "Discover"), discoveryId: id, ...(candidate ? { videoId: sourceId(candidate) } : {}) };
  }
  if (kind === "brand") return { stage: BRAND[rest[0] ?? ""] ?? text("品牌分析", "Brand analysis"), brandId: id };
  return { stage: text("其他", "Other") };
}

const sourceId = (candidateId        ) => candidateId.replace(/^[a-z_]+_(?=[\w-]+$)/u, "");

export function taskOf(operation        )         {
  const op = operation.replace(/^run:/u, ""), p = op.split(":");
  if (p[0] === "job" || p[0] === "discovery") return `${p[0]}:${p[1] ?? ""}`;
  if (p[0] === "brand") return p.slice(0, ["probe", "expand", "regenerate"].includes(p[2] ?? "") ? 4 : 3).join(":");
  if (p[0] === "caption") return p.slice(0, 3).join(":");
  return op;
}

export function taskUsage(task        )        {
  const [kind, id = "", run = ""] = task.split(":");
  if (kind === "job") return { stage: text("视频制作", "Video production"), jobId: id };
  if (kind === "discovery") return { stage: text("找爆款", "Discover"), discoveryId: id };
  if (kind === "brand") return { stage: BRAND[run] ?? text("品牌分析", "Brand analysis"), brandId: id };
  if (kind === "caption") return { stage: text("发布 · 写文案", "Post · Caption"), brandId: id };
  return { stage: text("其他", "Other") };
}
