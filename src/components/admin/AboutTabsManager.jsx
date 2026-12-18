"use client";

import React, { useState, useEffect } from "react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { siteConfirm } from "@/components/SiteDialogProvider";
import {
  Save,
  Plus,
  Trash2,
  Edit,
  X,
  Check,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  CheckCircle2,
  LayoutGrid,
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  Link as LinkIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ImagePicker from "@/components/admin/ImagePicker";
import PdfPicker from "@/components/admin/PdfPicker";
import VideoPicker from "@/components/admin/VideoPicker";
import UrduField from "@/components/admin/UrduField";

const ITEM_TYPES = [
  { value: "pdf", label: "PDF Document", icon: FileText },
  { value: "image", label: "Image", icon: ImageIcon },
  { value: "video", label: "Video", icon: VideoIcon },
  { value: "link", label: "Web / Google Link", icon: LinkIcon },
];

function newItemId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`;
}

function sortByOrder(list) {
  return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function withOrder(items) {
  return items.map((item, idx) => ({ ...item, order: idx + 1 }));
}

const inputCls =
  "w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-2.5 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all";
const labelCls = "text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block";

export default function AboutTabsManager() {
  const [tabs, setTabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedTick, setSavedTick] = useState(false);

  const [newTabTitle, setNewTabTitle] = useState("");
  const [newTabTitleUr, setNewTabTitleUr] = useState("");
  const [addingTab, setAddingTab] = useState(false);

  const [selectedTabId, setSelectedTabId] = useState(null);
  const [editingTabId, setEditingTabId] = useState(null);
  const [editingTabTitle, setEditingTabTitle] = useState("");
  const [editingTabTitleUr, setEditingTabTitleUr] = useState("");
  const [savingTab, setSavingTab] = useState(false);

  // Item form state (shared for add + edit)
  const [itemForm, setItemForm] = useState({
    type: "pdf",
    title: "",
    titleUr: "",
    description: "",
    descriptionUr: "",
    url: "",
  });
  const [editingItemId, setEditingItemId] = useState(null);
  const [savingItem, setSavingItem] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    let unsubFallback = null;
    try {
      const q = query(collection(db, "aboutTabs"), orderBy("order", "asc"));
      const unsub = onSnapshot(
        q,
        (snap) => {
          setTabs(sortByOrder(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
          setLoading(false);
        },
        (err) => {
          console.warn("About tabs snapshot fallback:", err);
          unsubFallback = onSnapshot(
            collection(db, "aboutTabs"),
            (snap) => {
              setTabs(sortByOrder(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
              setLoading(false);
            },
            (e) => {
              console.warn("About tabs fallback notice:", e);
              setLoading(false);
            }
          );
        }
      );
      return () => {
        unsub();
        if (unsubFallback) unsubFallback();
      };
    } catch (err) {
      console.warn("Error fetching about tabs:", err);
      setLoading(false);
    }
  }, []);

  const flashSaved = () => {
    setSavedTick(true);
    setTimeout(() => setSavedTick(false), 4000);
  };

  const reportError = (err, fallback) => {
    console.error(fallback, err);
    if (err?.code === "permission-denied" || err?.message?.includes("permission")) {
      setError(
        "Firebase Permission Error: Firestore rules do not allow this write yet. Please deploy the updated firestore.rules (which include the 'aboutTabs' collection) and try again."
      );
    } else {
      setError(err?.message || fallback);
    }
  };

  const selectedTab = tabs.find((t) => t.id === selectedTabId) || null;
  const selectedItems = selectedTab ? sortByOrder(selectedTab.items || []) : [];

  // ---------------------------------------------------------------
  // Tab operations
  // ---------------------------------------------------------------
  const handleAddTab = async (e) => {
    e.preventDefault();
    const title = newTabTitle.trim();
    if (!title) return;
    setError("");
    setAddingTab(true);
    try {
      const nextOrder = tabs.length ? Math.max(...tabs.map((t) => t.order || 0)) + 1 : 1;
      const ref = await addDoc(collection(db, "aboutTabs"), {
        title,
        titleUr: newTabTitleUr.trim(),
        order: nextOrder,
        items: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTabTitle("");
      setNewTabTitleUr("");
      setSelectedTabId(ref.id);
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to create tab.");
    } finally {
      setAddingTab(false);
    }
  };

  const handleRenameTab = async (tab) => {
    const title = editingTabTitle.trim();
    if (!title) {
      setError("Tab title cannot be empty.");
      return;
    }
    setError("");
    setSavingTab(true);
    try {
      await updateDoc(doc(db, "aboutTabs", tab.id), {
        title,
        titleUr: editingTabTitleUr.trim(),
        updatedAt: serverTimestamp(),
      });
      setEditingTabId(null);
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to rename tab.");
    } finally {
      setSavingTab(false);
    }
  };

  const handleMoveTab = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= tabs.length) return;
    const a = tabs[index];
    const b = tabs[targetIndex];
    setError("");
    setBusyAction(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "aboutTabs", a.id), { order: b.order ?? targetIndex + 1, updatedAt: serverTimestamp() });
      batch.update(doc(db, "aboutTabs", b.id), { order: a.order ?? index + 1, updatedAt: serverTimestamp() });
      await batch.commit();
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to reorder tabs.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteTab = async (tab) => {
    const itemCount = (tab.items || []).length;
    const ok = await siteConfirm({
      title: `Delete "${tab.title}"?`,
      message: `This will permanently delete "${tab.title}" and its ${itemCount} content item(s). This cannot be undone.`,
      confirmText: "Delete Tab",
      type: "danger",
    });
    if (!ok) return;
    setError("");
    setBusyAction(true);
    try {
      await deleteDoc(doc(db, "aboutTabs", tab.id));
      if (selectedTabId === tab.id) setSelectedTabId(null);
      if (editingTabId === tab.id) setEditingTabId(null);
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to delete tab.");
    } finally {
      setBusyAction(false);
    }
  };

  // ---------------------------------------------------------------
  // Item operations (items live in the selected tab document)
  // ---------------------------------------------------------------
  const persistItems = async (tab, items) => {
    await updateDoc(doc(db, "aboutTabs", tab.id), {
      items: withOrder(items),
      updatedAt: serverTimestamp(),
    });
  };

  const resetItemForm = () => {
    setItemForm({ type: "pdf", title: "", titleUr: "", description: "", descriptionUr: "", url: "" });
    setEditingItemId(null);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!selectedTab) return;
    const title = itemForm.title.trim();
    const url = (itemForm.url || "").trim();
    if (!title) {
      setError("Please enter a title for the content item.");
      return;
    }
    if (!url) {
      setError("Please upload a file or paste a link for the content item.");
      return;
    }
    setError("");
    setSavingItem(true);
    try {
      let nextItems;
      if (editingItemId) {
        nextItems = selectedItems.map((item) =>
          item.id === editingItemId
            ? { ...item, type: itemForm.type, title, titleUr: itemForm.titleUr.trim(), description: itemForm.description.trim(), descriptionUr: itemForm.descriptionUr.trim(), url }
            : item
        );
      } else {
        nextItems = [
          ...selectedItems,
          {
            id: newItemId(),
            type: itemForm.type,
            title,
            titleUr: itemForm.titleUr.trim(),
            description: itemForm.description.trim(),
            descriptionUr: itemForm.descriptionUr.trim(),
            url,
            order: selectedItems.length + 1,
          },
        ];
      }
      await persistItems(selectedTab, nextItems);
      resetItemForm();
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to save content item.");
    } finally {
      setSavingItem(false);
    }
  };

  const handleMoveItem = async (index, direction) => {
    if (!selectedTab) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedItems.length) return;
    const next = [...selectedItems];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setError("");
    setBusyAction(true);
    try {
      await persistItems(selectedTab, next);
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to reorder content items.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteItem = async (item) => {
    if (!selectedTab) return;
    const ok = await siteConfirm({
      title: "Delete Content Item?",
      message: `Delete "${item.title}" from this tab? This cannot be undone.`,
      confirmText: "Delete Item",
      type: "danger",
    });
    if (!ok) return;
    setError("");
    setBusyAction(true);
    try {
      await persistItems(selectedTab, selectedItems.filter((i) => i.id !== item.id));
      if (editingItemId === item.id) resetItemForm();
      flashSaved();
    } catch (err) {
      reportError(err, "Failed to delete content item.");
    } finally {
      setBusyAction(false);
    }
  };

  const startEditItem = (item) => {
    setEditingItemId(item.id);
    setItemForm({
      type: item.type || "pdf",
      title: item.title || "",
      titleUr: item.titleUr || "",
      description: item.description || "",
      descriptionUr: item.descriptionUr || "",
      url: item.url || "",
    });
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-md space-y-6">
      {/* Section header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[var(--fog)] text-[var(--iris)] flex items-center justify-center font-bold">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#2B1F1A]">
              Certificates &amp; Affiliations Tabs (PDFs, Images, Videos &amp; Links)
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Create tabs and items for the public Certificates &amp; Affiliations page (/about/certificates). Add PDFs, images, videos, or Google / web links with a title and description — they appear in the exact order arranged here.
            </p>
          </div>
        </div>

        <AnimatePresence>
          {savedTick && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs flex-shrink-0"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Saved Live!
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-10">
          <div className="w-8 h-8 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-bold text-[#2B1F1A]">Loading About Tabs...</p>
        </div>
      ) : (
        <>
          {/* Create tab */}
          <form onSubmit={handleAddTab} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newTabTitle}
              onChange={(e) => setNewTabTitle(e.target.value)}
              placeholder="New tab title — e.g. Audit Reports, Photo Gallery, Chairman Videos"
              className={`${inputCls} flex-1`}
            />
            <input
              type="text"
              dir="rtl"
              lang="ur"
              value={newTabTitleUr}
              onChange={(e) => setNewTabTitleUr(e.target.value)}
              placeholder="ٹیب کا اردو عنوان (اختیاری)"
              aria-label="New tab title (Urdu)"
              className={`${inputCls} flex-1`}
            />
            <button
              type="submit"
              disabled={addingTab || !newTabTitle.trim()}
              className="flex items-center justify-center gap-2 bg-[var(--ink)] text-white hover:bg-[var(--iris-dark)] px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              {addingTab ? "Creating..." : "Create Tab"}
            </button>
          </form>

          {tabs.length === 0 ? (
            <div className="bg-[var(--fog)] border border-dashed border-[var(--line)] rounded-2xl p-8 text-center space-y-2">
              <LayoutGrid className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-extrabold text-[#2B1F1A]">No Tabs Created Yet</h3>
              <p className="text-xs text-slate-500 font-medium max-w-md mx-auto">
                Create your first tab above to publish certificates, affiliations, PDFs, images, videos, or links on /about/certificates.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
              {/* Tab list */}
              <div className="lg:col-span-2 space-y-2">
                {tabs.map((tab, idx) => (
                  <div
                    key={tab.id}
                    className={`flex items-center gap-2 p-3 rounded-2xl border transition-all ${
                      selectedTabId === tab.id
                        ? "bg-[var(--fog)] border-[var(--iris)]"
                        : "bg-white border-[var(--line)] hover:border-[var(--iris)]/50"
                    }`}
                  >
                    <div className="flex flex-col flex-shrink-0">
                      <button
                        type="button"
                        disabled={busyAction || idx === 0}
                        onClick={() => handleMoveTab(idx, -1)}
                        className="p-0.5 text-slate-500 hover:text-[var(--iris)] disabled:opacity-30 cursor-pointer"
                        title="Move tab up (shows earlier on the About page)"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyAction || idx === tabs.length - 1}
                        onClick={() => handleMoveTab(idx, 1)}
                        className="p-0.5 text-slate-500 hover:text-[var(--iris)] disabled:opacity-30 cursor-pointer"
                        title="Move tab down (shows later on the About page)"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>

                    {editingTabId === tab.id ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <input
                            type="text"
                            value={editingTabTitle}
                            onChange={(e) => setEditingTabTitle(e.target.value)}
                            className="w-full min-w-0 bg-white border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#2B1F1A] focus:outline-none focus:border-[var(--iris)]"
                            autoFocus
                          />
                          <input
                            type="text"
                            dir="rtl"
                            lang="ur"
                            value={editingTabTitleUr}
                            onChange={(e) => setEditingTabTitleUr(e.target.value)}
                            placeholder="ٹیب کا اردو عنوان (اختیاری)"
                            aria-label="Tab title (Urdu)"
                            className="w-full min-w-0 bg-white border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#2B1F1A] focus:outline-none focus:border-[var(--iris)]"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingTab}
                          onClick={() => handleRenameTab(tab)}
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                          title="Save tab title"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTabId(null)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedTabId(tab.id)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                          title="Select tab to manage its content"
                        >
                          <span className="block text-xs font-extrabold text-[#2B1F1A] truncate">
                            {idx + 1}. {tab.title}
                          </span>
                          <span className="block text-[10px] font-bold text-slate-400">
                            {(tab.items || []).length} item(s) — click to manage content
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTabId(tab.id);
                            setEditingTabTitle(tab.title || "");
                            setEditingTabTitleUr(tab.titleUr || "");
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer flex-shrink-0"
                          title="Rename tab"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleDeleteTab(tab)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer flex-shrink-0 disabled:opacity-50"
                          title="Delete tab and all its content"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Items editor for the selected tab */}
              <div className="lg:col-span-3 space-y-5">
                {!selectedTab ? (
                  <div className="bg-[var(--fog)] border border-dashed border-[var(--line)] rounded-2xl p-8 text-center">
                    <p className="text-xs font-bold text-slate-500">
                      Select a tab from the list to add or edit its content items.
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#2B1F1A]">
                        Content in “{selectedTab.title}”
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Items show on the About page in this exact order. Use the arrows to rearrange them.
                      </p>
                    </div>

                    {selectedItems.length === 0 ? (
                      <p className="text-xs font-semibold text-slate-400 bg-[var(--fog)] border border-[var(--line)] rounded-xl px-4 py-3">
                        This tab has no content yet. Add the first item using the form below.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedItems.map((item, idx) => {
                          const TypeIcon =
                            ITEM_TYPES.find((t) => t.value === item.type)?.icon || FileText;
                          return (
                            <div
                              key={item.id}
                              className="flex items-center gap-2 p-3 rounded-2xl border border-[var(--line)] bg-white"
                            >
                              <div className="flex flex-col flex-shrink-0">
                                <button
                                  type="button"
                                  disabled={busyAction || idx === 0}
                                  onClick={() => handleMoveItem(idx, -1)}
                                  className="p-0.5 text-slate-500 hover:text-[var(--iris)] disabled:opacity-30 cursor-pointer"
                                  title="Move item up"
                                >
                                  <ChevronUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction || idx === selectedItems.length - 1}
                                  onClick={() => handleMoveItem(idx, 1)}
                                  className="p-0.5 text-slate-500 hover:text-[var(--iris)] disabled:opacity-30 cursor-pointer"
                                  title="Move item down"
                                >
                                  <ChevronDown className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="w-8 h-8 rounded-xl bg-[var(--fog)] text-[var(--iris)] flex items-center justify-center flex-shrink-0">
                                <TypeIcon className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-extrabold text-[#2B1F1A] truncate">
                                  {idx + 1}. {item.title}
                                </p>
                                <p className="text-[10px] font-bold text-slate-400 truncate" title={item.url}>
                                  {item.type.toUpperCase()} • {item.url}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => startEditItem(item)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer flex-shrink-0"
                                title="Edit item"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleDeleteItem(item)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer flex-shrink-0 disabled:opacity-50"
                                title="Delete item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add / edit item form */}
                    <form
                      onSubmit={handleSaveItem}
                      className="space-y-4 bg-[var(--fog)] border border-[var(--line)] rounded-2xl p-4 sm:p-5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
                          {editingItemId ? "Edit Content Item" : "Add Content Item"}
                        </h4>
                        {editingItemId && (
                          <button
                            type="button"
                            onClick={resetItemForm}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Cancel editing
                          </button>
                        )}
                      </div>

                      {/* Type selector */}
                      <div className="space-y-1.5">
                        <label className={labelCls}>Content Type *</label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {ITEM_TYPES.map(({ value, label, icon: Icon }) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setItemForm((prev) => ({ ...prev, type: value, url: "" }))}
                              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-[11px] font-extrabold transition-all cursor-pointer ${
                                itemForm.type === value
                                  ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                                  : "bg-white text-[#2B1F1A] border-[var(--line)] hover:border-[var(--iris)]"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Title + description */}
                      <div className="space-y-1.5">
                        <label className={labelCls}>Item Title *</label>
                        <input
                          type="text"
                          value={itemForm.title}
                          onChange={(e) => setItemForm((prev) => ({ ...prev, title: e.target.value }))}
                          placeholder="e.g. Annual Audit Report 2024, Hospital Tour Video"
                          className={`${inputCls} bg-white`}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className={labelCls}>Description (Optional)</label>
                        <textarea
                          value={itemForm.description}
                          onChange={(e) => setItemForm((prev) => ({ ...prev, description: e.target.value }))}
                          rows={2}
                          placeholder="Short description shown under the title on the About page"
                          className={`${inputCls} bg-white resize-none`}
                        />
                      </div>

                      <UrduField
                        label="Item Title (Urdu)"
                        name="titleUr"
                        value={itemForm.titleUr}
                        onChange={(e) => setItemForm((prev) => ({ ...prev, titleUr: e.target.value }))}
                        englishValue={itemForm.title}
                      />
                      <UrduField
                        label="Description (Urdu)"
                        name="descriptionUr"
                        value={itemForm.descriptionUr}
                        onChange={(e) => setItemForm((prev) => ({ ...prev, descriptionUr: e.target.value }))}
                        englishValue={itemForm.description}
                        rows={2}
                      />

                      {/* Media input — switches with the selected type */}
                      <div className="bg-white rounded-2xl border border-[var(--line)] p-4">
                        {itemForm.type === "pdf" && (
                          <PdfPicker
                            label="PDF File (Upload from PC OR Paste Link) *"
                            value={itemForm.url}
                            onChange={(url) => setItemForm((prev) => ({ ...prev, url }))}
                          />
                        )}
                        {itemForm.type === "image" && (
                          <div className="space-y-3">
                            <ImagePicker
                              label="Image (Upload from PC) *"
                              value={itemForm.url}
                              onChange={(url) => setItemForm((prev) => ({ ...prev, url }))}
                              cropSquare={false}
                            />
                            <div className="space-y-1 pt-1">
                              <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                                <LinkIcon className="w-3 h-3 text-slate-400" /> Or paste an existing image
                                link (Google Drive / Cloud URL):
                              </span>
                              <input
                                type="url"
                                placeholder="https://example.com/image.jpg"
                                value={
                                  itemForm.url && !itemForm.url.startsWith("data:")
                                    ? itemForm.url
                                    : ""
                                }
                                onChange={(e) =>
                                  setItemForm((prev) => ({ ...prev, url: e.target.value }))
                                }
                                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-white placeholder:text-slate-400"
                              />
                            </div>
                          </div>
                        )}
                        {itemForm.type === "video" && (
                          <VideoPicker
                            label="Video File / YouTube Link *"
                            value={itemForm.url}
                            onChange={(url) => setItemForm((prev) => ({ ...prev, url }))}
                          />
                        )}
                        {itemForm.type === "link" && (
                          <div className="space-y-1.5">
                            <label className={labelCls}>
                              Web / Google Drive / Any Link URL *
                            </label>
                            <input
                              type="url"
                              value={itemForm.url}
                              onChange={(e) => setItemForm((prev) => ({ ...prev, url: e.target.value }))}
                              placeholder="https://drive.google.com/... or https://example.com/page"
                              className={inputCls}
                            />
                            <p className="text-[11px] text-slate-400 font-medium">
                              The link opens in a new browser tab when a visitor clicks it on the About page.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingItem}
                          className="flex items-center gap-2 bg-[var(--ink)] text-white hover:bg-[var(--iris-dark)] px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-4 h-4" />
                          {savingItem
                            ? "Saving..."
                            : editingItemId
                              ? "Save Item Changes"
                              : "Add Item to Tab"}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
