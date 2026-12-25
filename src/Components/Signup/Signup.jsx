"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { HeartHandshake, ShieldCheck } from "lucide-react";
import { postUser } from "@/actions/server/auth";

export default function Signup() {
  const params = useSearchParams();
  const router = useRouter();
  const rawCallback = params.get("callbackUrl") || "/services";
  const callbackUrl = rawCallback.startsWith("/") && !rawCallback.startsWith("//") ? rawCallback : "/services";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ nid: "", name: "", email: "", contact: "", password: "" });

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await postUser(form);
      if (!result?.success) {
        const message = result?.error || "Sign up failed";
        setError(message);
        toast.error(message);
        return;
      }
      const signInResult = await signIn("credentials", { email: form.email, password: form.password, redirect: false, callbackUrl });
      if (signInResult?.ok) {
        toast.success("Your Care.IO account is ready");
        router.push(callbackUrl);
      } else {
        const message = "Account created, but automatic sign-in failed. Please sign in.";
        setError(message);
        toast.error(message);
      }
    } catch (signupError) {
      console.error("Signup failed", signupError);
      setError("Sign up failed. Please try again.");
      toast.error("Sign up failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="care-container grid min-h-[70vh] place-items-center py-10 sm:py-16">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_30px_80px_-48px_rgba(24,45,70,.4)] md:grid-cols-[.9fr_1.1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#eaf2fb] p-9 md:flex lg:p-12"><div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border-[36px] border-white/50" /><div className="relative"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-blue-700 shadow-sm"><HeartHandshake size={24} aria-hidden="true" /></span><p className="care-kicker mt-7">A better way to plan care</p><h1 className="mt-3 max-w-sm text-4xl font-semibold leading-tight tracking-tight text-[#142b3d]">Make room for the help you need.</h1><p className="mt-4 max-w-sm text-sm leading-7 text-slate-600">Find family support, keep care details close, and see what is happening with every booking.</p></div><div className="relative flex items-center gap-2 text-xs font-semibold text-slate-600"><ShieldCheck size={16} className="text-emerald-700" aria-hidden="true" />Your account is for your care plans and contact details.</div></aside>
        <div className="p-6 sm:p-10 lg:p-12"><p className="care-kicker">Get started</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Create your account</h2><p className="mt-2 text-sm leading-6 text-slate-600">A few details help us keep your care requests connected.</p>
          <form onSubmit={handleSubmit} className="mt-7 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor="signup-name" className="mb-2 block text-sm font-semibold text-slate-700">Full name</label><input id="signup-name" name="name" value={form.name} onChange={updateField} className="care-field" type="text" autoComplete="name" maxLength={100} required /></div>
            <div><label htmlFor="signup-email" className="mb-2 block text-sm font-semibold text-slate-700">Email</label><input id="signup-email" name="email" value={form.email} onChange={updateField} className="care-field" type="email" autoComplete="email" required /></div>
            <div><label htmlFor="signup-contact" className="mb-2 block text-sm font-semibold text-slate-700">Contact number</label><input id="signup-contact" name="contact" value={form.contact} onChange={updateField} className="care-field" type="tel" autoComplete="tel" required /></div>
            <div><label htmlFor="signup-nid" className="mb-2 block text-sm font-semibold text-slate-700">National ID</label><input id="signup-nid" name="nid" value={form.nid} onChange={updateField} className="care-field" type="text" inputMode="numeric" autoComplete="off" required /></div>
            <div><label htmlFor="signup-password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label><input id="signup-password" name="password" value={form.password} onChange={updateField} className="care-field" type="password" autoComplete="new-password" minLength={6} required /><p className="mt-1 text-xs text-slate-500">Use at least 6 characters, including upper and lowercase letters.</p></div>
            {error ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:col-span-2" role="alert">{error}</p> : null}
            <button disabled={loading} type="submit" className="care-primary sm:col-span-2">{loading ? "Creating account…" : "Create account"}</button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or continue with<span className="h-px flex-1 bg-slate-200" /></div>
          <button type="button" onClick={() => signIn("google", { callbackUrl })} className="care-secondary w-full gap-2"><FcGoogle className="h-5 w-5" aria-hidden="true" />Continue with Google</button>
          <p className="mt-6 text-center text-sm text-slate-600">Already have an account? <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="font-semibold text-blue-700 hover:text-blue-900">Sign in</Link></p>
        </div>
      </div>
    </section>
  );
}
