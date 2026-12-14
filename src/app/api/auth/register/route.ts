import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { isDbConfigured, prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  createAccount,
  createSessionToken,
  findAccountByEmail,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  sessionCookieOptions,
} from "@/lib/auth";
import { seedDefaultQuestions } from "@/lib/survey-service";
import { isValidSlug, slugify } from "@/lib/slug";

export async function POST(request: Request) {
  if (!isDbConfigured() || !prisma) {
    return NextResponse.json({ ok: false, error: "Baza ni nastavljena." }, { status: 503 });
  }
  try {
    const body = (await request.json()) as { name?: string; slug?: string; email?: string; password?: string };
    const name = body.name?.trim() ?? "";
    const slug = (body.slug?.trim() || slugify(name)).toLowerCase();
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? "");

    if (name.length < 2) return NextResponse.json({ ok: false, error: "Ime podjetja mora imeti vsaj 2 znaka." }, { status: 400 });
    if (!isValidSlug(slug)) {
      return NextResponse.json({ ok: false, error: "Neveljaven URL naslov. Uporabite male črke, številke in vezaje." }, { status: 400 });
    }
    if (!isValidEmail(email)) return NextResponse.json({ ok: false, error: "Vpišite veljaven e-poštni naslov." }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ ok: false, error: "Geslo mora imeti vsaj 8 znakov." }, { status: 400 });

    if (await findAccountByEmail(email)) {
      return NextResponse.json({ ok: false, error: "Račun s tem e-poštnim naslovom že obstaja. Prijavite se." }, { status: 409 });
    }
    if (await prisma.organization.findUnique({ where: { slug } })) {
      return NextResponse.json({ ok: false, error: "Ta URL naslov je že zaseden." }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const org = await prisma.organization.create({
      data: {
        // stolpec ostaja zaradi združljivosti s starimi podatki, Clerk se ne uporablja več
        clerkOrgId: `local_${randomUUID()}`,
        name,
        slug,
        setupCompleted: true,
      },
    });
    try {
      await createAccount(org.id, email, passwordHash);
    } catch (err) {
      await prisma.organization.delete({ where: { id: org.id } }).catch(() => {});
      throw err;
    }
    await seedDefaultQuestions(org.id);

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, createSessionToken(org.id), sessionCookieOptions);
    return res;
  } catch (err) {
    console.error("[register]", err);
    const message = err instanceof Error ? err.message : "";
    if (message.includes("Unique constraint") || message.includes("P2002") || message.includes("Duplicate")) {
      return NextResponse.json({ ok: false, error: "Ta URL naslov ali e-pošta že obstaja." }, { status: 409 });
    }
    if (message.includes("connect") || message.includes("P1001")) {
      return NextResponse.json({ ok: false, error: "Povezava z bazo ni uspela. Preverite DATABASE_URL na Vercelu." }, { status: 503 });
    }
    return NextResponse.json({ ok: false, error: "Registracija ni uspela." }, { status: 500 });
  }
}
