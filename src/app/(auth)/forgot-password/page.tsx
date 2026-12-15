"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      setSubmitted(true);
      toast.success("Reset instructions issued if account exists.");
    } else {
      toast.error("Could not process request");
    }
  }

  return (
    <main className="stadium-grid flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <BentoSpotlight className="p-7">
          <h1 className="font-display text-xl font-bold text-white">Reset Password</h1>
          <p className="mt-1 text-xs text-slate-400">
            Enter your account email to request a recovery link.
          </p>
          {submitted ? (
            <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              If an active account matches that email, a reset token has been generated.
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                Send Reset Link
              </Button>
            </form>
          )}
          <div className="mt-4 text-center text-xs">
            <Link href="/login" className="text-emerald-400 hover:underline">
              Back to Sign In
            </Link>
          </div>
        </BentoSpotlight>
      </div>
    </main>
  );
}
