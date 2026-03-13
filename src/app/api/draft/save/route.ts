import { NextRequest, NextResponse } from "next/server";
import { runRuleBasedChecks } from "@/lib/ai";
import { getSupabaseServer } from "@/lib/supabase-server";
import { DraftPayload } from "@/types/domain";

export async function POST(req: NextRequest) {
  let payload: DraftPayload;

  try {
    payload = (await req.json()) as DraftPayload;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const supabaseServer = getSupabaseServer();

    const autoObservations = runRuleBasedChecks(payload.vessel, payload.sectionData);
    const observations = [...payload.observationDrafts, ...autoObservations];

    const { data: draftRow, error: draftError } = await supabaseServer
      .from("draft_documents")
      .insert({
        vessel_name: payload.vessel.vesselName,
        imo_number: payload.vessel.imoNumber,
        tanker_type: payload.vessel.tankerType,
        section_data: payload.sectionData,
        observations,
      })
      .select("id, created_at")
      .single();

    if (draftError || !draftRow) {
      return NextResponse.json(
        { error: draftError?.message ?? "Failed to save draft." },
        { status: 500 },
      );
    }

    const documentNo = `CM-${String(draftRow.id).padStart(6, "0")}`;

    return NextResponse.json({
      id: draftRow.id,
      documentNo,
      savedAt: draftRow.created_at,
      observations,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save draft.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
