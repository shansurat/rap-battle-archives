"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";

function SuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const type = searchParams.get("type") || "signup";
  const next = searchParams.get("next") || "/emcees";
  const [countdown, setCountdown] = useState(3);

  const messages: Record<string, { title: string; description: string }> = {
    signup: {
      title: "Account Confirmed",
      description: "Your email has been verified. Welcome to Rap Battle Archives.",
    },
    email_change: {
      title: "Email Updated",
      description: "Your new email address has been verified successfully.",
    },
    magiclink: {
      title: "Logged In",
      description: "You have been successfully authenticated.",
    },
  };

  const { title, description } = messages[type] || messages.signup;

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.push(next);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [next, router]);

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6">
      <div className="w-full max-w-md text-center">
        {/* Success icon */}
        <div className="mb-8 flex justify-center">
          <div className="w-16 h-16 border-2 border-white flex items-center justify-center">
            <svg
              className="w-8 h-8 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="square"
                strokeLinejoin="miter"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
        </div>

        <h1 className="text-2xl font-black uppercase tracking-tight text-white mb-3">
          {title}
        </h1>
        <p className="text-sm text-neutral-400 mb-8">
          {description}
        </p>

        <p className="text-[11px] text-neutral-500 uppercase tracking-widest mb-6">
          Redirecting in {countdown}...
        </p>

        <Link
          href={next}
          className="inline-block text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400 hover:text-white transition-colors border-b border-neutral-700 hover:border-white pb-0.5"
        >
          Continue
        </Link>
      </div>
    </div>
  );
}

export default function AuthSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-svh w-full items-center justify-center">
          <div className="w-6 h-6 border-2 border-neutral-700 border-t-white animate-spin" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
