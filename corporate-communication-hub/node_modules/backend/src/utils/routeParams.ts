import type { Request } from "express";

export function singleParam(req: Request, name: string): string {
  const v = req.params[name];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return "";
}
