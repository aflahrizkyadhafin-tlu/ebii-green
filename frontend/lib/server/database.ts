import { Pool, type PoolClient } from "pg";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  randomUUID,
} from "node:crypto";
import { MOCK_USERS } from "@/data/mockUsers";
import type { AppUser } from "@/data/mockUsers";
import type { OperationsState } from "@/lib/operations-types";

export type Queryable = Pool | PoolClient;

const globalForDb = globalThis as typeof globalThis & {
  __ebiiPgPool?: Pool;
  __ebiiPgInit?: Promise<void>;
};

export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function passwordMatches(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export const newId = (prefix: string) => `${prefix}-${randomUUID()}`;

function parseJson<T>(value: unknown): T {
  return (typeof value === "string" ? JSON.parse(value) : value) as T;
}

function getPool(): Pool {
  if (!globalForDb.__ebiiPgPool) {
    globalForDb.__ebiiPgPool = process.env.DATABASE_URL
      ? new Pool({ connectionString: process.env.DATABASE_URL, max: 10 })
      : new Pool({ max: 10 });
  }
  return globalForDb.__ebiiPgPool;
}

async function ensureInitialized(pool: Pool): Promise<void> {
  if (!globalForDb.__ebiiPgInit) {
    globalForDb.__ebiiPgInit = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS state(
          id INTEGER PRIMARY KEY CHECK (id = 1),
          body JSONB NOT NULL
        );
        CREATE TABLE IF NOT EXISTS users(
          id TEXT PRIMARY KEY,
          phone TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          body JSONB NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions(
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires BIGINT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS device_keys(
          device_id TEXT PRIMARY KEY,
          hash TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS login_limits(
          key TEXT PRIMARY KEY,
          attempts INTEGER NOT NULL,
          until_time BIGINT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS brush_commands(
          sequence BIGSERIAL PRIMARY KEY,
          id TEXT UNIQUE NOT NULL,
          device_id TEXT NOT NULL,
          pond_id TEXT NOT NULL,
          desired TEXT NOT NULL,
          duration_seconds INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          status TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          last_sent_at TEXT,
          requested_by TEXT NOT NULL,
          acknowledged_at TEXT,
          message TEXT
        );
        CREATE INDEX IF NOT EXISTS brush_pending ON brush_commands(status, expires_at);
        CREATE TABLE IF NOT EXISTS brush_status(
          device_id TEXT PRIMARY KEY,
          state TEXT NOT NULL,
          measured_at TEXT NOT NULL,
          received_at TEXT NOT NULL,
          command_id TEXT
        );
        CREATE TABLE IF NOT EXISTS whatsapp_preferences(
          user_id TEXT PRIMARY KEY,
          phone TEXT NOT NULL,
          alerts INTEGER NOT NULL DEFAULT 0,
          hours TEXT NOT NULL DEFAULT '[]',
          enabled_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS whatsapp_outbox(
          id TEXT PRIMARY KEY,
          event_key TEXT UNIQUE NOT NULL,
          kind TEXT NOT NULL,
          user_id TEXT NOT NULL,
          phone TEXT NOT NULL,
          pond_id TEXT,
          alarm_ids TEXT NOT NULL DEFAULT '[]',
          slot_at BIGINT,
          status TEXT NOT NULL DEFAULT 'queued',
          created_at BIGINT NOT NULL,
          claimed_at BIGINT,
          gateway_id TEXT,
          error TEXT,
          checked_at BIGINT,
          help_at BIGINT
        );
        CREATE INDEX IF NOT EXISTS whatsapp_outbox_pending ON whatsapp_outbox(status, created_at);
        CREATE INDEX IF NOT EXISTS whatsapp_outbox_user_pond ON whatsapp_outbox(user_id, pond_id, created_at);
        CREATE TABLE IF NOT EXISTS whatsapp_alert_events(
          user_id TEXT NOT NULL,
          alarm_id TEXT NOT NULL,
          created_at BIGINT NOT NULL,
          PRIMARY KEY (user_id, alarm_id)
        );
        CREATE TABLE IF NOT EXISTS whatsapp_bot_messages(
          key TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          created_at BIGINT NOT NULL,
          status TEXT NOT NULL,
          receipt_hash TEXT NOT NULL,
          model TEXT,
          gateway_id TEXT
        );
        CREATE INDEX IF NOT EXISTS whatsapp_bot_user_time ON whatsapp_bot_messages(user_id, created_at);
      `);

      const initialState: OperationsState = {
        partners: [{
          id: "partner-bumdes-amanah",
          name: "BUMDes Amanah",
          kind: "bumdes",
          address: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah",
          createdAt: new Date().toISOString(),
        }],
        ponds: [{
          id: "pond-001",
          name: "Kolam 1",
          kind: "kolam",
          partnerId: "partner-bumdes-amanah",
          location: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah",
          area: "",
          owner: "Budi Santoso",
          userId: "user-002",
          monitoringEnabled: true,
          createdAt: new Date().toISOString(),
          doMin: 4,
          doMax: 12,
          phMin: 6.8,
          phMax: 8.2,
          temperatureMin: 26,
          temperatureMax: 32,
        }],
        devices: [],
        readings: [],
        alarms: [],
        cycles: [],
        journals: [],
        maintenance: [],
        aiRuns: [],
        notifications: [],
        violations: {},
        settings: {
          tariffPerKwh: 0,
          carbonFactor: null,
          carbonSource: "",
          carbonYear: "",
          carbonRegion: "",
          notificationCooldownMinutes: 30,
        },
      };

      await pool.query(
        "INSERT INTO state(id, body) VALUES(1, $1::jsonb) ON CONFLICT (id) DO NOTHING",
        [JSON.stringify(initialState)],
      );

      // Seed initial accounts strictly from environment variables; never hardcode passwords.
      const seedUser = async (user: AppUser, password: string) => {
        await pool.query(
          "INSERT INTO users(id, phone, password, body) VALUES($1, $2, $3, $4::jsonb) ON CONFLICT (id) DO NOTHING",
          [user.id, user.phoneNumber, passwordHash(password), JSON.stringify(user)],
        );
      };

      const adminUser = MOCK_USERS.find((u) => u.id === "user-001");
      if (adminUser) {
        const existingAdmin = await pool.query("SELECT 1 FROM users WHERE id = $1", [adminUser.id]);
        if (!existingAdmin.rows[0]) {
          const adminPassword = process.env.EBII_ADMIN_PASSWORD;
          if (!adminPassword) {
            throw new Error("EBII_ADMIN_PASSWORD is required when initializing a fresh database.");
          }
          await seedUser(adminUser, adminPassword);
        }
      }

      const petambakUser = MOCK_USERS.find((u) => u.id === "user-002");
      if (petambakUser && process.env.EBII_PETAMBAK_PASSWORD) {
        await seedUser(petambakUser, process.env.EBII_PETAMBAK_PASSWORD);
      }

      if (process.env.NODE_ENV !== "production" && process.env.EBII_SEED_DEMO_USERS === "true") {
        const demoPassword = process.env.EBII_DEMO_PASSWORD;
        if (!demoPassword) {
          throw new Error("EBII_DEMO_PASSWORD is required when EBII_SEED_DEMO_USERS=true.");
        }
        for (const user of MOCK_USERS.filter((u) => !["tamu"].includes(u.role) && !["user-001", "user-002"].includes(u.id))) {
          await seedUser(user, demoPassword);
        }
      }
    })().catch((error) => {
      globalForDb.__ebiiPgInit = undefined;
      throw error;
    });
  }
  await globalForDb.__ebiiPgInit;
}

export async function db(): Promise<Pool> {
  const pool = getPool();
  await ensureInitialized(pool);
  return pool;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const pool = await db();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error(
        "EBII transaction rollback failed:",
        rollbackError instanceof Error ? rollbackError.message : "Unknown error",
      );
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function readState(executor?: Queryable): Promise<OperationsState> {
  const conn = executor ?? (await db());
  const { rows } = await conn.query<{ body: unknown }>(
    "SELECT body FROM state WHERE id = 1",
  );
  const state = parseJson<OperationsState>(rows[0].body);
  // Existing installations stay unassigned until explicitly linked by an admin.
  state.partners ??= [];
  return state;
}

export async function mutateState<T>(
  fn: (state: OperationsState, client: PoolClient) => T | Promise<T>,
): Promise<T> {
  return withTransaction(async (client) => {
    const { rows } = await client.query<{ body: unknown }>(
      "SELECT body FROM state WHERE id = 1 FOR UPDATE",
    );
    const state = parseJson<OperationsState>(rows[0].body);
    state.partners ??= [];
    const result = await fn(state, client);
    await client.query(
      "UPDATE state SET body = $1::jsonb WHERE id = 1",
      [JSON.stringify(state)],
    );
    return result;
  });
}

export async function publicUsers(executor?: Queryable): Promise<AppUser[]> {
  const conn = executor ?? (await db());
  const { rows } = await conn.query<{ body: unknown }>("SELECT body FROM users");
  return rows
    .map((r) => parseJson<AppUser>(r.body))
    .filter((user) => !user.deletedAt);
}

export async function authenticate(
  phone: string,
  password: string,
  key: string,
): Promise<{ user?: AppUser; error?: string; status?: number }> {
  const pool = await db();
  const now = Date.now();
  const limitRes = await pool.query<{ attempts: number; until_time: string | number }>(
    "SELECT attempts, until_time FROM login_limits WHERE key = $1",
    [key],
  );
  const limit = limitRes.rows[0];
  if (limit && Number(limit.until_time) > now && Number(limit.attempts) >= 10) {
    return {
      error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit.",
      status: 429,
    };
  }
  const userRes = await pool.query<{ password: string; body: unknown }>(
    "SELECT password, body FROM users WHERE phone = $1",
    [phone.replace(/\D/g, "")],
  );
  const record = userRes.rows[0];
  const valid = record && passwordMatches(password, record.password);
  if (!valid) {
    const attempts =
      limit && Number(limit.until_time) > now ? Number(limit.attempts) + 1 : 1;
    await pool.query(
      `INSERT INTO login_limits(key, attempts, until_time) VALUES($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET attempts = EXCLUDED.attempts, until_time = EXCLUDED.until_time`,
      [key, attempts, now + 900000],
    );
    return { error: "Nomor HP atau password tidak sesuai.", status: 401 };
  }
  const user = parseJson<AppUser>(record.body);
  if (user.deletedAt || user.status !== "Aktif") {
    return { error: "Akun nonaktif. Hubungi administrator.", status: 403 };
  }
  await pool.query("DELETE FROM login_limits WHERE key = $1", [key]);
  return { user };
}

export async function createSession(user: AppUser): Promise<string> {
  const pool = await db();
  const token = randomBytes(32).toString("hex");
  await pool.query("DELETE FROM sessions WHERE expires < $1", [Date.now()]);
  await pool.query(
    "INSERT INTO sessions(token, user_id, expires) VALUES($1, $2, $3)",
    [digest(token), user.id, Date.now() + 12 * 3600000],
  );
  return token;
}

export async function sessionUser(token?: string): Promise<AppUser | undefined> {
  if (!token) return;
  return sessionUserByHash(digest(token));
}

export async function sessionUserByHash(
  tokenHash: string,
): Promise<AppUser | undefined> {
  const pool = await db();
  const { rows } = await pool.query<{ body: unknown }>(
    `SELECT users.body FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token = $1 AND sessions.expires > $2`,
    [tokenHash, Date.now()],
  );
  const row = rows[0];
  if (!row) return;
  const user = parseJson<AppUser>(row.body);
  return !user.deletedAt && user.status === "Aktif" ? user : undefined;
}

export async function destroySession(token?: string): Promise<void> {
  if (!token) return;
  const pool = await db();
  await pool.query("DELETE FROM sessions WHERE token = $1", [digest(token)]);
}

export async function changePassword(
  user: AppUser,
  oldPassword: string,
  password: string,
): Promise<boolean> {
  const pool = await db();
  const { rows } = await pool.query<{ password: string }>(
    "SELECT password FROM users WHERE id = $1",
    [user.id],
  );
  const row = rows[0];
  if (!row || !passwordMatches(oldPassword, row.password)) return false;
  await pool.query("UPDATE users SET password = $1 WHERE id = $2", [
    passwordHash(password),
    user.id,
  ]);
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
  return true;
}
