# Batch evaluation

`groove batch run <manifest> [--concurrency 2] [--until plan|delivered] [--max-credits N] [--max-total N] [--results dir] [--batch label]`

- `--until plan` (default): each job runs to its script and quote; nothing is approved.
- `--until delivered`: each quote counts at its estimate × 1.5 (jobs settle 多退少补, so they may end above the
  estimate). Quotes whose count is ≤ `--max-credits` are approved while the batch's counted total stays ≤ `--max-total`;
  others stay at 待确认 as `needs_approval`. Once the total is reached, no new jobs are submitted (`skipped`). Required:
  `--max-credits`. What was really charged is in `charged_credits` and `groove usage --batch <manifest>`.
- Progress: `<manifest>.state.json` next to the manifest. Rerun the same command to resume; finished items are skipped,
  started jobs are followed, nothing is created twice. `groove batch status <manifest>` rewrites the summary.
- Every job is tagged on the server with the batch label (`--batch`, default `<manifest>-<time>`).

## Manifest

JSON (array or `{ "items": [...] }`), JSON Lines, CSV (header row; list fields separated by `;`), or YAML (a list of maps):

```yaml
- name: tiktok-01                  # optional; becomes the results folder (default item-001…)
  url: https://www.tiktok.com/@a/video/1
  language: 中文
  duration: 15 秒以内
  model: seedance-2
  director: sonnet
- name: own-file
  file: videos/ref.mp4             # paths are relative to the manifest
  product: [p1.jpg, p2.jpg]
  reference:
    - link: https://www.douyin.com/video/2
      segment: 3-8
      aspects: camera,pacing
      use: borrow                  # or cut
- name: from-discovery
  candidate: d-abc:tiktok_123
  brand: product-5c7d…             # with useBrand: true to put the brand in
```

Fields: `url` | `file` | `candidate` (at most one; none is 多视频编排, which needs a `reference` to borrow from), `name`, `brand`, `useBrand`, `note`, `sellingPoints`, `language`,
`duration`, `style`, `model`, `director`, `resolution`, `keyframes`, `avatar`, `avatarRights`, `product`, `screen`,
`footage`, `reference`.

## Results

`<results>/summary.csv` and `summary.json`, one row per item:
`name, input, job, state, outcome (done | needs_approval | needs_answer | failed | skipped | running), reason, version,
commit, rules, snapshot, director, video_models, quote_credits, approved, plan_minutes, total_minutes, outputs, error`.
Each item's files are in `<results>/<name>/`: `PLAN.md`, `ANALYSIS.md` (the director's reading of the reference) and `quote.json`, plus `final.mp4` and `poster.jpg` once delivered.
`version` is the site version the job's latest phase ran on, for comparing releases; `commit`, `rules` (the director
rules' hash), `snapshot` (the Skill snapshot), `director` and `video_models` are that phase's fingerprint, so two runs of
the same version with different rules, Skill or models are told apart. `groove jobs show <id>` lists every phase's.
