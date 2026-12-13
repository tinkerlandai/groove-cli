# groove commands

All commands take `--env dev|prod` (default: the last login) and `--json`. Exit code 0 ok, 1 error, 2 wrong usage.

## Sign-in
- `groove version` — this CLI's version
- `groove login --env prod [--key gk_live_…]` — key from https://groove.work → 团队 → API 密钥. Saved to `~/.config/groove/config.json` (mode 0600).
  Or set `GROOVE_ENV` and `GROOVE_API_KEY` (CI).
- `groove whoami` — account, team, site version and what a job started now runs on (commit, rules' hash, Skill snapshot),
  and the key's 积分上限 / used / left
- `groove releases [--limit N]` — the site's releases, newest first: version, commit and when it went live (UTC); `*` marks
  the one the site runs now. Each job's version is in `groove jobs show`.
- `groove credits` — available, held (frozen for running work) and the next expiry
- `groove usage [--since 7d] [--job <id>] [--batch <manifest>] [--detail] [--limit N]` — what was spent, summed per job /
  找爆款 batch / brand with its stages (写脚本, 生成视频, 修改成片, 初筛, 精判…); `--detail` lists every record. Ends with the
  total charged and still held. `groove jobs show <id>` also prints the job's charged and held credits per stage.

## Brands
- `groove brands list`
- `groove brands create --site <url> [--note "…"] [--wait]` or `--describe "brand without a site"`
- `groove brands show <brandId> [--wait]`
- `groove brands photo <brandId> <image>…` — adds product photos to the brand library

## 找爆款
- `groove discover start <brandId> [--min-views N] [--days N] [--market cn|global]`
- `groove discover list <brandId>`
- `groove discover show <discoveryId> [--wait]` — picks with `ref` = `<discoveryId>:<candidateId>`

## Jobs
`groove jobs create` — at most one reference to remake (主参考):
- `--url <link>` (TikTok, Instagram, YouTube, X, 抖音, 快手, 小红书, B站, 微博, 西瓜视频; share links and the apps' share text work too), `--file <video>` (uploaded), or `--candidate <discoveryId>:<candidateId>`
- none of them: 多视频编排 — no video's structure is copied; the director arranges a new video (15–30 s, 9:16 unless the note says otherwise) from what each `--reference` lends. Needs at least one `--reference` with `--use borrow`

Options (same as the website's 原片复刻 form):
- `--brand <brandId>` remake inside a brand; `--use-brand` to put the brand in (its product photos and `--selling-point "…"` come along)
- `--note "…"` 补充要求; `--language 中文`; `--duration "15 秒以内"`; `--style "…"`
- `--model seedance-2-mini | seedance-2-fast | seedance-2 | seedance-2.5-flash | seedance-2.5 | minimax-h3 | happywan-prime | happywan` (生成模型). Without `--model`: `happywan` (`seedance-2-mini` while HappyWan isn't offered)
  - `happywan-prime` / `happywan`: Alibaba's HappyWan (Prime is the faster tier). 480p, 720p or 1080p; priced per second at
    the resolution (CNY 0.45 / 0.9 / 1.8 for Prime, 0.3 / 0.6 / 1.2 for HappyWan, plus the usual markup). HappyWan itself
    renders up to 45 s in one generation, but in Groove one take is at most 30 s (its takes are written as Seedance 2.5
    takes): a longer video is made of several takes. Several scenes or fast cuts in one take come out soft; the director
    splits them into separate takes, which costs the same per second. A real person's photo works as a reference image
    (`--avatar`), with no registration.
- `--director sonnet | opus | haiku | gemini-…` (脚本模型); `--resolution 480p|720p|1080p`; `--keyframes` (关键帧预览)
- `--avatar <image>` 人物形象 (needs `--avatar-rights`: 我确认有权使用此人物形象); `--product <image>`…; `--screen <image>`… 产品界面; `--footage <video|image>`… 剪进成片的素材
- `--reference <video file or link>`… 其他视频, each followed by its own `--segment 3-8`, `--aspects camera,pacing` (look, camera, pacing, story, sound) `--use borrow|cut` (借鉴 / 剪进成片) and `--ref-note "…"` (说明), matched by position
- `--wait` waits for the script (or the director's questions)

Then:
- `groove jobs list [--limit N]`
- `groove jobs show <id> [--wait [--until plan|delivered]]` — state, and each phase's version and fingerprint (commit, rules, Skill snapshot, director, video models)
- `groove jobs quote <id>` — 预计约 X 积分（多退少补）: an estimate, settled on actual use
- `groove jobs approve <id> --max-credits N [--note "…"]` — counts the step at its estimate × 1.5 (room for 多退少补)
  and refuses when that is over N
- `groove jobs answer <id> [--answer <questionId>=<text>]… [--note "…"] [--product|--screen|--footage <file>]… [--skip]`
- `groove jobs revise <id> "<instruction>" [files]` — new script version (before approval)
- `groove jobs edit <id> "<instruction>" [files]` — new video version (after delivery)
- `groove jobs download <id> [--to dir] [--files final.mp4,PLAN.md,ANALYSIS.md,quote.json,poster.jpg]` — ANALYSIS.md is the director's reading of
  the reference (shots, speech, music), for evaluation

## Accounts and publishing (CLI 1.3)
TikTok accounts are warmed up by Groove on cloud phones and delivered to the team. Only a team that has topped up credits
may buy them (403 otherwise). What a key schedules, buys and has captioned counts toward its 积分上限 (402 once it would pass it). Every post Groove sends costs the publish fee
(10 credits by default, the pricebook's `fixed.publish`), charged only once it is out.

- `groove accounts list [--brand <id>]` — accounts (status, whether each can post now, brands, today's posts/limit), orders, prices
- `groove accounts show <accountId>` — history, recent posts, alerts
- `groove accounts buy 1|4 [--yes]` — without `--yes` only prints the price (300 / 1000 credits by default); with it, orders and charges
- `groove accounts cancel <orderId>` — undelivered accounts' credits go back
- `groove publish create --brand <id> (--job <jobId> | --file <video>) [--caption "…"] [--hashtag x]… [--brand-tag x] [--auto-caption]
  [--accounts 1-3 | --account <accountId>…] [--at <accountId>=<time>]…` — schedules one video on up to 3 accounts. Captions:
  no links, no @, at most 2 emoji, 3–5 hashtags (no #fyp/#viral), the brand tag exactly once. `--auto-caption` has the site write them.
- `groove publish list [--since 30d] [--status a,b]` / `groove publish show <postId> [--wait]` — status, link, latest views
- `groove publish approve <postId> [--caption …] [--hashtag …]` — when the team's rules ask for approval (status awaiting_approval)
- `groove publish cancel <postId>` · `groove publish plan` — the team's rules (change them on the website)

Post states: awaiting_approval → queued → running → succeeded (or failed / needs_intervention, which Groove's ops settle).
no_account: no account could take it (buy one; it is placed once one can). awaiting_credits: paused until the team tops up.

## States
queued → starting → planning → (plan_question ↔ answers) → plan_ready → (approve) → queued_produce → starting_produce →
producing → finalizing → delivered. Also blocked (production stopped; see `error`) and failed.

