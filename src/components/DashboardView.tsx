"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  DashboardAnalytics,
  DashboardAnswers,
  DashboardNotes,
  DashboardOverview,
  DashboardQuestions,
  DashboardSettings,
} from "@/components/dashboard/DashboardPanels";
import { DashboardChrome, type DashboardSection } from "@/components/layout/DashboardChrome";
import { publicSurveyUrl } from "@/lib/app-url";
import { useAuthFetch } from "@/lib/use-auth-fetch";
import type { DashboardStats, OrganizationInfo } from "@/lib/types";

export function DashboardView() {
  const router = useRouter();
  const authFetch = useAuthFetch();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orgInfo, setOrgInfo] = useState<OrganizationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [section, setSection] = useState<DashboardSection>("pregled");

  const loadOrganization = useCallback(async () => {
    const res = await authFetch("/api/organization/setup");
    if (res.status === 401) {
      router.replace("/sign-in");
      return false;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      organization?: { id: string; name: string; slug: string; survey_url?: string };
      needs_setup?: boolean;
    };
    if (data.needs_setup) {
      router.replace("/setup");
      return false;
    }
    if (data.organization) {
      setOrgInfo({
        id: data.organization.id,
        name: data.organization.name,
        slug: data.organization.slug,
        setup_completed: true,
        survey_url:
          data.organization.survey_url || publicSurveyUrl(data.organization.slug, window.location.origin),
      });
      return true;
    }
    return false;
  }, [router, authFetch]);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/dashboard/stats");
      const data = (await res.json()) as {
        ok?: boolean;
        stats?: DashboardStats;
        organization?: { id: string; name: string; slug: string; survey_url?: string };
        error?: string;
      };

      if (res.status === 401 || res.status === 403) {
        router.replace("/sign-in");
        return;
      }
      if (!res.ok || !data.ok) {
        setError(data.error || "Nalaganje ni uspelo.");
        return;
      }

      if (data.stats) setStats(data.stats);
      if (data.organization) {
        setOrgInfo({
          id: data.organization.id,
          name: data.organization.name,
          slug: data.organization.slug,
          setup_completed: true,
          survey_url:
            data.organization.survey_url || publicSurveyUrl(data.organization.slug, window.location.origin),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [router, authFetch]);

  useEffect(() => {
    void (async () => {
      try {
        const ok = await loadOrganization();
        if (ok) await loadStats();
        else setLoading(false);
      } catch {
        setError("Povezava s strežnikom ni uspela.");
        setLoading(false);
      }
    })();
  }, [loadOrganization, loadStats]);

  if (!orgInfo && loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-950">
        <p className="text-sm text-slate-600 dark:text-slate-400">Nalagam...</p>
      </div>
    );
  }

  return (
    <DashboardChrome active={section} onNavigate={setSection} orgName={orgInfo?.name}>
      {error ? (
        <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {section === "pregled" ? (
        <DashboardOverview
          stats={stats}
          organization={orgInfo}
          loading={loading}
          onRefresh={() => void loadStats()}
        />
      ) : null}
      {section === "odgovori" ? <DashboardAnswers stats={stats} /> : null}
      {section === "opombe" ? <DashboardNotes stats={stats} /> : null}
      {section === "analitika" ? <DashboardAnalytics stats={stats} /> : null}
      {section === "vprasanja" ? <DashboardQuestions onSaved={() => void loadStats()} /> : null}
      {section === "nastavitve" ? <DashboardSettings organization={orgInfo} /> : null}
    </DashboardChrome>
  );
}
