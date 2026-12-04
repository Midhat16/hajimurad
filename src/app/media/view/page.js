"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  ExternalLink,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronUp,
  ChevronDown,
  RotateCcw,
} from "lucide-react";

function getGoogleDrivePreviewUrl(url) {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes("drive.google.com")) return "";
    const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (fileMatch?.[1]) {
      return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
    }
    const idParam = parsed.searchParams.get("id");
    if (idParam) {
      return `https://drive.google.com/file/d/${idParam}/preview`;
    }
  } catch {
    return "";
  }
  return "";
}

function getDownloadUrl(url) {
  if (!url) return "#";
  if (
    url.includes("res.cloudinary.com") &&
    url.includes("/upload/") &&
    !url.includes("/upload/fl_attachment")
  ) {
    return url.replace("/upload/", "/upload/fl_attachment/");
  }
  return url;
}

function isMobileBrowser() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iP(hone|od|ad)|Android|Mobile/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  );
}

function loadPdfJs() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return Promise.resolve(window.pdfjsLib);
  }
  if (window.__pdfjsLoadPromise) {
    return window.__pdfjsLoadPromise;
  }

  window.__pdfjsLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/pdfjs/pdf.min.mjs";
    script.dataset.pdfjs = "true";
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        resolve(window.pdfjsLib);
      } else {
        reject(new Error("PDF viewer failed to initialize."));
      }
    };
    script.onerror = () => {
      window.__pdfjsLoadPromise = null;
      reject(new Error("Failed to load PDF viewer script."));
    };
    document.head.appendChild(script);
  });

  return window.__pdfjsLoadPromise;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  targetWidth,
  defaultAspect,
  shouldRender,
  onRegisterEl,
  onVisible,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [pageRatio, setPageRatio] = useState(defaultAspect);
  const [rendered, setRendered] = useState(false);

  const setRef = useCallback(
    (node) => {
      wrapperRef.current = node;
      onRegisterEl(pageNumber, node);
    },
    [onRegisterEl, pageNumber]
  );

  // Observe visibility to update current page counter & trigger lazy rendering
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            onVisible(pageNumber, entry.intersectionRatio);
          }
        }
      },
      { threshold: [0.1, 0.5] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  // Render or release canvas based on sliding window around active viewport
  useEffect(() => {
    let cancelled = false;

    const clearCanvas = () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      setRendered(false);
    };

    if (!pdfDoc || !shouldRender || targetWidth <= 0) {
      clearCanvas();
      return;
    }

    async function drawPage() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.height / baseViewport.width;
        setPageRatio(ratio);

        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
        }

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        const renderContext = {
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) {
          setRendered(true);
        }
      } catch (err) {
        if (err?.name !== "RenderingCancelledException" && !cancelled) {
          console.warn(`PDF page ${pageNumber} render notice:`, err);
        }
      }
    }

    drawPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, targetWidth, shouldRender]);

  const heightPx = Math.round(targetWidth * pageRatio);

  return (
    <div
      ref={setRef}
      data-page={pageNumber}
      style={{ width: `${targetWidth}px`, minHeight: `${heightPx}px` }}
      className="relative mx-auto bg-white shadow-xl rounded-sm overflow-hidden flex items-center justify-center"
    >
      <canvas ref={canvasRef} className="block" />
      {!rendered && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 text-slate-500 gap-2">
          <div className="w-6 h-6 border-2 border-[#1E1433] border-t-transparent rounded-full animate-spin" />
          <span className="text-[11px] font-bold uppercase tracking-wider">
            Page {pageNumber}
          </span>
        </div>
      )}
    </div>
  );
}

