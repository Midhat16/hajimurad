"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, ExternalLink, Download } from "lucide-react";

function isIOSDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPhone / iPod / older iPads send a distinct UA; newer iPads send the
  // macOS UA but are touch devices, so combine UA + touch points.
  return (
    /iP(hone|od|ad)/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  );
}

function PdfViewerClient() {
  const searchParams = useSearchParams();
  const rawUrl = searchParams.get("url");

  const [decodedUrl, setDecodedUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (rawUrl) {
      try {
        const url = decodeURIComponent(rawUrl);
        setDecodedUrl(url);
      } catch (err) {
        setDecodedUrl(rawUrl);
      }
    }
    setIsIOS(isIOSDevice());
    setLoading(false);
  }, [rawUrl]);

  if (loading) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center font-sans">
        <div className="w-10 h-10 border-4 border-[#5EEAD4] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-extrabold text-white uppercase tracking-wider">
          Loading Document Viewer...
        </p>
      </div>
    );
  }

  if (!decodedUrl) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center font-sans text-white">
        <FileText className="w-12 h-12 text-slate-400 mb-3" />
        <h2 className="text-lg font-extrabold text-white">Invalid Document Link</h2>
        <p className="text-xs text-slate-400 mt-1">
          The requested document URL is missing or corrupted.
        </p>
      </div>
    );
  }

  // iOS Safari cannot page through a PDF rendered inside an <iframe> (it
  // shows at most the first page, often a blank frame for cross-origin
  // files). On iOS, hand the file to Safari's native PDF viewer through a
  // direct link instead — that viewer supports every page and zoom.
  if (isIOS) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center font-sans text-white">
        <FileText className="w-14 h-14 text-[#5EEAD4] mb-4" />
        <h2 className="text-lg font-extrabold text-white">PDF Document</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-sm">
          Tap the button below to open this document in your device&apos;s PDF
          viewer.
        </p>
        <a
          href={decodedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-2 bg-[#5EEAD4] text-slate-950 font-extrabold text-sm uppercase tracking-wider px-6 py-3"
        >
          <ExternalLink className="w-4 h-4" />
          Open PDF
        </a>
        <a
          href={decodedUrl}
          download
          className="mt-3 inline-flex items-center gap-2 text-slate-300 font-bold text-xs uppercase tracking-wider px-6 py-2 border border-slate-700"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </a>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-slate-950 flex flex-col font-sans">
      {/* Toolbar: a direct-link escape hatch on every platform, so the
          document can always be opened/downloaded outside the frame. */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <span className="inline-flex items-center gap-2 text-white text-xs font-extrabold uppercase tracking-wider truncate">
          <FileText className="w-4 h-4 text-[#5EEAD4] shrink-0" />
          PDF Document
        </span>
        <span className="inline-flex items-center gap-2 shrink-0">
          <a
            href={decodedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-[#5EEAD4] text-slate-950 font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open PDF
          </a>
          <a
            href={decodedUrl}
            download
            className="inline-flex items-center gap-1.5 text-slate-200 font-bold text-[11px] uppercase tracking-wider px-3 py-1.5 border border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>
        </span>
      </div>
      <iframe
        src={decodedUrl}
        title="Haji Murad Hospital Medical Publication"
        style={{
          width: "100%",
          flex: 1,
          border: "none",
          margin: 0,
          padding: 0,
          overflow: "hidden",
          display: "block",
        }}
      />
    </div>
  );
}

export default function PdfViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center font-sans">
          <div className="w-10 h-10 border-4 border-[#5EEAD4] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-extrabold text-white uppercase tracking-wider">
            Loading Document Viewer...
          </p>
        </div>
      }
    >
      <PdfViewerClient />
    </Suspense>
  );
}
