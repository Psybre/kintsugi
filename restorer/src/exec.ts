import { execa } from "execa";

export class CliError extends Error {
  constructor(
    public readonly tool: string,
    public readonly kind: "TIMEOUT" | "NOT_FOUND" | "EXIT" | "PARSE",
    message: string,
    public readonly exitCode?: number,
    public readonly stderr?: string,
  ) {
    super(`[${tool}] ${kind}: ${message}`);
    this.name = "CliError";
  }
}

export interface RunOpts {
  timeoutMs?: number;
  env?: Record<string, string | undefined>;
  /** false = env is the complete child environment (inherited vars are dropped). Default true. */
  extendEnv?: boolean;
  input?: string;
}

/** Runs a CLI without a shell; never logs env (secrets). */
export async function run(tool: string, bin: string, args: string[], opts: RunOpts = {}): Promise<string> {
  try {
    const r = await execa(bin, args, {
      timeout: opts.timeoutMs ?? 120_000,
      env: opts.env,
      extendEnv: opts.extendEnv ?? true,
      input: opts.input,
      reject: true,
      stdin: opts.input === undefined ? "ignore" : "pipe",
    });
    return r.stdout;
  } catch (e: any) {
    if (e.timedOut) throw new CliError(tool, "TIMEOUT", `${bin} ${args.slice(0, 2).join(" ")} timed out`);
    if (e.code === "ENOENT") throw new CliError(tool, "NOT_FOUND", `${bin} is not installed or not on PATH`);
    throw new CliError(tool, "EXIT", String(e.shortMessage ?? e.message).slice(0, 400), e.exitCode, String(e.stderr ?? "").slice(0, 800));
  }
}

/** Parses JSON from CLI stdout, tolerating log lines before the JSON document. */
export function parseJsonOutput(tool: string, out: string): any {
  const t = out.trim();
  try {
    return JSON.parse(t);
  } catch {
    const i = Math.min(...["{", "["].map((c) => (t.indexOf(c) < 0 ? Infinity : t.indexOf(c))));
    if (Number.isFinite(i)) {
      try {
        return JSON.parse(t.slice(i));
      } catch {}
    }
    throw new CliError(tool, "PARSE", `non-JSON output: ${t.slice(0, 200)}`);
  }
}

/** Depth-first search for the first value under any of the given keys (case-insensitive, snake/camel agnostic). */
export function findKey(obj: unknown, ...keys: string[]): any {
  const norm = (s: string) => s.replace(/_/g, "").toLowerCase();
  const wanted = new Set(keys.map(norm));
  const stack: unknown[] = [obj];
  while (stack.length) {
    const cur = stack.shift();
    if (cur && typeof cur === "object") {
      for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
        if (wanted.has(norm(k)) && v !== undefined && v !== null) return v;
      }
      stack.push(...Object.values(cur as object));
    }
  }
  return undefined;
}
