import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export async function GET() {
  try {
    const supabaseServer = getSupabaseServer();

    const { data, error } = await supabaseServer
      .from("draft_documents")
      .select("id, vessel_name, imo_number, tanker_type, created_at")
      .order("id", { ascending: false })
      .limit(10);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const drafts = (data ?? []).map((item) => ({
      id: item.id,
      documentNo: `CM-${String(item.id).padStart(6, "0")}`,
      vesselName: item.vessel_name,
      imoNumber: item.imo_number,
      tankerType: item.tanker_type,
      createdAt: item.created_at,
    }));

    return NextResponse.json({ drafts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load drafts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
