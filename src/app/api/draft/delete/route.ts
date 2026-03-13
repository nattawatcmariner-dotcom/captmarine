import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export async function POST(req: NextRequest) {
  let id: number;

  try {
    const body = (await req.json()) as { id?: number };
    id = Number(body.id);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid draft id." }, { status: 400 });
  }

  try {
    const supabaseServer = getSupabaseServer();
    const { error } = await supabaseServer.from("draft_documents").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete draft.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
