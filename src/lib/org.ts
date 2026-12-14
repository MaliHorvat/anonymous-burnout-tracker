import { prisma } from "@/lib/db";
import { getSessionOrgId } from "@/lib/auth";

export async function getOrganizationBySlug(slug: string) {
  if (!prisma) return null;
  return prisma.organization.findUnique({ where: { slug } });
}

export async function getOrganizationById(id: string) {
  if (!prisma) return null;
  return prisma.organization.findUnique({ where: { id } });
}

export type DashboardOrgResult =
  | { ok: true; org: { id: string; name: string; slug: string } }
  | { ok: false; reason: "unauthenticated" | "not_setup" };

export async function requireDashboardOrganization(): Promise<DashboardOrgResult> {
  const orgId = await getSessionOrgId();
  if (!orgId) return { ok: false, reason: "unauthenticated" };

  const org = await getOrganizationById(orgId);
  if (!org) return { ok: false, reason: "unauthenticated" };

  return { ok: true, org: { id: org.id, name: org.name, slug: org.slug } };
}

export function surveyPath(slug: string): string {
  return `/s/${slug}`;
}

export function surveyPublicUrl(slug: string, origin?: string): string {
  const base = origin || process.env.NEXT_PUBLIC_APP_URL || "";
  return `${base.replace(/\/$/, "")}${surveyPath(slug)}`;
}
