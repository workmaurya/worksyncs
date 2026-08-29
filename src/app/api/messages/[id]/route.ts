import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// PATCH /api/messages/[id] — edit content, soft-delete, update status, toggle pin
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (typeof body.content === "string") {
    data.content = body.content;
    data.edited = true;
  }
  if (typeof body.deleted === "boolean") data.deleted = body.deleted;
  if (typeof body.status === "string") data.status = body.status;
  if (typeof body.pinned === "boolean") data.pinned = body.pinned;
  if (typeof body.reactions === "string") data.reactions = body.reactions;
  // readBy uses raw SQL because the dev server's cached Prisma client may not
  // know about the column (added after the initial schema).
  const readByValue: string | undefined =
    typeof body.readBy === "string" ? body.readBy : undefined;

  try {
    if (Object.keys(data).length > 0) {
      await db.message.update({ where: { id }, data });
    }
    if (readByValue !== undefined) {
      await db.$executeRaw`UPDATE Message SET readBy = ${readByValue} WHERE id = ${id}`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

// DELETE /api/messages/[id] — hard delete (rarely used; prefer PATCH deleted:true)
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await db.message.update({ where: { id }, data: { deleted: true, content: "" } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
