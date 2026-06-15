import type { RequestHandler } from "express";
import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";

const METHODS = ["get", "post", "put", "patch", "delete"] as const;

function shouldWrap(handler: unknown): handler is RequestHandler {
  return typeof handler === "function" && handler.length < 4;
}

/** يلفّ معالجات المسارات غير المتزامنة تلقائيًا لالتقاط الأخطاء في Express 4. */
export function patchAsyncRoutes(): void {
  for (const method of METHODS) {
    const original = Router.prototype[method] as (
      this: Router,
      path: string,
      ...handlers: RequestHandler[]
    ) => ReturnType<Router["get"]>;

    Router.prototype[method] = function (
      this: Router,
      path: string,
      ...handlers: RequestHandler[]
    ) {
      const wrapped = handlers.map((h) => (shouldWrap(h) ? asyncHandler(h) : h));
      return original.call(this, path, ...wrapped);
    };
  }
}
