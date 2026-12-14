"use client";

import { Link2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { BurnoutLogo } from "@/components/brand/BurnoutLogo";
import { apiErrorMessage, readApiJson } from "@/lib/api-client";
import { slugify } from "@/lib/slug";

const input =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const signUp = mode === "sign-up";
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(signUp ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(signUp ? { name, slug, email, password } : { email, password }),
      });
      const { data, raw } = await readApiJson<{ ok?: boolean; error?: string }>(res);
      if (!res.ok || !data?.ok) {
        setError(apiErrorMessage(res, data, raw, signUp ? "Registracija ni uspela." : "Prijava ni uspela."));
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Povezava s strežnikom ni uspela. Poskusite znova.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/">
            <BurnoutLogo />
          </Link>
        </div>
        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {signUp ? "Registracija podjetja" : "Prijava v nadzorno ploščo"}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {signUp
                ? "Ustvarite račun za vaše podjetje in dobite povezavo do anonimne ankete."
                : "Prijavite se z e-pošto in geslom vašega podjetja."}
            </p>
          </div>

          {signUp ? (
            <>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Ime podjetja</span>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slugTouched) setSlug(slugify(e.target.value));
                  }}
                  className={input}
                  required
                  minLength={2}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">URL naslov ankete</span>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-600 dark:bg-slate-800/80">
                  <Link2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  <span className="text-slate-500 dark:text-slate-400">/s/</span>
                  <input
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                    }}
                    className="min-w-0 flex-1 bg-transparent text-slate-900 outline-none dark:text-slate-100"
                    required
                    pattern="[a-z0-9]([a-z0-9\-]{0,46}[a-z0-9])?"
                    title="Male črke, številke in vezaji"
                  />
                </div>
              </label>
            </>
          ) : null}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">E-pošta</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} required autoComplete="email" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Geslo</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={input}
              required
              minLength={signUp ? 8 : 1}
              autoComplete={signUp ? "new-password" : "current-password"}
            />
            {signUp ? <span className="mt-1 block text-xs text-slate-500">Vsaj 8 znakov.</span> : null}
          </label>

          {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600"
          >
            {loading ? "Počakajte..." : signUp ? "Ustvari račun" : "Prijava"}
          </button>

          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            {signUp ? (
              <>
                Že imate račun?{" "}
                <Link href="/sign-in" className="font-semibold text-teal-700 underline dark:text-teal-400">
                  Prijava
                </Link>
              </>
            ) : (
              <>
                Še nimate računa?{" "}
                <Link href="/sign-up" className="font-semibold text-teal-700 underline dark:text-teal-400">
                  Registracija
                </Link>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
