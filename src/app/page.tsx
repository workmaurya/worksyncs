"use client";

import dynamic from "next/dynamic";

// The whole app is client-side (auth state in Zustand). Load the gate via
// dynamic import to avoid SSR/hydration mismatch on the persisted session.
const LoginGate = dynamic(
  () => import("@/components/auth/login-gate").then((m) => m.LoginGate),
  { ssr: false }
);

export default function Home() {
  return <LoginGate />;
}
