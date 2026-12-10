# groove —— Groove 命令行

用命令行调用 [Groove](https://groove.work) 的复刻能力：建品牌、找爆款、复刻视频（脚本 → 报价 → 制作 → 下载）、回答导演提问、改脚本或改成片、查积分和花费，以及批量评测。

它只调用 groove.work 的公开接口，用团队的 **API 密钥** 登录。本机不保存任何服务器密钥。

## 安装

需要 Node.js 22 或更新版本。

```bash
npm i -g github:tinkerlandai/groove-cli
groove version
```

以后会发布到 npm（`npm i -g @groove-work/cli`）。

## 登录

1. 打开 https://groove.work →「团队」→「API 密钥」，生成一个密钥。只有团队所有者能生成，密钥只显示一次，以 `gk_live_` 开头。生成时可以设置积分上限：每一步开始前，按这一步的预估 × 1.5 判断会不会超过上限，超过就不开始；已用到上限后不再开始任何花积分的步骤。
2. 运行 `groove login --env prod`，粘贴密钥。密钥保存在 `~/.config/groove/config.json`，文件权限 0600。

在 CI 里也可以不登录，直接设置环境变量 `GROOVE_ENV=prod` 和 `GROOVE_API_KEY=gk_live_…`。

密钥以生成它的人的身份为团队工作，照常扣团队积分。它可以看团队的号、买号、排期和确认发布，但不能管理密钥、买积分、管理成员、改账号设置或发布规则。不用了就在「API 与命令行」页吊销。

## 常用命令

```bash
groove whoami                       # 账号、团队，以及密钥的积分上限、已用、剩余
groove releases                     # 网站发布过的版本（版本号、提交、上线时间），* 是现在线上的
groove credits                      # 团队积分：可用、冻结中、即将过期
groove usage --since 7d             # 花费明细：按任务 / 找爆款 / 品牌汇总
groove jobs create --url https://www.tiktok.com/@x/video/123 --language 中文 --wait
groove jobs quote <任务id>
groove jobs model <任务id> happywan        # 可选：脚本不重写，换个生成模型，报价跟着变
groove jobs approve <任务id> --max-credits 60
groove jobs show <任务id> --wait --until delivered
groove jobs download <任务id> --to ./out
```

报价是预估，按实际用量多退少补，不是封顶价。`--max-credits` 和 `--max-total` 按预估 × 1.5 判断，给多退少补留出余量；自动质检触发的返工（重新生成、重新剪辑）也按实际用量计费。整个任务失败（视频没有交付、找爆款一批没跑完）不收费：冻结的积分退回，视频任务的制作费用全部退回；已扣的脚本费用不退，但重跑这个任务时不再收脚本费。你自己停止的任务按已用量收费。

完整命令见 `groove help` 和 `skills/groove/references/commands.md`。

## 发布到 TikTok

```bash
groove accounts list                                  # 团队的号：能不能发、今天已排几条；价格
groove accounts buy 1                                 # 先看要扣多少积分；确认后加 --yes（只有充值过的团队能买）
groove publish create --brand <品牌id> --job <任务id> --auto-caption   # 或 --file 本地视频、--caption / --hashtag 自己写
groove publish list                                   # 帖子状态、链接、最新播放
groove publish approve <帖子id>                       # 团队开了「发布前确认」时
groove publish show <帖子id> --wait                   # 等到发出，打印链接
```

每发出一条扣 10 积分代发费（以价目表为准，发布成功才扣）；买号默认 300 积分 / 个、1000 积分 / 4 个，从团队积分扣。用密钥排的帖子、买的号和写文案都算在这个密钥名下，计入它的已用额度（`groove whoami` 看）：排帖子按这几条的代发费、买号按价格，超过积分上限就不排、不买。

## 批量评测

```bash
groove batch run eval.yaml --concurrency 3 --until delivered --max-credits 60 --max-total 600
groove batch status eval.yaml
groove usage --batch eval.yaml
```

清单格式、字段和结果说明见 `skills/groove/references/batch.md`。

## 限制

- **积分上限**：每个密钥可以设积分上限。开始写脚本、确认制作、改脚本、改成片、找爆款之前，都会先核对剩余额度，超出就拒绝（402）。发布也算在内：用这个密钥排的帖子的代发费（扣了的，和还没扣、帖子还可能发出的）、买号的积分（扣掉取消退回的）、写文案的花费都计入已用额度；排帖子和买号按固定价格核对，不留 1.5 倍余量。
- **频率限制**：每个密钥每分钟、每小时新建的任务数有上限，同时进行的任务数也有上限。超出时网站返回 429，命令行会自动等待后重试。
- **版本**：命令行太旧时，网站会要求升级（426），重新运行安装命令即可。

## 在 Claude Code 里用

把 `skills/groove` 复制到 `~/.claude/skills/groove`，之后就可以直接对 Claude 说「用 Groove 复刻这条视频」。

## 许可证

待定。
