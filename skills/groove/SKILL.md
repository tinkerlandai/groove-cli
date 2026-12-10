---
name: groove
description: Make short-video remakes with Groove (groove.work) from the terminal through the `groove` CLI — set up a brand, find trending videos (找爆款), remake a reference video (script → quote → production → download), answer the director's questions, revise scripts or finished videos, check credits and spending, buy TikTok accounts and publish videos to them, and run batches for capability evaluation. Use when the user asks to remake/复刻 a video with Groove, run Groove from the command line, publish/发布 a video to TikTok through Groove, or evaluate Groove on many videos.
---

# Groove CLI

The `groove` command drives the Groove website's API (https://groove.work) with a team's **API 密钥**. Everything it
does costs the team's credits exactly like the website. Run commands with `--json` when you need to read the result;
relay Chinese messages to the user as they are.

## Before anything

1. Check it is installed: `groove version`. If not, install it (Node.js 22 or newer):
   `npm i -g github:tinkerlandai/groove-cli`. If `groove` says it is too old (426), run the same install again.
2. Check sign-in: `groove whoami`. If it says 还没有登录, ask the user for an API key from https://groove.work/developers
   (API 与命令行; only a team owner can make one; keys start with `gk_live_`). If the user already gave a key in their
   message, use that one without asking again. Then `groove login --env prod --key <key>`.
   Never print a key back, never write it into a file, and never commit it. (`--env dev` and `gk_dev_` keys are for
   Groove's own test site, dev.groove.work.)
3. `groove whoami` also shows the key's 积分上限 (credit cap), what it has used and what is left. `groove credits` shows
   the team's credits; `groove usage --since 7d` what they were spent on.

## The flow

1. **Brand** (optional; only for remakes that should carry a brand, or for 找爆款):
   `groove brands create --site https://brand.com` then `groove brands show <brandId> --wait` (or `--describe "…"`
   with no site), `groove brands list`, `groove brands photo <brandId> a.jpg b.jpg` to add product photos.
2. **找爆款** (optional): `groove discover start <brandId>` then `groove discover show <discoveryId> --wait` (3–6 min).
   Each pick prints a ref `<discoveryId>:<candidateId>` usable as `--candidate`.
3. **Remake**: `groove jobs create` with one of `--url`, `--file`, `--candidate` (the video to remake), plus options
   mirroring the website form — see `references/commands.md`. With several videos and none to remake as a whole, give
   none of the three and only `--reference`s (多视频编排): each with `--segment`, `--aspects` and `--ref-note` saying
   what it lends. Someone else's video is always `--use borrow` (it is studied, never shown); `--use cut` puts the clip
   itself into the video and is only for the user's own footage. Add `--wait` to wait for the script. A remake in a brand leaves the brand
   out unless `--use-brand` is given.
4. **Director's questions**: a job in `plan_question` waits for answers. Show the user the questions from
   `groove jobs show <id>` and relay their answers: `groove jobs answer <id> --answer q1="…" [--note …] [--product x.jpg]`,
   or `--skip` to let the director decide. Do not invent answers for the user in a one-off job.
5. **Script and quote**: at `plan_ready`, `groove jobs download <id> --files PLAN.md,quote.json` and `groove jobs quote <id>`.
   Tell the user the estimate (预计约 X 积分，多退少补) before approving: it is an estimate, settled on actual use, not a
   ceiling.
   To make the same script on another video model, `groove jobs model <id> <model>` (free; the script stays, the
   quote and estimate follow the new model; a script that model cannot take is refused and stays as it was).
6. **Approve**: `groove jobs approve <id> --max-credits <the user's cap> [--model <model>]`. It counts the step at its estimate × 1.5 (room
   for 多退少补) and refuses when that is over the cap; say so when it refuses, and never raise the cap without the user.
   Only approve after the user agreed to that spend, or under a cap the user gave for this task. The final charge can
   differ from the estimate (多退少补); `groove jobs show <id>` prints what was actually charged.
   A job or batch that fails as a whole (no video delivered, a 找爆款 batch that did not finish) is not charged: what it
   held goes back, a failed video job's production is returned; its plan stays charged, and rerunning the job
   (`groove jobs rerun <id>`) writes the plan free. Retries inside a job that delivers are charged.
7. **Wait and download**: `groove jobs show <id> --wait --until delivered`, then `groove jobs download <id> --to <dir>`
   (final.mp4, PLAN.md, quote.json, poster.jpg).
8. **Changes**: `groove jobs revise <id> "怎么改脚本"` before approval; `groove jobs edit <id> "成片怎么改"` after delivery.
   Both cost credits; say so first.

## Publishing

To post a delivered remake (or the user's own video) to TikTok: `groove accounts list` (needs accounts that can post; if
there are none, say so — buying costs 300 credits each and needs the user's go-ahead: run `groove accounts buy 1` without
`--yes` first and show the price), then `groove publish create --brand <id> --job <jobId> --auto-caption` (or the user's
own `--caption` and 3–5 `--hashtag`). Each post that goes out costs 10 credits; say so before scheduling many. If posts
come back awaiting_approval, show the caption and approve only when the user agrees (`groove publish approve <id>`).
`groove publish show <id> --wait` waits until it is out and prints the link. Commands: `references/commands.md`.

## Batch evaluation

For evaluating Groove on many references, write a manifest and use `groove batch run` — see `references/batch.md` for the
format, flags and result files. Rules:

- Start with `--until plan` (scripts and quotes only) unless the user asked for finished videos.
- `--until delivered` requires `--max-credits` (per job) and should have `--max-total` (whole batch). Use the caps the user
  gave; if they gave none, propose numbers from a `--until plan` run's quotes and wait for their agreement. Never raise a
  cap on your own.
- The key's own 积分上限 and rate limits apply too: the CLI waits and retries by itself when the site says to slow down.
- The run is resumable: rerunning the same command continues from `<manifest>.state.json`.
- Report from `summary.csv`: counts per outcome, jobs needing approval or answers (with reasons), quote and charged credits
  (`charged_credits`, `held_credits`; `groove usage --batch <manifest>` for the batch total), minutes to script and to
  delivery, the version (`version` column), and where each job's files are.

## Errors

- 401 / 密钥无效: the key was revoked, is for the other site, or its maker left the team — ask for a new key.
- 402 积分上限 / 积分不足: the key's cap or the team's credits would be passed — tell the user; do not retry. Only the team
  owner can make a key with a higher cap (the API 与命令行 page, /developers) or add credits.
- 403 API 密钥不能用于这个操作: that action is website-only (keys, buying credits, the team, changing accounts or the publishing rules).
- 403 团队充值过才能买号: tell the user as it is; buying needs a top-up first.
- Publishing counts toward the key's 积分上限: the fees of posts it scheduled (charged or still due), accounts it bought and captions;
  a 402 on `publish create` or `accounts buy` means the key's cap is reached.
- 426: the CLI is too old — reinstall it (step 1), then rerun.
- 429: the key's rate limit (new jobs per minute/hour, jobs running at once). The CLI already waits and retries a few
  times; if it still fails, wait for running jobs to finish and rerun (a batch resumes).
