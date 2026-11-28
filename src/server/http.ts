import { Denied } from "./gateway";
import { boot } from "./queries";

export type Ctx<P extends Record<string, string>> = { params: Promise<P> };

export function handle<P extends Record<string, string>>(fn: (req: Request, p: P) => Promise<unknown> | unknown) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      await boot();
      const p = await ctx.params;
      const out = await fn(req, p);
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof Denied) return Response.json({ error: e.reason, denied: true }, { status: 403 });
      console.error(e);
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
  };
}

export const notFound = () => Response.json({ error: "not found" }, { status: 404 });
