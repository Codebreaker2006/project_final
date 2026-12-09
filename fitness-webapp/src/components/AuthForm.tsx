"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon, IconName } from "@/components/ui";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const supabase = createClient();
  const isRegister = mode === "register";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    if (isRegister) {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${location.origin}/auth/callback?next=/survey` },
      });
      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }
      // If email confirmation is off in the Supabase project, signUp
      // already returns a live session and we can go straight in.
      if (data.session) {
        router.push("/survey");
        router.refresh();
        return;
      }
      setNotice("Check your email for a confirmation link to finish signing up.");
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand via-brand-dark to-ink lg:flex lg:flex-col lg:justify-between lg:p-12 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-light/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-protein/30 blur-3xl" />
        <Logo light />
        <div className="relative">
          <h2 className="text-4xl font-extrabold leading-tight">
            Eat smarter.
            <br />
            Track effortlessly.
          </h2>
          <ul className="mt-8 space-y-4 text-white/85">
            {[
              ["search", "Search verified USDA foods and weigh exact portions"],
              ["barcode", "Scan barcodes on packaged food in seconds"],
              ["camera", "Snap a photo and let AI estimate your meal"],
            ].map(([icon, text]) => (
              <li key={icon} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                  <Icon name={icon as IconName} className="h-[18px] w-[18px]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/60">Your macros, recipes and body stats in one place.</p>
      </aside>

      {/* Form */}
      <main className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden">
            <Logo />
          </div>
          <h1 className="mt-8 text-3xl font-extrabold text-ink lg:mt-0">
            {isRegister ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-ink/60">
            {isRegister ? "Start tracking your meals and macros today." : "Sign in to pick up where you left off."}
          </p>

          <form onSubmit={handleSubmit} className="card mt-8 space-y-5 p-6">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={isRegister ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder={isRegister ? "At least 6 characters" : "••••••••"}
              />
            </div>

            {error && <p className="alert-error">{error}</p>}
            {notice && (
              <p className="rounded-xl border border-brand/20 bg-brand-soft px-3.5 py-2.5 text-sm text-brand-dark">{notice}</p>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
              {!loading && <Icon name="arrowRight" className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink/60">
            {isRegister ? (
              <>
                Already have an account?{" "}
                <a href="/login" className="link">
                  Sign in
                </a>
              </>
            ) : (
              <>
                New here?{" "}
                <a href="/register" className="link">
                  Create an account
                </a>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="relative flex items-center gap-2.5">
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
          light ? "bg-white/15 backdrop-blur" : "bg-gradient-to-br from-brand-light to-brand shadow-brand"
        } text-white`}
      >
        <Icon name="activity" />
      </span>
      <span className={`font-display text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        Fitness Log
      </span>
    </div>
  );
}
