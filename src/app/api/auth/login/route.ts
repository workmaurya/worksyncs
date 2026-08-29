import { NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";

// Strict credential-matching login endpoint.
// Returns the sanitized user object on success; 401 on any mismatch.
export async function POST(req: Request) {
  let body: { name?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid credentials, access denied" },
      { status: 400 }
    );
  }

  const name = (body.name ?? "").trim();
  const password = body.password ?? "";

  if (!name || !password) {
    return NextResponse.json(
      { ok: false, error: "Invalid credentials, access denied" },
      { status: 401 }
    );
  }

  const user = authenticate(name, password);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Invalid credentials, access denied" },
      { status: 401 }
    );
  }

  // never return the password
  const { password: _pw, ...safe } = user;
  return NextResponse.json({ ok: true, user: safe });
}