function PdfViewerClient() {
  const searchParams = useSearchParams();
  const rawUrl = searchParams.get("url");

  let decodedUrl = "";
  if (rawUrl) {
    try {
      decodedUrl = decodeURIComponent(rawUrl).trim();
    } catch {
      decodedUrl = rawUrl.trim();
    }
  }

  const drivePreviewUrl = getGoogleDrivePreviewUrl(decodedUrl);
  const downloadUrl = getDownloadUrl(decodedUrl);

  const scrollContainerRef = useRef(null);
  const pageRefs = useRef(new Map());

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [defaultAspect, setDefaultAspect] = useState(1.414);
  const [containerWidth, setContainerWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState(drivePreviewUrl ? "iframe" : "loading"); // loading | pdfjs | iframe | error
  const [fallbackSrc, setFallbackSrc] = useState(drivePreviewUrl);
  const [errorMsg, setErrorMsg] = useState("");

  // Measure available width responsively for mobile & desktop
  useEffect(() => {
    const updateWidth = () => {
      const el = scrollContainerRef.current;
      const available = el ? el.clientWidth : window.innerWidth;
      setContainerWidth(Math.max(260, available - 24));
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  // Load PDF via PDF.js (cross-device canvas renderer for iPhone, Android, Desktop)
  useEffect(() => {
    if (!decodedUrl || drivePreviewUrl) return;

    let cancelled = false;
    let loadingTask = null;
    let loadedDoc = null;

    async function initPdf() {
      setStatus("loading");
      setErrorMsg("");

      try {
        const pdfjsLib = await loadPdfJs();
        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({
          url: decodedUrl,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        });

        const doc = await loadingTask.promise;
        if (cancelled) {
          doc.destroy?.();
          return;
        }
        loadedDoc = doc;

        const firstPage = await doc.getPage(1);
        if (cancelled) return;
        const vp = firstPage.getViewport({ scale: 1 });
        if (vp.width > 0 && vp.height > 0) {
          setDefaultAspect(vp.height / vp.width);
        }

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setStatus("pdfjs");
      } catch (err) {
        if (cancelled) return;
        console.warn("PDF.js load notice, falling back:", err);
        // Fallback for third-party hosts blocking CORS: Google Docs Viewer on mobile, iframe on desktop
        if (isMobileBrowser()) {
          setFallbackSrc(
            `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(decodedUrl)}`
          );
        } else {
          setFallbackSrc(decodedUrl);
        }
        setErrorMsg(err?.message || "Could not load document inline.");
        setStatus("iframe");
      }
    }

    initPdf();

    return () => {
      cancelled = true;
      try {
        loadingTask?.destroy?.();
      } catch {}
      try {
        loadedDoc?.destroy?.();
      } catch {}
    };
  }, [decodedUrl, drivePreviewUrl]);

  const registerPageEl = useCallback((pageNum, el) => {
    if (el) {
      pageRefs.current.set(pageNum, el);
    } else {
      pageRefs.current.delete(pageNum);
    }
  }, []);

  const handlePageVisible = useCallback((pageNum) => {
    setCurrentPage((prev) => (prev === pageNum ? prev : pageNum));
  }, []);

  const jumpToPage = (targetPage) => {
    const clamped = Math.max(1, Math.min(numPages || 1, targetPage));
    setCurrentPage(clamped);
    const el = pageRefs.current.get(clamped);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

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

  const basePageWidth = Math.min(containerWidth || 340, 880);
  const targetWidth = Math.max(240, Math.round(basePageWidth * zoom));

  return (
    <div className="w-screen h-[100dvh] bg-slate-950 flex flex-col font-sans overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-[#5EEAD4] shrink-0" />
          <span className="text-white text-xs font-extrabold uppercase tracking-wider truncate">
            PDF Document
          </span>
          {status === "pdfjs" && numPages > 0 && (
            <span className="text-[11px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-md whitespace-nowrap">
              {currentPage} / {numPages}
            </span>
          )}
        </div>

        {/* Page & Zoom Controls */}
        {status === "pdfjs" && numPages > 0 && (
          <div className="flex items-center gap-1 bg-slate-800/80 rounded-lg px-1.5 py-1 border border-slate-700">
            <button
              type="button"
              onClick={() => jumpToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Previous page"
              className="p-1 text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => jumpToPage(currentPage + 1)}
              disabled={currentPage >= numPages}
              aria-label="Next page"
              className="p-1 text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <span className="w-px h-4 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              disabled={zoom <= 0.75}
              aria-label="Zoom out"
              className="p-1 text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold text-slate-200 px-1 min-w-[40px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}
              disabled={zoom >= 2.25}
              aria-label="Zoom in"
              className="p-1 text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Reset zoom"
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Open Direct / Download Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={decodedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-[#5EEAD4] text-slate-950 font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 rounded-lg"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open PDF</span>
            <span className="sm:hidden">Open</span>
          </a>
          <a
            href={downloadUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-slate-200 font-bold text-[11px] uppercase tracking-wider px-3 py-1.5 border border-slate-700 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      </div>

      {/* Main Document Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-auto bg-slate-900/95 relative"
      >
        {status === "loading" && (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="w-10 h-10 border-4 border-[#5EEAD4] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-extrabold text-white uppercase tracking-wider">
              Loading PDF Pages...
            </p>
          </div>
        )}

        {status === "pdfjs" && pdfDoc && (
          <div className="py-4 px-3 space-y-4 min-w-fit mx-auto">
            {Array.from({ length: numPages }, (_, i) => {
              const pageNum = i + 1;
              // Keep a sliding window of rendered canvases around currentPage so iPhone Safari
              // never hits its GPU/canvas memory cap on large multi-page reports.
              const shouldRender = Math.abs(pageNum - currentPage) <= 5;
              return (
                <PdfPageCanvas
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  targetWidth={targetWidth}
                  defaultAspect={defaultAspect}
                  shouldRender={shouldRender}
                  onRegisterEl={registerPageEl}
                  onVisible={handlePageVisible}
                />
              );
            })}
          </div>
        )}

        {status === "iframe" && fallbackSrc && (
          <div className="w-full h-full flex flex-col">
            {errorMsg && (
              <div className="px-4 py-2 bg-slate-800 text-[11px] text-slate-300 text-center border-b border-slate-700">
                Showing external preview. If it does not appear, tap{" "}
                <a
                  href={decodedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5EEAD4] underline font-bold"
                >
                  Open PDF
                </a>
                .
              </div>
            )}
            <iframe
              src={fallbackSrc}
              title="Haji Murad Hospital Medical Publication"
              className="w-full flex-1 border-0 block bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function PdfViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-[100dvh] bg-slate-950 flex flex-col items-center justify-center font-sans">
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
