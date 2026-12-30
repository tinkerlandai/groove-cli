import { createWriteStream, readFileSync, statSync } from "node:fs";
import { basename, extname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { CLI_VERSION } from "../version.js";
                                          

export class ApiError extends Error {
           status        ;
  constructor(message        , status        ) { super(message); this.status = status; }
}

const TYPES                         = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".m4v": "video/mp4", ".webm": "video/webm",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
export const contentTypeOf = (path        ) => TYPES[extname(path).toLowerCase()];
export const uploadName = (name        ) => name.replace(/[^\w.-]/gu, "_").replace(/\.{2,}/gu, ".").slice(-120) || "file";

                      
                          
                                                                    
                                                                           
                                                      
                                                                                                               
                                                                        
  

const sleep = (ms        ) => new Promise((r) => setTimeout(r, ms));

export function client(target        , opts                                                                                                                  = {})         {
  const f = opts.fetchImpl ?? fetch;
  const headers = (extra                         = {}) => ({ authorization: `Bearer ${target.key}`, "accept-language": "zh-Hans",
    cookie: "groove-language=zh-Hans",
    "user-agent": `groove-cli/${CLI_VERSION}`, "x-groove-cli": CLI_VERSION, ...(opts.batch ? { "x-groove-batch": opts.batch } : {}), ...extra });
  async function call(method        , path        , init              = {})                    {
    let res                      ;
    for (let attempt = 1, limitedTimes = 0; !res; attempt++) {
      let r          ;
      try { r = await f(target.url + path, { method, redirect: "manual", ...init, headers: headers(init.headers                          ) }); }
      catch (error) {
        if (method !== "GET" || attempt >= 3) throw new ApiError(`连不上 ${target.url}：${(error         ).message}`, 0);
        await sleep(opts.retryMs ?? 2_000);
        continue;
      }
      if (r.status === 429 && limitedTimes < 5) {
        limitedTimes++;
        const wait = Math.min(120, Math.max(1, Number(r.headers.get("retry-after")) || 30));
        opts.onWait?.(wait, await r.json().then((b                    ) => b.error ?? "", () => ""));
        await sleep(opts.retryMs ?? wait * 1000);
        continue;
      }
      res = r;
    }
    if (res.ok || (res.status >= 300 && res.status < 400)) return res;
    const body = await res.json().catch(() => undefined)                                  ;
    const why = body?.error ?? `HTTP ${res.status}`;
    throw new ApiError(res.status === 401 ? `${why}（API 密钥无效、已吊销，或不是这个环境的密钥：重新 groove login）` : why, res.status);
  }
  return {
    target,
    async json   (method        , path        , body          )             {
      const res = await call(method, path, body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } });
      return await res.json()     ;
    },
    async download(path        , dest        )                {
      let res = await call("GET", path);
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) throw new ApiError("下载地址缺失", res.status);
        res = await f(location);
        if (!res.ok) throw new ApiError(`下载失败：HTTP ${res.status}`, res.status);
      }
      if (!res.body) throw new ApiError("下载内容为空", res.status);
      await pipeline(Readable.fromWeb(res.body                                            ), createWriteStream(dest));
    },
    async upload(pathname        , file        )                                {
      const contentType = contentTypeOf(file);
      if (!contentType) throw new Error(`不支持的文件格式：${basename(file)}（支持 mp4 / mov / webm 视频和 jpg / png / webp 图片）`);
      statSync(file);
      const { clientToken } = await this.json                         ("POST", "/api/upload",
        { type: "blob.generate-client-token", payload: { pathname, clientPayload: null, multipart: true } });
      const { put } = await import("@vercel/blob/client");
      const result = await put(pathname, readFileSync(file), { access: "private", token: clientToken, multipart: true, contentType });
      return { pathname: result.pathname };
    },
  };
}
