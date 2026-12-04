import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { keyEnvOf } from "../shared/key-env.js";

                                 
export const SITES                                = { dev: "https://dev.groove.work", prod: "https://groove.work" };
                                                                                                  
                                                            

export const configPath = (home = homedir()) => process.env.GROOVE_CONFIG ?? join(home, ".config", "groove", "config.json");

export function readConfig(path = configPath())         {
  if (!existsSync(path)) return { envs: {} };
  try { return JSON.parse(readFileSync(path, "utf8"))          ; } catch { return { envs: {} }; }
}

export function writeConfig(config        , path = configPath())       {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  chmodSync(path, 0o600);
}

export const parseEnv = (value                    )                  => (value === "dev" || value === "prod" ? value : value === "main" || value === "live" ? "prod" : undefined);

export const envOfKey = (key        )                  => {
  const e = keyEnvOf(key);
  return e === "live" ? "prod" : e === "dev" ? "dev" : undefined;
};

export function keyProblem(key        , env     )                     {
  const own = envOfKey(key);
  if (!own) return "这不是 Groove 的 API 密钥（应以 gk_dev_ 或 gk_live_ 开头）。请在网站「API 与命令行」页生成";
  if (own !== env) return own === "dev" ? "这是测试环境（dev.groove.work）的密钥，请用 --env dev" : "这是正式环境（groove.work）的密钥，请用 --env prod";
  return undefined;
}

export function target(flagEnv                    , config = readConfig())         {
  const env = parseEnv(flagEnv) ?? parseEnv(process.env.GROOVE_ENV) ?? config.current ?? (process.env.GROOVE_API_KEY ? envOfKey(process.env.GROOVE_API_KEY) : undefined);
  if (!env) throw new Error("还没有登录：先运行 groove login --env dev（或 --env prod）");
  const saved = config.envs[env];
  const key = process.env.GROOVE_API_KEY ?? saved?.key;
  if (!key) throw new Error(`还没有登录 ${env} 环境：先运行 groove login --env ${env}`);
  const problem = keyProblem(key, env);
  if (problem) throw new Error(problem);
  return { env, url: (process.env.GROOVE_URL ?? saved?.url ?? SITES[env]).replace(/\/+$/u, ""), key };
}
