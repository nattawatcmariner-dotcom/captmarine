export type Language = "th" | "en";

export type TankerType =
  | "Oil Tanker"
  | "Chemical Tanker"
  | "Oil & Chemical Tanker"
  | "Product Tanker";

export type ModuleKey =
  | "hvpq"
  | "certificate"
  | "crew"
  | "piq"
  | "photo"
  | "q88"
  | "pre-sire";

export interface VesselForm {
  vesselName: string;
  imoNumber: string;
  tankerType: TankerType | "";
}

export interface ObservationDraft {
  module: ModuleKey;
  severity: "low" | "medium" | "high";
  text: string;
}

export interface DraftPayload {
  vessel: VesselForm;
  sectionData: Record<string, unknown>;
  observationDrafts: ObservationDraft[];
}

export interface SavedDraftResult {
  id: number;
  documentNo: string;
  savedAt: string;
}
