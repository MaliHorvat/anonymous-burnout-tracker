import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "burnout_session";
const SESSION_DAYS = 30;

function secret(): string {
  // AUTH_SECRET je priporočen. Če ga ni, ga izpeljemo iz DATABASE_URL (ki je prav tako skrivnost).
  const s = process.env.AUTH_SECRET || process.env.DATABASE_URL || "";
  return createHash("sha256").update(`burnout:${s}`).digest("hex");
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

// ---------------------------------------------------------------- gesla
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
  const key = await scrypt(password, Buffer.from(saltB64, "base64"), 64);
  const expected = Buffer.from(keyB64, "base64");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// ---------------------------------------------------------------- seja
export function createSessionToken(organizationId: string): string {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const payload = `${organizationId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [orgId, exp, sig] = parts;
  if (!safeEqual(sig, sign(`${orgId}.${exp}`))) return null;
  if (!Number(exp) || Number(exp) < Date.now()) return null;
  return orgId;
}

export async function getSessionOrgId(): Promise<string | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_DAYS * 86400,
};

// ---------------------------------------------------------------- računi (tabela org_accounts)
let accountsReady: Promise<void> | null = null;

export function ensureAccountsTable(): Promise<void> {
  if (!prisma) return Promise.reject(new Error("Baza ni nastavljena."));
  const db = prisma;
  if (!accountsReady) {
    accountsReady = db
      .$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS \`org_accounts\` (
          \`organization_id\` VARCHAR(191) NOT NULL,
          \`email\` VARCHAR(191) NOT NULL,
          \`password_hash\` VARCHAR(255) NOT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`organization_id\`),
          UNIQUE INDEX \`org_accounts_email_key\` (\`email\`)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      )
      .then(() => undefined)
      .catch((err) => {
        accountsReady = null;
        throw err;
      });
  }
  return accountsReady;
}

export type AccountRow = { organization_id: string; email: string; password_hash: string };

export async function findAccountByEmail(email: string): Promise<AccountRow | null> {
  if (!prisma) return null;
  await ensureAccountsTable();
  const rows = await prisma.$queryRaw<AccountRow[]>`
    SELECT organization_id, email, password_hash FROM org_accounts WHERE email = ${email} LIMIT 1`;
  return rows[0] ?? null;
}

export async function createAccount(organizationId: string, email: string, passwordHash: string): Promise<void> {
  if (!prisma) throw new Error("Baza ni nastavljena.");
  await ensureAccountsTable();
  await prisma.$executeRaw`
    INSERT INTO org_accounts (organization_id, email, password_hash) VALUES (${organizationId}, ${email}, ${passwordHash})`;
}

export function normalizeEmail(email: unknown): string {
  return String(email ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 191;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
