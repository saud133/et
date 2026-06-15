import { mkdirSync } from "node:fs";
import path from "node:path";
import { registerProcessStabilityHandlers } from "./bootstrap/process-stability.js";
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { initOutboundQueue } from "./queue/outbound.queue.js";
import { startEmployeeOffersCron } from "./bootstrap/employee-offers-cron.js";

registerProcessStabilityHandlers();

const env = getEnv();
mkdirSync(path.resolve(env.UPLOAD_DIR), { recursive: true });

const app = createApp();
const port = env.PORT;

/** مهلة طويلة لطلبات AI والبروشورات (Ollama + PDF). */
const server = app.listen(port, () => {
  console.log(`API يعمل على المنفذ ${port}`);
  void initOutboundQueue();
  startEmployeeOffersCron();
});

server.requestTimeout = 300_000;
server.headersTimeout = 310_000;
server.keepAliveTimeout = 120_000;
server.timeout = 300_000;

server.on("clientError", (err, socket) => {
  console.warn("[http] clientError (connection reset):", err.message);
  if (!socket.destroyed) {
    socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
  }
});
