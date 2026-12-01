                                                                
                                                             

const BOOLEAN = new Set(["json", "help", "yes", "wait", "keyframes", "skip", "avatar-rights", "no-brand", "use-brand", "force"]);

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

export class UsageError extends Error {}
