import { NextResponse } from "next/server";
import { isDbConfigured, prisma } from "@/lib/db";
import { requireDashboardOrganization, surveyPublicUrl } from "@/lib/org";

// Vrne podatke prijavljenega podjetja (registracija sama je v /api/auth/register).
export async function GET() {
  if (!isDbConfigured() || !prisma) {
    return NextResponse.json({ ok: false, error: "Baza ni nastavljena." }, { status: 503 });
  }
  const r = await requireDashboardOrganization();
  if (!r.ok) return NextResponse.json({ ok: false, error: "Neavtorizirano." }, { status: 401 });
  return NextResponse.json({
    ok: true,
    needs_setup: false,
    organization: {
      ...r.org,
      setup_completed: true,
      survey_url: surveyPublicUrl(r.org.slug, process.env.NEXT_PUBLIC_APP_URL || ""),
    },
  });
}
