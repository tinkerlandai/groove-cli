                                                                
                                                             

const BOOLEAN = new Set(["json", "help", "yes", "wait", "keyframes", "video-analysis", "skip", "avatar-rights", "no-brand", "use-brand", "force"]);

export function parseArgs(argv                   )         {
  const positionals           = [];
  const flags        = {};
  const put = (name        , value                  ) => {
    const had = flags[name];
    if (had === undefined || typeof value === "boolean") flags[name] = value;
    else flags[name] = Array.isArray(had) ? [...had, value          ] : typeof had === "string" ? [had, value          ] : value;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ;
    if (arg === "--") { positionals.push(...argv.slice(i + 1)); break; }
    if (!arg.startsWith("--")) { positionals.push(arg); continue; }
    const eq = arg.indexOf("=");
    const name = arg.slice(2, eq === -1 ? undefined : eq);
    if (eq !== -1) { put(name, arg.slice(eq + 1)); continue; }
    if (name.startsWith("no-") && !BOOLEAN.has(name)) { put(name.slice(3), false); continue; }
    const next = argv[i + 1];
    if (BOOLEAN.has(name) || next === undefined || next.startsWith("--")) { put(name, true); continue; }
    put(name, next); i++;
  }
  return { positionals, flags };
}

export function text(flags       , name        )                     {
  const v = flags[name];
  return typeof v === "string" ? v : Array.isArray(v) ? v.at(-1) : undefined;
}

export function list(flags       , name        )           {
  const v = flags[name];
  return Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
}

export function number(flags       , name        )                     {
  const v = text(flags, name);
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new UsageError(`--${name} 需要一个非负数字，收到「${v}」`);
  return n;
}

export const bool = (flags       , name        ) => flags[name] === true;

const GLOBAL_FLAGS = new Set(["env", "json", "help", "version", "batch"]);

export function commandFlags(help        )                           {
  const commands = new Map                     ();
  let current                         ;
  for (const line of help.split("\n")) {
    const head = /^ {2}groove ((?:[a-z][\w-]*)(?: [a-z][\w-]*)*)/u.exec(line);
    if (head) {
      current = commands.get(head[1] ) ?? new Set();
      commands.set(head[1] , current);
    } else if (!/^ {4,}\S/u.test(line)) { current = undefined; continue; }
    for (const m of line.matchAll(/--([a-z][\w-]*)/gu)) current?.add(m[1] );
  }
  return commands;
}

export function unknownFlags(help        , positionals                   , flags       )                                                                        {
  const commands = commandFlags(help);
  const command = [3, 2, 1].map((n) => positionals.slice(0, n).join(" ")).find((c) => commands.has(c));
  if (!command) return undefined;
  const allowed = commands.get(command) ;
  const unknown = Object.keys(flags).filter((f) => !allowed.has(f) && !GLOBAL_FLAGS.has(f));
  return unknown.length ? { command, unknown, allowed: [...allowed].sort() } : undefined;
}

export class UsageError extends Error {}
