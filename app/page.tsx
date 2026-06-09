"use client";

import { useState } from "react";
import Uploader from "@/components/Uploader";
import JsonPreview from "@/components/JsonPreview";

type Result = { filename: string; data: unknown };

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  function reset(next: File | null) {
    setFile(next);
    setError(null);
    setResult(null);
  }

  async function parse() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/parse", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || `Request failed (${res.status}).`);
      } else {
        setResult({ filename: json.filename, data: json.data });
      }
    } catch {
      setError("Network error — could not reach the parser.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap">
      <div className="brand">
        <span className="dot">☀</span> Emit Solar <span>·</span> Bill Parser
        <small>Phase 1</small>
      </div>

      <h1>Turn a TNB bill into clean JSON.</h1>
      <p className="sub">
        Upload a TNB electricity bill as a PDF or image. We extract every field
        into a structured JSON file you can preview and download. Your bill is
        processed in memory and <strong>never stored</strong>.
      </p>

      <Uploader file={file} onFile={reset} onParse={parse} busy={busy} />

      {error && <div className="alert">{error}</div>}

      {result && <JsonPreview filename={result.filename} data={result.data} />}

      <footer>
        Emit Solar · TNB Bill Parser (Phase 1). Handles Domestik Am, Domestik ToU
        and NEM/solar bills. Bills are not stored.
      </footer>
    </div>
  );
}
