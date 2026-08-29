import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import type { GroupInfo } from "@/lib/types";

// Use a direct PrismaClient here (not the shared `db` singleton) to avoid
// stale-client issues after a schema change in the dev server.
const prisma = new PrismaClient();

const DEFAULT_GROUP_INFO = {
  id: "default",
  name: "Study Group — Admins & Members",
  description:
    "Official workspace for homework distribution, assignment alerts and announcements. Members may react but only admins post.",
  avatarUrl:
    "https://api.dicebear.com/7.x/shapes/svg?seed=studygroup&backgroundColor=25D366,128C8E&radius=20",
};

interface GroupInfoRow {
  id: string;
  name: string;
  description: string;
  avatarUrl: string;
}

// GET /api/group-info — fetch the persisted group info (or seed defaults)
export async function GET() {
  // Use raw SQL so this works even if the dev server cached an older
  // generated Prisma client (before the GroupInfo model was added).
  let rows = await prisma.$queryRaw<GroupInfoRow[]>`
    SELECT id, name, description, avatarUrl FROM GroupInfo WHERE id = 'default' LIMIT 1
  `;
  if (!rows || rows.length === 0) {
    await prisma.$executeRaw`
      INSERT INTO GroupInfo (id, name, description, avatarUrl, updatedAt)
      VALUES (${DEFAULT_GROUP_INFO.id}, ${DEFAULT_GROUP_INFO.name}, ${DEFAULT_GROUP_INFO.description}, ${DEFAULT_GROUP_INFO.avatarUrl}, datetime('now'))
    `;
    rows = await prisma.$queryRaw<GroupInfoRow[]>`
      SELECT id, name, description, avatarUrl FROM GroupInfo WHERE id = 'default' LIMIT 1
    `;
  }
  const row = rows[0];
  const info: GroupInfo = {
    name: row.name,
    description: row.description,
    avatarUrl: row.avatarUrl,
  };
  return NextResponse.json({ ok: true, info });
}

// PUT /api/group-info — upsert admin edits (name/description/avatarUrl)
export async function PUT(req: Request) {
  let body: Partial<GroupInfo>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const data: { name?: string; description?: string; avatarUrl?: string } = {};
  if (typeof body.name === "string") data.name = body.name;
  if (typeof body.description === "string") data.description = body.description;
  if (typeof body.avatarUrl === "string") data.avatarUrl = body.avatarUrl;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ ok: false, error: "No fields to update" }, { status: 400 });
  }

  // Upsert via raw SQL (same dev-cache workaround as GET).
  const name = data.name ?? DEFAULT_GROUP_INFO.name;
  const description = data.description ?? DEFAULT_GROUP_INFO.description;
  const avatarUrl = data.avatarUrl ?? DEFAULT_GROUP_INFO.avatarUrl;

  await prisma.$executeRaw`
    INSERT INTO GroupInfo (id, name, description, avatarUrl, updatedAt)
    VALUES ('default', ${name}, ${description}, ${avatarUrl}, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      name = COALESCE(${data.name ?? null}, name),
      description = COALESCE(${data.description ?? null}, description),
      avatarUrl = COALESCE(${data.avatarUrl ?? null}, avatarUrl),
      updatedAt = datetime('now')
  `;

  const rows = await prisma.$queryRaw<GroupInfoRow[]>`
    SELECT id, name, description, avatarUrl FROM GroupInfo WHERE id = 'default' LIMIT 1
  `;
  const row = rows[0];
  const info: GroupInfo = {
    name: row.name,
    description: row.description,
    avatarUrl: row.avatarUrl,
  };
  return NextResponse.json({ ok: true, info });
}
