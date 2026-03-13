import { ObservationDraft, VesselForm } from "@/types/domain";

export function runRuleBasedChecks(
  vessel: VesselForm,
  sectionData: Record<string, unknown>,
): ObservationDraft[] {
  const issues: ObservationDraft[] = [];
  const hvpq = sectionData.hvpq as { expectedFlag?: string } | undefined;
  const piq = sectionData.piq as { expectedFlag?: string } | undefined;
  const certificate = sectionData.certificate as
    | { expiryDate?: string; issueDate?: string }
    | undefined;

  if (!vessel.imoNumber || vessel.imoNumber.length !== 7) {
    issues.push({
      module: "hvpq",
      severity: "high",
      text: "IMO Number format is invalid (must be 7 digits).",
    });
  }

  if (hvpq?.expectedFlag && piq?.expectedFlag && hvpq.expectedFlag !== piq.expectedFlag) {
    issues.push({
      module: "piq",
      severity: "medium",
      text: "Flag state mismatch found between HVPQ and PIQ records.",
    });
  }

  if (certificate?.issueDate && certificate?.expiryDate) {
    const issue = new Date(certificate.issueDate).getTime();
    const expiry = new Date(certificate.expiryDate).getTime();
    if (!Number.isNaN(issue) && !Number.isNaN(expiry) && expiry <= issue) {
      issues.push({
        module: "certificate",
        severity: "high",
        text: "Certificate expiry date is not later than issue date.",
      });
    }
  }

  return issues;
}

export function buildSummaryText(input: {
  vessel: VesselForm;
  observations: ObservationDraft[];
}): string {
  const { vessel, observations } = input;
  const heading = [
    `Vessel: ${vessel.vesselName || "N/A"}`,
    `IMO: ${vessel.imoNumber || "N/A"}`,
    `Tanker Type: ${vessel.tankerType || "N/A"}`,
  ].join("\n");

  if (!observations.length) {
    return `${heading}\n\nSummary:\nNo critical data inconsistencies were detected in the current draft.`;
  }

  const lines = observations.map(
    (item, idx) =>
      `${idx + 1}. [${item.module.toUpperCase()}][${item.severity.toUpperCase()}] ${item.text}`,
  );

  return `${heading}\n\nSummary:\n${lines.join("\n")}\n\nAction:\nReview, validate evidence on board, and prepare closure comments before inspection.`;
}
