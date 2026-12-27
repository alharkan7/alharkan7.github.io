import postgres from "postgres";
import supabaseCa from "../database/certificates/supabase-root.pem?raw";

let database: ReturnType<typeof postgres> | undefined;

export function getDatabase() {
  if (database) return database;
  const {
    SUPABASE_DB_HOST: host, SUPABASE_DB_PORT: port,
    SUPABASE_DB_NAME: name, SUPABASE_DB_USER: username,
    SUPABASE_DB_PASSWORD: password,
  } = import.meta.env;
  if (!host || !name || !username || !password) throw new Error("Missing collection database configuration");

  database = postgres({
    host, port: Number(port || 5432), database: name, username, password,
    ssl: { ca: supabaseCa, servername: host }, prepare: false, max: 1,
    connect_timeout: 5, idle_timeout: 15,
    // Supabase's transaction pooler (port 6543) hangs when several queries are sent at once.
    max_pipeline: 1,
  });
  return database;
}

export function safeLink(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
