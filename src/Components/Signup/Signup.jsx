"use client";

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { postUser } from '@/actions/server/auth';

const Signup = () => {
    const params = useSearchParams();
    const router = useRouter();
    const callbackUrl = params.get("callbackUrl") || "/services";
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z]).{6,}$/;

    const [form, setForm] = useState({
        nid: "",
        name: "",
        email: "",
        contact: "",
        password: ""
    });

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        if (!passwordRegex.test(form.password)) {
            setLoading(false);
            setError("Password must be at least 6 characters with at least one uppercase and lowercase letter.");
            return;
        }

        try {
            const res = await postUser(form);

            if (res?.success) {
                const signInRes = await signIn("credentials", {
                    email: form.email,
                    password: form.password,
                    redirect: false,
                    callbackUrl
                });

                if (signInRes?.ok) {
                    toast.success("Signed up successfully");
                    router.push(callbackUrl);
                } else {
                    const message = signInRes?.error || "Account created, but automatic login failed. Please log in.";
                    setError(message);
                    toast.error(message);
                }
            } else {
                const message = res?.error || "Sign up failed";
                setError(message);
                toast.error(message);
            }
        } catch (err) {
            console.error("Signup failed", err);
            setError("Sign up failed. Please try again.");
            toast.error("Sign up failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = () => {
        signIn("google", {
            callbackUrl: callbackUrl || "/services"
        });
    }

    return (
        <div className='w-full max-w-[1440px] h-screen flex items-center'>
            <div className="bg-white text-gray-500 max-w-96 md:p-6 p-4 text-left text-sm rounded-xl shadow-[0px_0px_10px_0px] shadow-black/10 mx-auto">
                <h2 className="text-2xl font-semibold mb-6 text-center text-gray-800">Create Account</h2>
                <form onSubmit={handleSubmit}>
                    <input aria-label="NID number" name="nid" onChange={handleChange} className="w-full bg-transparent border my-3 border-gray-500/30 outline-none rounded-full py-2.5 px-4" type="tel" placeholder="Enter your NID No" required />
                    <input aria-label="Name" name="name" onChange={handleChange} className="w-full bg-transparent border my-3 border-gray-500/30 outline-none rounded-full py-2.5 px-4" type="text" placeholder="Enter your name" autoComplete="name" required />
                    <input aria-label="Email" name="email" onChange={handleChange} className="w-full bg-transparent border my-3 border-gray-500/30 outline-none rounded-full py-2.5 px-4" type="email" placeholder="Enter your email" autoComplete="email" required />
                    <input aria-label="Contact number" name="contact" onChange={handleChange} className="w-full bg-transparent border my-3 border-gray-500/30 outline-none rounded-full py-2.5 px-4" type="tel" placeholder="Enter your contact no" autoComplete="tel" required />
                    <input aria-label="Password" name="password" onChange={handleChange} className="w-full bg-transparent border mt-1 border-gray-500/30 outline-none rounded-full py-2.5 px-4 mb-4" type="password" placeholder="Enter your password" autoComplete="new-password" required />
                    {
                        error &&
                        (<p className='text-red-500 text-xs mb-3 text-justify' role="alert">{error}</p>)
                    }

                    <button disabled={loading} type="submit" className="w-full mb-3 bg-[#2563eb] font-medium py-2.5 rounded-full text-white cursor-pointer disabled:opacity-60">{loading ? "Signing Up..." : "Sign Up"}</button>
                </form>
                <p className="text-center mt-4">Already Registered? <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="text-blue-500 underline">Login</Link></p>
                <button type="button" onClick={handleGoogleLogin} className="w-full flex items-center gap-2 justify-center my-3 bg-white border border-gray-500/30 py-2.5 rounded-full text-gray-800 cursor-pointer">
                    <FcGoogle className="h-4 w-4" aria-hidden="true" />
                    Continue with Google
                </button>
            </div>
        </div>
    );
};

export default Signup;
