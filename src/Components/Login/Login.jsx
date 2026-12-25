"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { HeartHandshake, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";

export default function Login() {
  const params = useSearchParams();
  const router = useRouter();
  const rawCallback = params.get("callbackUrl") || "/services";
  const callback = rawCallback.startsWith("/") && !rawCallback.startsWith("//") ? rawCallback : "/services";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await signIn("credentials", { email, password, redirect: false, callbackUrl: callback });
      if (result?.ok) {
        toast.success("Welcome back");
        router.push(callback);
      } else {
        const message = "Email or password was not accepted. Please try again.";
        setError(message);
        toast.error(message);
      }
    } catch (loginError) {
      console.error("Login failed", loginError);
      setError("Login failed. Please try again.");
      toast.error("Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemoCredentials() {
    const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL;
    const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD;
    if (!demoEmail || !demoPassword) return toast.error("Demo credentials are not configured");
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  return (
    <section className="care-container grid min-h-[70vh] place-items-center py-10 sm:py-16">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_30px_80px_-48px_rgba(24,45,70,.4)] md:grid-cols-[.9fr_1.1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#eaf2fb] p-9 md:flex lg:p-12"><div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border-[36px] border-white/50" /><div className="relative"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-blue-700 shadow-sm"><HeartHandshake size={24} aria-hidden="true" /></span><p className="care-kicker mt-7">Care, thoughtfully connected</p><h1 className="mt-3 max-w-sm text-4xl font-semibold leading-tight tracking-tight text-[#142b3d]">A little support can mean a lot.</h1><p className="mt-4 max-w-sm text-sm leading-7 text-slate-600">Manage care requests, keep your family’s details together, and stay up to date as plans move forward.</p></div><div className="relative flex items-center gap-2 text-xs font-semibold text-slate-600"><ShieldCheck size={16} className="text-emerald-700" aria-hidden="true" />Bookings and account details stay connected to your Care.IO sign-in.</div></aside>
        <div className="p-6 sm:p-10 lg:p-12"><p className="care-kicker">Welcome back</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Sign in to Care.IO</h2><p className="mt-2 text-sm leading-6 text-slate-600">Pick up where you left off with your care plans.</p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div><label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-slate-700">Email</label><input id="login-email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} className="care-field" type="email" autoComplete="email" required /></div>
            <div><label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label><input id="login-password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} className="care-field" type="password" autoComplete="current-password" required /></div>
            {error ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p> : null}
            <button disabled={loading} type="submit" className="care-primary w-full">{loading ? "Signing in…" : "Sign in"}</button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or continue with<span className="h-px flex-1 bg-slate-200" /></div>
          <button type="button" onClick={() => signIn("google", { callbackUrl: callback })} className="care-secondary w-full gap-2"><FcGoogle className="h-5 w-5" aria-hidden="true" />Continue with Google</button>
          {process.env.NEXT_PUBLIC_DEMO_EMAIL && process.env.NEXT_PUBLIC_DEMO_PASSWORD ? <button type="button" onClick={fillDemoCredentials} className="mt-3 w-full rounded-full px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">Fill demo credentials</button> : null}
          <p className="mt-6 text-center text-sm text-slate-600">New to Care.IO? <Link href={`/signup?callbackUrl=${encodeURIComponent(callback)}`} className="font-semibold text-blue-700 hover:text-blue-900">Create an account</Link></p>
        </div>
      </div>
    </section>
  );
}
