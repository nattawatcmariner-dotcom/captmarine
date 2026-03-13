"use client";

import { useRef, useState } from "react";

type Props = {
  title: string;
  accept: string;
  maxFiles: number;
  folder: string;
  helper: string;
  requestHeaders?: Record<string, string>;
  onUploaded?: (result: {
    uploaded?: Array<{ name: string; path: string }>;
    failed?: Array<{ name: string; error: string }>;
    total?: number;
    analysisObservations?: Array<{ module: string; severity: string; text: string }>;
  }) => void;
};

export function FileUploadBox({
  title,
  accept,
  maxFiles,
  folder,
  helper,
  requestHeaders,
  onUploaded,
}: Props) {
  const [message, setMessage] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;

    if (files.length > maxFiles) {
      setMessage(`Maximum ${maxFiles} files allowed.`);
      return;
    }

    const body = new FormData();
    body.append("bucket", "sire-files");
    body.append("folder", folder);

    Array.from(files).forEach((file) => body.append("files", file));

    setBusy(true);
    setMessage("Uploading...");

    try {
      const response = await fetch("/api/uploads", {
        method: "POST",
        body,
        headers: requestHeaders,
      });
      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error ?? "Upload failed");
        return;
      }

      const failedCount = Array.isArray(result.failed) ? result.failed.length : 0;
      if (failedCount > 0) {
        setMessage(`Uploaded ${result.total} file(s), failed ${failedCount} file(s).`);
      } else {
        setMessage(`Uploaded ${result.total} file(s) successfully.`);
      }

      onUploaded?.(result);
    } catch {
      setMessage("Upload failed due to network/server error.");
    } finally {
      setBusy(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border border-[var(--line)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-medium">{title}</h4>
        <button
          type="button"
          className="rounded-full border border-black px-3 py-1 text-xs hover:bg-black hover:text-white"
          disabled={busy}
          onClick={() => {
            if (inputRef.current) {
              inputRef.current.value = "";
              inputRef.current.click();
            }
          }}
        >
          {busy ? "Uploading" : "Upload"}
        </button>
      </div>
      <p className="text-xs text-[var(--muted)]">{helper}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={(event) => void upload(event.target.files)}
      />
      {message ? <p className="text-xs text-[var(--muted)]">{message}</p> : null}
    </div>
  );
}
