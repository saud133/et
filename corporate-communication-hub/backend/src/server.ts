import { mkdirSync } from "node:fs";
import path from "node:path";
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { startOutboundWorker } from "./queue/outbound.queue.js";

const env = getEnv();
mkdirSync(path.resolve(env.UPLOAD_DIR), { recursive: true });

const app = createApp();
const port = env.PORT;

app.listen(port, () => {
  console.log(`API يعمل على المنفذ ${port}`);
  startOutboundWorker();
});
