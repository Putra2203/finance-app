import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function testEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing local test configuration: ${name}`);
  return value;
}

export function disposableSupabaseUrls() {
  const url = new URL(testEnv("NEXT_PUBLIC_SUPABASE_URL"));
  const db = new URL(testEnv("TEST_SUPABASE_DB_URL"));
  const isLocal = (host: string) => ["127.0.0.1", "localhost", "[::1]"].includes(host);
  if (!isLocal(url.hostname) || !isLocal(db.hostname) || !url.port || !db.port || url.port === "54321" || db.port === "54322") {
    throw new Error("Tests require a disposable local Supabase stack on separate API and database ports.");
  }
  return { url, db };
}

export function localSupabase() {
  const { url, db } = disposableSupabaseUrls();
  const anonKey = testEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const admin = createClient(url.origin, testEnv("TEST_SUPABASE_SERVICE_KEY"), options);
  const anonymous = () => createClient(url.origin, anonKey, options);
  function sql(query: string) {
    return execFileSync("psql", ["-XAt", "-v", "ON_ERROR_STOP=1", "-c", query], {
      encoding: "utf8",
      env: {
        ...process.env,
        PGHOST: db.hostname,
        PGPORT: db.port,
        PGUSER: decodeURIComponent(db.username),
        PGPASSWORD: decodeURIComponent(db.password),
        PGDATABASE: db.pathname.slice(1),
      },
    }).trim();
  }

  async function provision(displayName?: "Pemilik Uji") {
    if (displayName && sql("select exists(select 1 from public.profiles)") !== "f") {
      throw new Error("The disposable Supabase stack must have an empty owner slot.");
    }
    const email = `m0-${randomUUID()}@example.com`;
    const password = randomBytes(24).toString("base64url");
    const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    const id = result.data.user?.id;
    if (result.error || !id || !/^[0-9a-f-]{36}$/.test(id)) {
      throw new Error(`Unable to provision local auth fixture: ${result.error?.code ?? "no_id"}`);
    }
    const remove = async () => {
      const deleted = await admin.auth.admin.deleteUser(id);
      if (deleted.error) throw new Error(`Unable to clear test account: ${deleted.error.code}`);
    };
    try {
      if (displayName) {
        sql(`insert into public.profiles (user_id, display_name) values ('${id}', '${displayName}')`);
      }
      return { id, email, password, remove };
    } catch (error) {
      await remove();
      throw error;
    }
  }

  return { anonymous, provision, sql };
}
