"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Trash2,
  Info,
  Link2,
  X,
} from "lucide-react";

const DialogContext = createContext(null);

let activeHandler = null;

function enqueueDialog(config) {
  if (typeof activeHandler === "function") {
    return activeHandler(config);
  }
  return Promise.resolve(config.kind === "confirm" ? false : null);
}

export function siteConfirm(optionsOrMessage) {
  const opts =
    typeof optionsOrMessage === "string"
      ? { message: optionsOrMessage }
      : optionsOrMessage || {};
  const msgLower = String(opts.message || "").toLowerCase();
  const inferredType =
    opts.type ||
    (msgLower.includes("delete") || msgLower.includes("remove")
      ? "delete"
      : "warning");

  return enqueueDialog({
    kind: "confirm",
    title:
      opts.title ||
      (inferredType === "delete" ? "Confirm Deletion" : "Confirm Action"),
    message: opts.message || "Are you sure you want to proceed?",
    type: inferredType,
    confirmText:
      opts.confirmText || (inferredType === "delete" ? "Delete" : "Confirm"),
    cancelText: opts.cancelText || "Cancel",
  });
}

export function siteAlert(optionsOrMessage) {
  const opts =
    typeof optionsOrMessage === "string"
      ? { message: optionsOrMessage }
      : optionsOrMessage || {};
  const msgLower = String(opts.message || "").toLowerCase();
  const inferredType =
    opts.type ||
    (msgLower.includes("fail") ||
    msgLower.includes("error") ||
    msgLower.includes("required") ||
    msgLower.includes("could not") ||
    msgLower.includes("not found") ||
    msgLower.includes("please select")
      ? "error"
      : "info");

  return enqueueDialog({
    kind: "alert",
    title:
      opts.title ||
      (inferredType === "error"
        ? "Action Notice"
        : inferredType === "success"
        ? "Success"
        : "Information"),
    message: opts.message || "",
    type: inferredType,
    confirmText: opts.okText || "OK",
  });
}

export function sitePrompt(optionsOrMessage, defaultValue = "") {
  const opts =
    typeof optionsOrMessage === "string"
      ? { message: optionsOrMessage, defaultValue }
      : optionsOrMessage || {};

  return enqueueDialog({
    kind: "prompt",
    title: opts.title || "Enter Details",
    message: opts.message || "",
    defaultValue: opts.defaultValue ?? defaultValue ?? "",
    placeholder: opts.placeholder || "https://...",
    type: opts.type || "link",
    confirmText: opts.confirmText || "Apply",
    cancelText: opts.cancelText || "Cancel",
  });
}

export function useSiteDialog() {
  return useContext(DialogContext);
}

export default function SiteDialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [inputValue, setInputValue] = useState("");
  const queueRef = useRef([]);
  const resolverRef = useRef(null);
  const inputRef = useRef(null);

  const showNext = useCallback(() => {
    if (queueRef.current.length === 0) {
      setDialog(null);
      resolverRef.current = null;
      return;
    }
    const next = queueRef.current.shift();
    resolverRef.current = next.resolve;
    setInputValue(next.config.defaultValue || "");
    setDialog(next.config);
  }, []);

  useEffect(() => {
    activeHandler = (config) =>
      new Promise((resolve) => {
        queueRef.current.push({ config, resolve });
        if (!resolverRef.current) {
          showNext();
        }
      });

    return () => {
      activeHandler = null;
    };
  }, [showNext]);

  useEffect(() => {
    if (dialog?.kind === "prompt") {
      const t = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 30);
      return () => clearTimeout(t);
    }
  }, [dialog]);

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) resolve(result);
    showNext();
  }, [showNext]);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeWith(dialog.kind === "confirm" ? false : dialog.kind === "prompt" ? null : undefined);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, closeWith]);

  const iconMap = {
    accept: <CheckCircle2 className="w-9 h-9 text-emerald-600" />,
    success: <CheckCircle2 className="w-9 h-9 text-emerald-600" />,
    reject: <XCircle className="w-9 h-9 text-rose-600" />,
    error: <XCircle className="w-9 h-9 text-rose-600" />,
    delete: <Trash2 className="w-9 h-9 text-rose-600" />,
    warning: <AlertTriangle className="w-9 h-9 text-amber-500" />,
    info: <Info className="w-9 h-9 text-[var(--ink)]" />,
    link: <Link2 className="w-9 h-9 text-[var(--iris)]" />,
  };

  const btnBgMap = {
    accept: "bg-emerald-600 hover:bg-emerald-700 text-white",
    success: "bg-emerald-600 hover:bg-emerald-700 text-white",
    reject: "bg-rose-600 hover:bg-rose-700 text-white",
    error: "bg-rose-600 hover:bg-rose-700 text-white",
    delete: "bg-rose-600 hover:bg-rose-700 text-white",
    warning: "bg-[var(--iris)] hover:bg-[var(--iris-dark)] text-white",
    info: "bg-[var(--ink)] hover:bg-[var(--iris-dark)] text-white",
    link: "bg-[var(--ink)] hover:bg-[var(--iris-dark)] text-white",
  };

  return (
    <DialogContext.Provider
      value={{ confirm: siteConfirm, alert: siteAlert, prompt: sitePrompt }}
    >
      {children}

      <AnimatePresence>
        {dialog && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              role="dialog"
              aria-modal="true"
              className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 relative text-center"
            >
              <button
                type="button"
                aria-label="Close modal"
                onClick={() =>
                  closeWith(
                    dialog.kind === "confirm"
                      ? false
                      : dialog.kind === "prompt"
                      ? null
                      : undefined
                  )
                }
                className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto shadow-inner">
                {iconMap[dialog.type] || iconMap.warning}
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-extrabold font-serif text-slate-900 leading-tight">
                  {dialog.title}
                </h3>
                {dialog.message && (
                  <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed whitespace-pre-line">
                    {dialog.message}
                  </p>
                )}
              </div>

              {dialog.kind === "prompt" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    closeWith(inputValue);
                  }}
                  className="space-y-4 text-left"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={dialog.placeholder}
                    className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none"
                  />
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => closeWith(null)}
                      className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-700 font-extrabold text-xs hover:bg-slate-100 transition-all cursor-pointer"
                    >
                      {dialog.cancelText}
                    </button>
                    <button
                      type="submit"
                      className={`flex-1 py-3 rounded-xl font-extrabold text-xs shadow-md transition-all cursor-pointer ${
                        btnBgMap[dialog.type] || btnBgMap.info
                      }`}
                    >
                      {dialog.confirmText}
                    </button>
                  </div>
                </form>
              )}

              {dialog.kind === "confirm" && (
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => closeWith(false)}
                    className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-700 font-extrabold text-xs hover:bg-slate-100 transition-all cursor-pointer"
                  >
                    {dialog.cancelText}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWith(true)}
                    className={`flex-1 py-3 rounded-xl font-extrabold text-xs shadow-md transition-all cursor-pointer ${
                      btnBgMap[dialog.type] || btnBgMap.warning
                    }`}
                  >
                    {dialog.confirmText}
                  </button>
                </div>
              )}

              {dialog.kind === "alert" && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => closeWith(undefined)}
                    className={`w-full py-3 rounded-xl font-extrabold text-xs shadow-md transition-all cursor-pointer ${
                      btnBgMap[dialog.type] || btnBgMap.info
                    }`}
                  >
                    {dialog.confirmText}
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DialogContext.Provider>
  );
}
