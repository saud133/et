import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import { getEnv } from "../config/env.js";

const PgSession = connectPgSimple(session);

let poolErrorLogged = false;

export function createSessionMiddleware() {
  const env = getEnv();
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL });

  pool.on("error", (err) => {
    if (!poolErrorLogged) {
      poolErrorLogged = true;
      console.error(
        "[session] خطأ في اتصال PostgreSQL للجلسات:",
        err instanceof Error ? err.message : err,
      );
    }
  });

  return session({
    store: new PgSession({
      pool,
      tableName: "session",
      createTableIfMissing: true,
    }),
    name: "cch.sid",
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 8,
      path: "/",
    },
  });
}
