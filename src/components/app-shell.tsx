"use client";

import { useEffect, useMemo, useState } from "react";
import { FileUploadBox } from "@/components/file-upload-box";
import { LanguageToggle } from "@/components/language-toggle";
import { ModuleCard } from "@/components/module-card";
import { dictionaries } from "@/lib/i18n";
import { DraftPayload, Language, ObservationDraft, TankerType, VesselForm } from "@/types/domain";

type CertificateRow = {
  certificate: string;
  issueDate: string;
  expiryDate: string;
  annual: string;
  intermediate: string;
  observation: string;
};

type SavedDraftItem = {
  id: number;
  documentNo: string;
  vesselName: string;
  imoNumber: string;
  tankerType: string;
  createdAt: string;
};

const tankerTypes: TankerType[] = [
  "Oil Tanker",
  "Chemical Tanker",
  "Oil & Chemical Tanker",
  "Product Tanker",
];

const defaultVessel: VesselForm = {
  vesselName: "",
  imoNumber: "",
  tankerType: "",
};

type TabKey =
  | "hvpq"
  | "certificate"
  | "crew"
  | "piq"
  | "photo"
  | "q88"
  | "pre-sire"
  | "observations"
  | "summary";

type ViewMode = "manage" | "workspace";

export function AppShell() {
  const [language, setLanguage] = useState<Language>("th");
  const [vessel, setVessel] = useState<VesselForm>(defaultVessel);
  const [docNo, setDocNo] = useState<string>("-");
  const [summaryText, setSummaryText] = useState<string>("");
  const [manualObservation, setManualObservation] = useState<string>("");
  const [observations, setObservations] = useState<ObservationDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [certificateRows, setCertificateRows] = useState<CertificateRow[]>([
    {
      certificate: "Cargo Ship Safety Equipment Certificate",
      issueDate: "",
      expiryDate: "",
      annual: "",
      intermediate: "",
      observation: "",
    },
  ]);
  const [hvpqFlag, setHvpqFlag] = useState("");
  const [piqFlag, setPiqFlag] = useState("");
  const [activeTab, setActiveTab] = useState<TabKey>("hvpq");
  const [viewMode, setViewMode] = useState<ViewMode>("manage");
  const [selectedDraft, setSelectedDraft] = useState<SavedDraftItem | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SavedDraftItem[]>([]);
  const [savedDraftsLoading, setSavedDraftsLoading] = useState(false);
  const [deletingDraftId, setDeletingDraftId] = useState<number | null>(null);
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("gpt-4.1-mini");
  const [aiBaseUrl, setAiBaseUrl] = useState("https://api.openai.com/v1");
  const [preSireAnswers, setPreSireAnswers] = useState<Record<string, string>>({
    q1: "",
    q2: "",
    q3: "",
  });

  const t = dictionaries[language];

  const payload: DraftPayload = useMemo(
    () => ({
      vessel,
      sectionData: {
        hvpq: { expectedFlag: hvpqFlag },
        piq: { expectedFlag: piqFlag },
        certificate: {
          issueDate: certificateRows[0]?.issueDate,
          expiryDate: certificateRows[0]?.expiryDate,
          rows: certificateRows,
        },
        preSireAnswers,
      },
      observationDrafts: observations,
    }),
    [vessel, hvpqFlag, piqFlag, certificateRows, preSireAnswers, observations],
  );

  const fetchSavedDrafts = async () => {
    setSavedDraftsLoading(true);
    const response = await fetch("/api/draft/list", { method: "GET" });
    const result = await response.json();

    if (!response.ok) {
      setSavedDraftsLoading(false);
      return;
    }

    setSavedDrafts(result.drafts ?? []);
    setSavedDraftsLoading(false);
  };

  useEffect(() => {
    void fetchSavedDrafts();
  }, []);

  const onSaveDraft = async () => {
    setBusy(true);
    const response = await fetch("/api/draft/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok) {
      alert(result.error ?? "Save failed");
      setBusy(false);
      return;
    }

    setDocNo(result.documentNo);
    setObservations(result.observations ?? observations);
    await fetchSavedDrafts();
    setBusy(false);
  };

  const onOpenDraft = (item: SavedDraftItem) => {
    setSelectedDraft(item);
    setDocNo(item.documentNo);
    setVessel({
      vesselName: item.vesselName ?? "",
      imoNumber: item.imoNumber ?? "",
      tankerType: (item.tankerType as TankerType) || "",
    });
    setViewMode("workspace");
    setActiveTab("hvpq");
  };

  const onGenerateSummary = async () => {
    setBusy(true);
    const headers: HeadersInit = { "Content-Type": "application/json" };

    if (aiApiKey.trim()) {
      headers["x-ai-api-key"] = aiApiKey.trim();
    }

    if (aiModel.trim()) {
      headers["x-ai-model"] = aiModel.trim();
    }

    if (aiBaseUrl.trim()) {
      headers["x-ai-base-url"] = aiBaseUrl.trim();
    }

    const response = await fetch("/api/summary", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) {
      alert(result.error ?? "Generate failed");
      setBusy(false);
      return;
    }

    setSummaryText(result.summary);
    setObservations(result.observations ?? observations);
    setBusy(false);
  };

  const downloadReport = async (type: "csv" | "xlsx") => {
    const response = await fetch("/api/export/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: certificateRows, type }),
    });

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = type === "csv" ? "certificate-report.csv" : "certificate-report.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const addManualObservation = () => {
    if (!manualObservation.trim()) return;
    setObservations((prev) => [
      ...prev,
      { module: "pre-sire", severity: "medium", text: manualObservation.trim() },
    ]);
    setManualObservation("");
  };

  const onDeleteDraft = async (item: SavedDraftItem) => {
    const confirmed = window.confirm(`Delete ${item.documentNo} (${item.vesselName || "N/A"})?`);
    if (!confirmed) return;

    setDeletingDraftId(item.id);
    const response = await fetch("/api/draft/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    });
    const result = await response.json();

    if (!response.ok) {
      alert(result.error ?? "Delete failed");
      setDeletingDraftId(null);
      return;
    }

    if (docNo === item.documentNo) {
      setDocNo("-");
    }

    if (selectedDraft?.id === item.id) {
      setSelectedDraft(null);
      setViewMode("manage");
    }

    await fetchSavedDrafts();
    setDeletingDraftId(null);
  };

  const tabItems: Array<{ key: TabKey; label: string }> = [
    { key: "hvpq", label: t.moduleTitles.hvpq },
    { key: "certificate", label: t.moduleTitles.certificate },
    { key: "crew", label: t.moduleTitles.crew },
    { key: "piq", label: t.moduleTitles.piq },
    { key: "photo", label: t.moduleTitles.photo },
    { key: "q88", label: t.moduleTitles.q88 },
    { key: "pre-sire", label: t.moduleTitles["pre-sire"] },
    { key: "observations", label: t.observationsTitle },
    { key: "summary", label: t.aiSummaryTitle },
  ];
  const activeIndex = tabItems.findIndex((item) => item.key === activeTab);
  const isFirstTab = activeIndex <= 0;
  const isLastTab = activeIndex >= tabItems.length - 1;

  const goToPreviousTab = () => {
    if (isFirstTab) return;
    setActiveTab(tabItems[activeIndex - 1].key);
  };

  const goToNextTab = () => {
    if (isLastTab) return;
    setActiveTab(tabItems[activeIndex + 1].key);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <header className="mb-8 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 md:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[var(--muted)]">Platform</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">{t.appName}</h1>
            <p className="mt-4 max-w-3xl text-sm text-[var(--muted)]">{t.welcome}</p>
            <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">{t.subtitle}</p>
          </div>
          <LanguageToggle value={language} onChange={setLanguage} />
        </div>
      </header>

      {viewMode === "manage" ? (
        <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 md:p-7">
          <h2 className="text-xl font-semibold">{t.createVessel}</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <input
              className="rounded-xl border border-[var(--line)] px-3 py-2"
              placeholder={t.vesselName}
              value={vessel.vesselName}
              onChange={(e) => setVessel((p) => ({ ...p, vesselName: e.target.value }))}
            />
            <input
              className="rounded-xl border border-[var(--line)] px-3 py-2"
              placeholder={t.imoNumber}
              value={vessel.imoNumber}
              onChange={(e) => setVessel((p) => ({ ...p, imoNumber: e.target.value }))}
            />
            <select
              className="rounded-xl border border-[var(--line)] px-3 py-2"
              value={vessel.tankerType}
              onChange={(e) =>
                setVessel((p) => ({ ...p, tankerType: e.target.value as TankerType }))
              }
            >
              <option value="">{t.tankerType}</option>
              {tankerTypes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={onSaveDraft}
              className="rounded-full bg-black px-5 py-2 text-sm text-white disabled:opacity-50"
            >
              {t.saveDraft}
            </button>
            <p className="self-center text-sm text-[var(--muted)]">Document No: {docNo}</p>
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--line)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold">Saved Vessels</h3>
              <button
                type="button"
                onClick={() => void fetchSavedDrafts()}
                className="rounded-full border border-black px-3 py-1 text-xs"
              >
                Refresh
              </button>
            </div>

            {savedDraftsLoading ? (
              <p className="text-sm text-[var(--muted)]">Loading saved vessels...</p>
            ) : savedDrafts.length ? (
              <div className="space-y-2">
                {savedDrafts.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{item.documentNo} - {item.vesselName || "N/A"}</p>
                        <p className="text-[var(--muted)]">
                          IMO: {item.imoNumber || "-"} | Type: {item.tankerType || "-"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDraft(item)}
                          className="rounded-full border border-black px-3 py-1 text-xs"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          disabled={deletingDraftId === item.id}
                          onClick={() => void onDeleteDraft(item)}
                          className="rounded-full border border-red-700 px-3 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingDraftId === item.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--muted)]">No saved vessels yet.</p>
            )}
          </div>
        </section>
      ) : (
        <section className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
          <aside className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-4 md:sticky md:top-6">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">Sections</p>
            <nav className="mt-3 flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
              {tabItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`whitespace-nowrap rounded-xl border px-3 py-2 text-left text-sm transition md:w-full ${
                    activeTab === item.key
                      ? "border-black bg-black text-white"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--foreground)] hover:border-black"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </aside>

          <div>
            <section className="mb-5 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">Selected Vessel</p>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedDraft?.documentNo ?? docNo} - {selectedDraft?.vesselName || vessel.vesselName || "N/A"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode("manage")}
                  className="rounded-full border border-black px-4 py-1 text-xs"
                >
                  Back to Vessel List
                </button>
              </div>
            </section>

          {activeTab === "hvpq" ? (
            <ModuleCard
              title={t.moduleTitles.hvpq}
              description="1. Import HVPQ PDF and cross-check with Vessel Certificate and Q88 using AI."
            >
              <FileUploadBox
                title="HVPQ PDF"
                accept="application/pdf"
                maxFiles={10}
                folder="hvpq"
                helper="Upload HVPQ and let AI detect inconsistencies with PIQ, Q88, and certificates."
                requestHeaders={{
                  "x-ai-api-key": aiApiKey.trim(),
                  "x-ai-model": aiModel.trim(),
                  "x-ai-base-url": aiBaseUrl.trim(),
                }}
                onUploaded={(result) => {
                  const items = Array.isArray(result.analysisObservations)
                    ? result.analysisObservations
                    : [];

                  if (!items.length) return;

                  const mapped = items
                    .map((item) => {
                      const severity = item.severity as "low" | "medium" | "high";
                      if (!item.text?.trim()) return null;
                      return {
                        module: "hvpq" as const,
                        severity,
                        text: item.text.trim(),
                      };
                    })
                    .filter(
                      (
                        item,
                      ): item is {
                        module: "hvpq";
                        severity: "low" | "medium" | "high";
                        text: string;
                      } => item !== null,
                    );

                  if (!mapped.length) return;

                  setObservations((prev) => [...prev, ...mapped]);
                  setActiveTab("observations");
                }}
              />
              <input
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
                placeholder="Flag state from HVPQ"
                value={hvpqFlag}
                onChange={(e) => setHvpqFlag(e.target.value)}
              />
            </ModuleCard>
          ) : null}

          {activeTab === "certificate" ? (
            <ModuleCard
              title={t.moduleTitles.certificate}
              description="2. Support up to 200 PDF certificates, date checks, and data-link validation."
            >
              <FileUploadBox
                title="Certificate PDF"
                accept="application/pdf"
                maxFiles={200}
                folder="certificate"
                helper="Issue date, Expiry date, Annual, Intermediate are validated by AI rules."
              />

              {certificateRows.map((row, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-6">
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    value={row.certificate}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].certificate = e.target.value;
                      setCertificateRows(copy);
                    }}
                    placeholder="Certificate"
                  />
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    type="date"
                    value={row.issueDate}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].issueDate = e.target.value;
                      setCertificateRows(copy);
                    }}
                  />
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    type="date"
                    value={row.expiryDate}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].expiryDate = e.target.value;
                      setCertificateRows(copy);
                    }}
                  />
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    value={row.annual}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].annual = e.target.value;
                      setCertificateRows(copy);
                    }}
                    placeholder="Annual"
                  />
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    value={row.intermediate}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].intermediate = e.target.value;
                      setCertificateRows(copy);
                    }}
                    placeholder="Intermediate"
                  />
                  <input
                    className="rounded-xl border border-[var(--line)] px-2 py-2 text-sm"
                    value={row.observation}
                    onChange={(e) => {
                      const copy = [...certificateRows];
                      copy[index].observation = e.target.value;
                      setCertificateRows(copy);
                    }}
                    placeholder="Observation"
                  />
                </div>
              ))}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCertificateRows((prev) => [
                      ...prev,
                      {
                        certificate: "",
                        issueDate: "",
                        expiryDate: "",
                        annual: "",
                        intermediate: "",
                        observation: "",
                      },
                    ])
                  }
                  className="rounded-full border border-black px-4 py-1 text-xs"
                >
                  + Add certificate line
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport("csv")}
                  className="rounded-full border border-black px-4 py-1 text-xs"
                >
                  {t.exportCSV}
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport("xlsx")}
                  className="rounded-full border border-black px-4 py-1 text-xs"
                >
                  {t.exportExcel}
                </button>
              </div>
            </ModuleCard>
          ) : null}

          {activeTab === "crew" ? (
            <ModuleCard
              title={t.moduleTitles.crew}
              description="3. Upload crew list PDF and evaluate experience matrix against SIRE2.0 expectations."
            >
              <FileUploadBox
                title="Crew List PDF"
                accept="application/pdf"
                maxFiles={20}
                folder="crew"
                helper="AI reviews Year with operator, Year in rank, Year in tanker type, total tanker years, and join date."
              />
            </ModuleCard>
          ) : null}

          {activeTab === "piq" ? (
            <ModuleCard
              title={t.moduleTitles.piq}
              description="4. Import PIQ PDF and run consistency check with Vessel Certificate and Q88."
            >
              <FileUploadBox
                title="PIQ PDF"
                accept="application/pdf"
                maxFiles={10}
                folder="piq"
                helper="AI highlights data mismatch as observation draft in red for quick follow-up."
              />
              <input
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
                placeholder="Flag state from PIQ"
                value={piqFlag}
                onChange={(e) => setPiqFlag(e.target.value)}
              />
            </ModuleCard>
          ) : null}

          {activeTab === "photo" ? (
            <ModuleCard
              title={t.moduleTitles.photo}
              description="5. Upload vessel photographs and auto-sort by SIRE2.0 vessel photo list."
            >
              <FileUploadBox
                title="Vessel Photo"
                accept="image/*"
                maxFiles={100}
                folder="photograph"
                helper="Images are grouped by category order for pre-inspection evidence control."
              />
            </ModuleCard>
          ) : null}

          {activeTab === "q88" ? (
            <ModuleCard
              title={t.moduleTitles.q88}
              description="Q88 version 6 upload supports PDF and Word for cross-checking all core vessel data."
            >
              <FileUploadBox
                title="Q88 v6"
                accept="application/pdf,.doc,.docx"
                maxFiles={10}
                folder="q88"
                helper="Use Q88 as reference baseline for HVPQ, PIQ, and certificate consistency checks."
              />
            </ModuleCard>
          ) : null}

          {activeTab === "pre-sire" ? (
            <ModuleCard
              title={t.moduleTitles["pre-sire"]}
              description="6. Capture expected evidence and negative observation points from SIRE2.0 questionnaire."
            >
              <textarea
                className="min-h-24 w-full rounded-xl border border-[var(--line)] p-3"
                placeholder="Expect evidence focus"
                value={preSireAnswers.q1}
                onChange={(e) => setPreSireAnswers((p) => ({ ...p, q1: e.target.value }))}
              />
              <textarea
                className="min-h-24 w-full rounded-xl border border-[var(--line)] p-3"
                placeholder="Negative observation focus"
                value={preSireAnswers.q2}
                onChange={(e) => setPreSireAnswers((p) => ({ ...p, q2: e.target.value }))}
              />
              <div className="flex gap-2">
                <input
                  className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
                  placeholder="Add manual observation draft"
                  value={manualObservation}
                  onChange={(e) => setManualObservation(e.target.value)}
                />
                <button
                  type="button"
                  onClick={addManualObservation}
                  className="rounded-full border border-black px-4 text-sm"
                >
                  Add
                </button>
              </div>
            </ModuleCard>
          ) : null}

          {activeTab === "observations" ? (
            <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 md:p-7">
              <h3 className="text-lg font-semibold">{t.observationsTitle}</h3>
              <div className="mt-3 space-y-2">
                {observations.length ? (
                  observations.map((item, index) => (
                    <p
                      key={`${item.text}-${index}`}
                      className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
                    >
                      [{item.module}] {item.text}
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-[var(--muted)]">{t.noObservation}</p>
                )}
              </div>
            </section>
          ) : null}

          {activeTab === "summary" ? (
            <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 md:p-7">
              <h3 className="text-lg font-semibold">{t.aiSummaryTitle}</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <input
                  type="password"
                  className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  placeholder="AI API Key (required when using external AI)"
                  value={aiApiKey}
                  onChange={(e) => setAiApiKey(e.target.value)}
                />
                <input
                  className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  placeholder="Model (e.g. gpt-4.1-mini)"
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                />
                <input
                  className="md:col-span-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  placeholder="Base URL (e.g. https://api.openai.com/v1)"
                  value={aiBaseUrl}
                  onChange={(e) => setAiBaseUrl(e.target.value)}
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onGenerateSummary}
                  className="rounded-full bg-black px-4 py-1 text-xs text-white disabled:opacity-50"
                >
                  Generate Summary
                </button>
              </div>
              <textarea
                className="mt-3 min-h-56 w-full rounded-xl border border-[var(--line)] p-3 text-sm"
                value={summaryText}
                readOnly
              />
              <button
                type="button"
                className="mt-3 rounded-full border border-black px-4 py-1 text-xs"
                onClick={() => navigator.clipboard.writeText(summaryText)}
              >
                Copy
              </button>
            </section>
          ) : null}

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-4 py-3">
            <p className="text-xs text-[var(--muted)]">
              Step {activeIndex + 1} of {tabItems.length}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={goToPreviousTab}
                disabled={isFirstTab}
                className="rounded-full border border-black px-4 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={goToNextTab}
                disabled={isLastTab}
                className="rounded-full bg-black px-4 py-1 text-xs text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
          </div>
        </section>
      )}
    </main>
  );
}
