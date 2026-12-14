import { NextResponse } from "next/server";
import { isDbConfigured } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  findAccountByEmail,
  normalizeEmail,
  sessionCookieOptions,
  sleep,
  verifyPassword,
} from "@/lib/auth";

export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: false, error: "Baza ni nastavljena." }, { status: 503 });
  }
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? "");
    const account = email ? await findAccountByEmail(email) : null;
    const ok = account ? await verifyPassword(password, account.password_hash) : false;
    if (!account || !ok) {
      await sleep(800);
      return NextResponse.json({ ok: false, error: "Napačen e-poštni naslov ali geslo." }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, createSessionToken(account.organization_id), sessionCookieOptions);
    return res;
  } catch (err) {
    console.error("[login]", err);
    return NextResponse.json({ ok: false, error: "Prijava ni uspela. Preverite povezavo z bazo." }, { status: 500 });
  }
}
