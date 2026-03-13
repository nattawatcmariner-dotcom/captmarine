"use client";

import { Language } from "@/types/domain";

type Props = {
  value: Language;
  onChange: (language: Language) => void;
};

export function LanguageToggle({ value, onChange }: Props) {
  return (
    <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-1">
      <button
        type="button"
        onClick={() => onChange("th")}
        className={`rounded-full px-4 py-1 text-sm transition ${
          value === "th" ? "bg-black text-white" : "bg-transparent text-black"
        }`}
      >
        ไทย
      </button>
      <button
        type="button"
        onClick={() => onChange("en")}
        className={`rounded-full px-4 py-1 text-sm transition ${
          value === "en" ? "bg-black text-white" : "bg-transparent text-black"
        }`}
      >
        EN
      </button>
    </div>
  );
}
