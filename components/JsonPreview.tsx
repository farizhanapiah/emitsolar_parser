"use client";

import { useState } from "react";

export default function JsonPreview({
  filename,
  data,
}: {
  filename: string;
  data: unknown;
}) {
  const [copied, setCopied] = useState(false);
  const pretty = JSON.stringify(data, null, 2);

  function download() {
    const blob = new Blob([pretty], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pretty);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="result-head">
        <strong>Parsed JSON</strong>
        <span className="fname">{filename}</span>
        <div className="actions">
          <button className="ghost" onClick={copy}>
            {copied ? "Copied ✓" : "Copy"}
          </button>
          <button className="primary" onClick={download}>
            Download
          </button>
        </div>
      </div>
      <pre className="json">{pretty}</pre>
    </div>
  );
}
