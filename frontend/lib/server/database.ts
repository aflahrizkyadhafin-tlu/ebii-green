import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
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

let database: DatabaseSync | undefined;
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
export function db() {
  if (database) return database;
  const path = resolve(process.env.EBII_DB_PATH || "data/ebii.sqlite");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  database = new DatabaseSync(path);
  database.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, phone TEXT UNIQUE NOT NULL, password TEXT NOT NULL, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS device_keys(device_id TEXT PRIMARY KEY, hash TEXT NOT NULL); CREATE TABLE IF NOT EXISTS login_limits(key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, until_time INTEGER NOT NULL);",
  );
  if (!database.prepare("SELECT id FROM state WHERE id=1").get()) {
    const state: OperationsState = {
      partners: [{ id: "partner-bumdes-amanah", name: "BUMDes Amanah", kind: "bumdes",
        address: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah", createdAt: new Date().toISOString() }],
      ponds: [{
        id: "pond-001", name: "Kolam 1", kind: "kolam", partnerId: "partner-bumdes-amanah",
        location: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah", area: "",
        owner: "Budi Santoso", userId: "user-002",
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
    database
      .prepare("INSERT INTO state(id,body) VALUES(1,?)")
      .run(JSON.stringify(state));
  }
  // Preserve existing accounts for migration; only salted hashes live in the database.
  const initialPasswords = [
    process.env.EBII_ADMIN_PASSWORD || "Admin123!",
    "Budi123!",
    "Siti123!",
    "Ahmad123!",
    "Ratna123!",
  ];
  MOCK_USERS.filter((u) => u.role !== "tamu").forEach((user, index) => {
    if (!database!.prepare("SELECT id FROM users WHERE id=?").get(user.id))
      database!
        .prepare("INSERT INTO users(id,phone,password,body) VALUES(?,?,?,?)")
        .run(
          user.id,
          user.phoneNumber,
          passwordHash(initialPasswords[index]),
          JSON.stringify(user),
        );
  });
  return database;
}
export function readState(): OperationsState {
  const state = JSON.parse(
    db().prepare("SELECT body FROM state WHERE id=1").get()!.body as string,
  );
  // Existing installations stay unassigned until explicitly linked by an admin.
  state.partners ??= [];
  return state;
}
export function mutateState<T>(fn: (state: OperationsState) => T): T {
  const database = db();
  database.exec("BEGIN IMMEDIATE");
  try {
    const state = readState();
    const result = fn(state);
    database
      .prepare("UPDATE state SET body=? WHERE id=1")
      .run(JSON.stringify(state));
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
export function publicUsers(): AppUser[] {
  return db()
    .prepare("SELECT body FROM users")
    .all()
    .map((r) => JSON.parse(r.body as string) as AppUser)
    .filter((user) => !user.deletedAt);
}
export function authenticate(
  phone: string,
  password: string,
  key: string,
): { user?: AppUser; error?: string; status?: number } {
  const database = db(),
    now = Date.now();
  const limit = database
    .prepare("SELECT * FROM login_limits WHERE key=?")
    .get(key);
  if (limit && Number(limit.until_time) > now && Number(limit.attempts) >= 10)
    return {
      error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit.",
      status: 429,
    };
  const record = database
    .prepare("SELECT * FROM users WHERE phone=?")
    .get(phone.replace(/\D/g, ""));
  const valid = record && passwordMatches(password, record.password as string);
  if (!valid) {
    const attempts =
      limit && Number(limit.until_time) > now ? Number(limit.attempts) + 1 : 1;
    database
      .prepare(
        "INSERT OR REPLACE INTO login_limits(key,attempts,until_time) VALUES(?,?,?)",
      )
      .run(key, attempts, now + 900000);
    return { error: "Nomor HP atau password tidak sesuai.", status: 401 };
  }
  const user = JSON.parse(record.body as string) as AppUser;
  if (user.deletedAt || user.status !== "Aktif")
    return { error: "Akun nonaktif. Hubungi administrator.", status: 403 };
  database.prepare("DELETE FROM login_limits WHERE key=?").run(key);
  return { user };
}
export function createSession(user: AppUser) {
  const token = randomBytes(32).toString("hex");
  db().prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  db()
    .prepare("INSERT INTO sessions VALUES(?,?,?)")
    .run(digest(token), user.id, Date.now() + 12 * 3600000);
  return token;
}
export function sessionUser(token?: string): AppUser | undefined {
  if (!token) return;
  return sessionUserByHash(digest(token));
}
export function sessionUserByHash(tokenHash: string): AppUser | undefined {
  const row = db()
    .prepare(
      "SELECT users.body FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token=? AND sessions.expires>?",
    )
    .get(tokenHash, Date.now());
  if (!row) return;
  const user = JSON.parse(row.body as string) as AppUser;
  return !user.deletedAt && user.status === "Aktif" ? user : undefined;
}
export function destroySession(token?: string) {
  if (token)
    db().prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
}
export function changePassword(
  user: AppUser,
  oldPassword: string,
  password: string,
) {
  const row = db()
    .prepare("SELECT password FROM users WHERE id=?")
    .get(user.id)!;
  if (!passwordMatches(oldPassword, row.password as string)) return false;
  db()
    .prepare("UPDATE users SET password=? WHERE id=?")
    .run(passwordHash(password), user.id);
  db().prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
  return true;
}
