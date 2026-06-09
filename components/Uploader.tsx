"use client";

import { useRef, useState } from "react";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function Uploader({
  file,
  onFile,
  onParse,
  busy,
}: {
  file: File | null;
  onFile: (f: File | null) => void;
  onParse: () => void;
  busy: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function pick(files: FileList | null) {
    if (files && files.length > 0) onFile(files[0]);
  }

  return (
    <div className="card">
      <div
        className={`drop${over ? " over" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
      >
        <div style={{ fontSize: 30 }}>📄</div>
        <div className="big">Drop your TNB bill here</div>
        <div className="hint">or click to choose · PDF, PNG, JPG, or WEBP</div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => pick(e.target.files)}
        />
      </div>

      {file && (
        <div className="fileinfo">
          <span style={{ fontSize: 18 }}>🧾</span>
          <span className="name">{file.name}</span>
          <span className="size">{formatSize(file.size)}</span>
        </div>
      )}

      <div className="row">
        <button className="primary" onClick={onParse} disabled={!file || busy}>
          {busy ? (
            <>
              <span className="spinner" />
              Parsing…
            </>
          ) : (
            "Parse bill"
          )}
        </button>
        {file && !busy && (
          <button
            className="ghost"
            onClick={() => {
              onFile(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
