"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { siteConfirm, siteAlert } from "@/components/SiteDialogProvider";
import { uploadMediaToCloudinary } from "@/lib/cloudinary";
import VideoPicker from "@/components/admin/VideoPicker";
import {
  getOptimizedCloudinaryVideoUrl,
  getCloudinaryVideoPosterUrl,
} from "@/lib/cloudinaryVideoUtil";
import {
  FolderPlus,
  FolderOpen,
  Image as ImageIcon,
  Edit3,
  Trash2,
  ArrowLeft,
  CheckSquare,
  Square,
  UploadCloud,
  RefreshCw,
  X,
  AlertCircle,
  CheckCircle2,
  PlusCircle,
  Sparkles,
  Maximize2,
  Video,
  Play,
  Film
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// Helper function to upload image file to Cloudinary or Firebase Storage
const processAndUploadFile = async (file) => {
  if (!file) return "";

  // 1. Try Cloudinary upload
  try {
    const url = await uploadMediaToCloudinary(file);
    if (url) return url;
  } catch (err) {
    console.warn("Cloudinary upload failed, falling back to Firebase Storage:", err);
  }

  // 2. Fallback: Firebase Storage
  try {
    const storagePath = `uploads/gallery/${Date.now()}_${Math.random().toString(36).substring(2, 9)}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const storageRef = ref(storage, storagePath);
    const snapshot = await uploadBytes(storageRef, file);
    const downloadUrl = await getDownloadURL(snapshot.ref);
    if (downloadUrl) return downloadUrl;
  } catch (fbErr) {
    console.warn("Firebase Storage upload notice:", fbErr);
  }

  return "";
};

export default function AdminGalleryPage() {
  const [dbCategories, setDbCategories] = useState([]);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active Category View state: null = Main Categories View, string = Selected Category Name
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Selection Mode and Multi-Image Selection state
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedImageIds, setSelectedImageIds] = useState([]);

  // Category Creation state
  const [newCatName, setNewCatName] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Category Rename Modal state
  const [editingCategory, setEditingCategory] = useState(null); // { id, oldName, newName }
  const [isRenaming, setIsRenaming] = useState(false);

  // Sub-Category State
  const [selectedSubCategory, setSelectedSubCategory] = useState("All"); // "All", "Direct", or sub-category name
  const [selectedUploadSubCat, setSelectedUploadSubCat] = useState("");
  const [newSubCatName, setNewSubCatName] = useState("");
  const [isCreatingSubCat, setIsCreatingSubCat] = useState(false);

  // Move Media State
  const [movingItems, setMovingItems] = useState([]);
  const [targetMoveSubCat, setTargetMoveSubCat] = useState("");
  const [isMoving, setIsMoving] = useState(false);

  // Multi-Media Upload Modal state
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [uploadTab, setUploadTab] = useState("image"); // "image" or "video"
  const [batchFiles, setBatchFiles] = useState([]); // [{ id, file, previewUrl, caption }]
  const [videoUrl, setVideoUrl] = useState("");
  const [videoCaption, setVideoCaption] = useState("");
  const [order, setOrder] = useState(1);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });

  // General Notification & Error states
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fileInputRef = useRef(null);

  // Reset selection & sub-category states whenever main category view changes
  useEffect(() => {
    setSelectedImageIds([]);
    setIsSelectionMode(false);
    setSelectedSubCategory("All");
    setSelectedUploadSubCat("");
    setNewSubCatName("");
  }, [selectedCategory]);

  // Fetch category documents & sub-collections directly from 'galleryImages' collection
  useEffect(() => {
    const subUnsubsMap = new Map();

    const unsubMain = onSnapshot(
      collection(db, "galleryImages"),
      (snap) => {
        const catMap = new Map();
        const allImagesMap = new Map();
        const catSubCatsMap = new Map();

        // Active category doc IDs
        const activeCatDocIds = new Set(snap.docs.map((d) => d.id));

        // Unsubscribe from deleted category sub-collections
        subUnsubsMap.forEach((unsub, catId) => {
          if (!activeCatDocIds.has(catId)) {
            unsub();
            subUnsubsMap.delete(catId);
          }
        });

        const syncAllState = () => {
          const catList = [];
          snap.docs.forEach((d) => {
            const data = d.data();
            const catName = data.categoryName || d.id;
            const subSet = catSubCatsMap.get(d.id) || new Set();

            // Include subcategories from main doc array if any
            if (Array.isArray(data.subcategories)) {
              data.subcategories.forEach((s) => subSet.add(s));
            }

            catList.push({
              id: d.id,
              name: catName,
              subcategories: Array.from(subSet),
            });
          });

          const allImagesList = Array.from(allImagesMap.values());
          allImagesList.sort((a, b) => (a.order || 0) - (b.order || 0));

          setDbCategories(catList);
          setImages(allImagesList);
          setLoading(false);
        };

        snap.docs.forEach((d) => {
          const data = d.data();
          const catName = data.categoryName || d.id;

          // Direct category images
          const imgArr = Array.isArray(data.images) ? data.images : [];
          imgArr.forEach((img, idx) => {
            const rawUrl = img.url || img.imageUrl || img.src || "";
            const rawVideoUrl = img.videoUrl || "";
            const mediaType = img.mediaType || (rawVideoUrl ? "video" : "image");
            const finalImageUrl = rawUrl || (rawVideoUrl ? getCloudinaryVideoPosterUrl(rawVideoUrl) : "");
            const subCat = img.subCategory || "";

            if (finalImageUrl || rawVideoUrl) {
              const imgId = img.id ? String(img.id) : `img-${idx}`;
              const uniqueKey = `${d.id}_direct_${imgId}`;
              allImagesMap.set(uniqueKey, {
                id: img.id || Math.random().toString(),
                docId: d.id,
                imageUrl: finalImageUrl || rawVideoUrl,
                videoUrl: rawVideoUrl,
                mediaType: mediaType,
                caption: img.caption || "",
                category: catName,
                subCategory: subCat,
                order: Number(img.order) || 1,
                createdAt: img.createdAt || null,
              });
            }
          });

          // Listen to subcategories sub-collection: galleryImages/{catId}/subcategories
          if (!subUnsubsMap.has(d.id)) {
            const subColRef = collection(db, "galleryImages", d.id, "subcategories");
            const unsubSub = onSnapshot(
              subColRef,
              (subSnap) => {
                const currentSubSet = new Set();
                subSnap.docs.forEach((subDoc) => {
                  const subData = subDoc.data();
                  const subCatName = subData.subCategoryName || subDoc.id;
                  currentSubSet.add(subCatName);

                  const subImgArr = Array.isArray(subData.images) ? subData.images : [];
                  subImgArr.forEach((img, idx) => {
                    const rawUrl = img.url || img.imageUrl || img.src || "";
                    const rawVideoUrl = img.videoUrl || "";
                    const mediaType = img.mediaType || (rawVideoUrl ? "video" : "image");
                    const finalImageUrl = rawUrl || (rawVideoUrl ? getCloudinaryVideoPosterUrl(rawVideoUrl) : "");

                    if (finalImageUrl || rawVideoUrl) {
                      const imgId = img.id ? String(img.id) : `subimg-${idx}`;
                      const uniqueKey = `${d.id}_sub_${subDoc.id}_${imgId}`;
                      allImagesMap.set(uniqueKey, {
                        id: img.id || Math.random().toString(),
                        docId: d.id,
                        subDocId: subDoc.id,
                        imageUrl: finalImageUrl || rawVideoUrl,
                        videoUrl: rawVideoUrl,
                        mediaType: mediaType,
                        caption: img.caption || "",
                        category: catName,
                        subCategory: subCatName,
                        order: Number(img.order) || 1,
                        createdAt: img.createdAt || null,
                      });
                    }
                  });
                });

                catSubCatsMap.set(d.id, currentSubSet);
                syncAllState();
              },
              (err) => console.warn(`Sub-collection error for ${d.id}:`, err)
            );
            subUnsubsMap.set(d.id, unsubSub);
          }
        });

        syncAllState();
      },
      (err) => {
        console.warn("Error subscribing to galleryImages:", err);
        setLoading(false);
      }
    );

    return () => {
      unsubMain();
      subUnsubsMap.forEach((u) => u());
    };
  }, []);

  // Compute category map
  const categoryMap = new Map();
  dbCategories.forEach((cat) => {
    if (cat.name) {
      categoryMap.set(cat.name, { id: cat.id, name: cat.name });
    }
  });
  images.forEach((img) => {
    if (img.category && !categoryMap.has(img.category)) {
      categoryMap.set(img.category, { id: img.category, name: img.category });
    }
  });
  const allCategories = Array.from(categoryMap.values());

  const triggerSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  // Create Category Handler
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setError("");
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setError("Please enter a category name.");
      return;
    }

    if (categoryMap.has(trimmed)) {
      setError(`Category "${trimmed}" already exists.`);
      return;
    }

    setIsCreatingCategory(true);
    try {
      await setDoc(doc(db, "galleryImages", trimmed), {
        categoryName: trimmed,
        images: [],
        updatedAt: serverTimestamp(),
      });
      setNewCatName("");
      triggerSuccess(`Category "${trimmed}" created successfully!`);
    } catch (err) {
      console.error("Error creating category:", err);
      setError(err?.message || "Failed to create category.");
    } finally {
      setIsCreatingCategory(false);
    }
  };

  // Rename Category Handler (Moves images, sub-categories, and sub-collection docs)
  const handleRenameCategory = async (e) => {
    e.preventDefault();
    if (!editingCategory) return;
    setError("");

    const oldName = editingCategory.oldName;
    const newName = editingCategory.newName.trim();

    if (!newName) {
      setError("Category name cannot be empty.");
      return;
    }

    if (newName === oldName) {
      setEditingCategory(null);
      return;
    }

    setIsRenaming(true);
    try {
      const oldRef = doc(db, "galleryImages", oldName);
      const oldSnap = await getDoc(oldRef);
      const oldData = oldSnap.exists() ? oldSnap.data() : {};
      const existingImages = Array.isArray(oldData.images) ? oldData.images : [];
      const existingSubCats = Array.isArray(oldData.subcategories) ? oldData.subcategories : [];

      const subCatSet = new Set(existingSubCats);

      // 1. Move all sub-collection documents from oldName/subcategories to newName/subcategories
      const oldSubColRef = collection(db, "galleryImages", oldName, "subcategories");
      const oldSubSnap = await getDocs(oldSubColRef);

      for (const subDoc of oldSubSnap.docs) {
        const subData = subDoc.data();
        const subCatName = subData.subCategoryName || subDoc.id;
        subCatSet.add(subCatName);

        const newSubRef = doc(db, "galleryImages", newName, "subcategories", subDoc.id);
        await setDoc(newSubRef, {
          ...subData,
          subCategoryName: subCatName,
          updatedAt: serverTimestamp(),
        }, { merge: true });

        await deleteDoc(doc(db, "galleryImages", oldName, "subcategories", subDoc.id)).catch(() => {});
      }

      // 2. Create new main category doc with merged subcategories array and images
      await setDoc(doc(db, "galleryImages", newName), {
        categoryName: newName,
        images: existingImages,
        subcategories: Array.from(subCatSet),
        updatedAt: serverTimestamp(),
      }, { merge: true });

      // 3. Delete old main category doc
      await deleteDoc(oldRef).catch(() => {});

      if (selectedCategory === oldName) {
        setSelectedCategory(newName);
      }

      setEditingCategory(null);
      triggerSuccess(`Category "${oldName}" renamed to "${newName}" and all sub-categories & media items restored!`);
    } catch (err) {
      console.error("Error renaming category:", err);
      setError(err?.message || "Failed to rename category.");
    } finally {
      setIsRenaming(false);
    }
  };

  // Delete Category Handler
  const handleDeleteCategory = async (catObj, e) => {
    e?.stopPropagation();
    setError("");
    const catName = catObj.name;
    const categoryPhotos = images.filter((img) => img.category === catName);
    const photoCount = categoryPhotos.length;

    let confirmMsg = `Are you sure you want to delete category "${catName}"?`;
    if (photoCount > 0) {
      confirmMsg = `Category "${catName}" contains ${photoCount} photo(s).\n\nDeleting this category will ALSO delete all ${photoCount} photo(s) inside it.\n\nDo you want to proceed?`;
    }

    const ok = await siteConfirm({
      title: `Delete Category "${catName}"?`,
      message: confirmMsg,
      confirmText: "Delete Category",
      type: "danger",
    });
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "galleryImages", catName));

      if (selectedCategory === catName) {
        setSelectedCategory(null);
      }

      triggerSuccess(`Category "${catName}" and its photos were deleted.`);
    } catch (err) {
      console.error("Error deleting category:", err);
      await siteAlert({ title: "Delete Failed", message: "Failed to delete category.", type: "danger" });
    }
  };

  // Multiple File Selection Handler
  const handleFilesSelected = (e) => {
    const filesArray = Array.from(e.target.files || []);
    if (filesArray.length === 0) return;

    const newItems = filesArray.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      previewUrl: URL.createObjectURL(file),
      caption: "",
    }));

    setBatchFiles((prev) => [...prev, ...newItems]);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveFileFromBatch = (idToRemove) => {
    setBatchFiles((prev) => {
      const item = prev.find((i) => i.id === idToRemove);
      if (item?.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((i) => i.id !== idToRemove);
    });
  };

  // Helper to determine target doc ref & existing images array
  const getTargetRefAndImages = async (categoryName, subCatName) => {
    let targetRef;
    if (subCatName) {
      targetRef = doc(db, "galleryImages", categoryName, "subcategories", subCatName);
    } else {
      targetRef = doc(db, "galleryImages", categoryName);
    }

    const snap = await getDoc(targetRef);
    const existing = snap.exists() && Array.isArray(snap.data().images) ? [...snap.data().images] : [];
    return { targetRef, existing };
  };

  // Subcategory handler helpers
  const handleCreateSubCategory = async (e) => {
    e?.preventDefault();
    if (!selectedCategory) return;
    const trimmed = newSubCatName.trim();
    if (!trimmed) {
      setError("Please enter a sub-category name.");
      return;
    }

    setIsCreatingSubCat(true);
    try {
      const subRef = doc(db, "galleryImages", selectedCategory, "subcategories", trimmed);
      await setDoc(subRef, {
        subCategoryName: trimmed,
        images: [],
        updatedAt: serverTimestamp(),
      }, { merge: true });

      const mainCatRef = doc(db, "galleryImages", selectedCategory);
      const mainSnap = await getDoc(mainCatRef);
      const existingSubCats = mainSnap.exists() && Array.isArray(mainSnap.data().subcategories) ? mainSnap.data().subcategories : [];
      if (!existingSubCats.includes(trimmed)) {
        await setDoc(mainCatRef, { subcategories: [...existingSubCats, trimmed] }, { merge: true });
      }

      setNewSubCatName("");
      triggerSuccess(`Sub-category "${trimmed}" created in "${selectedCategory}"!`);
    } catch (err) {
      console.error("Error creating sub-category:", err);
      setError("Failed to create sub-category.");
    } finally {
      setIsCreatingSubCat(false);
    }
  };

  const handleDeleteSubCategory = async (subCatName) => {
    if (!selectedCategory) return;
    const ok = await siteConfirm({
      title: `Delete Sub-category "${subCatName}"?`,
      message: `Are you sure you want to delete sub-category "${subCatName}" and its contents?`,
      confirmText: "Delete Sub-category",
      type: "danger",
    });
    if (!ok) return;

    try {
      const subRef = doc(db, "galleryImages", selectedCategory, "subcategories", subCatName);
      await deleteDoc(subRef).catch(() => {});

      const mainCatRef = doc(db, "galleryImages", selectedCategory);
      const mainSnap = await getDoc(mainCatRef);
      if (mainSnap.exists()) {
        const existingSubCats = Array.isArray(mainSnap.data().subcategories) ? mainSnap.data().subcategories : [];
        const updatedSubCats = existingSubCats.filter((s) => s !== subCatName);
        await setDoc(mainCatRef, { subcategories: updatedSubCats }, { merge: true });
      }

      if (selectedSubCategory === subCatName) {
        setSelectedSubCategory("All");
      }
      triggerSuccess(`Sub-category "${subCatName}" deleted.`);
    } catch (err) {
      console.error("Error deleting sub-category:", err);
      await siteAlert({ title: "Delete Failed", message: "Failed to delete sub-category.", type: "danger" });
    }
  };

  // Media Upload & Save Handler (Supports Image batch, Video & Sub-Categories)
  const handleSaveBatchPhotos = async (e) => {
    e.preventDefault();
    setError("");

    if (!selectedCategory) {
      setError("No active category selected.");
      return;
    }

    const subCatName = selectedUploadSubCat.trim();
    const { targetRef, existing: currentImages } = await getTargetRefAndImages(selectedCategory, subCatName);

    // --- VIDEO UPLOAD TAB ---
    if (uploadTab === "video") {
      if (!videoUrl) {
        setError("Please select a video file or paste a video URL.");
        return;
      }

      setIsUploadingBatch(true);
      try {
        const optVideoUrl = getOptimizedCloudinaryVideoUrl(videoUrl);
        const posterUrl = getCloudinaryVideoPosterUrl(videoUrl) || optVideoUrl;

        currentImages.push({
          id: Date.now() + "_" + Math.random().toString(36).substring(2, 7),
          url: posterUrl,
          videoUrl: optVideoUrl,
          mediaType: "video",
          caption: videoCaption.trim(),
          subCategory: subCatName,
          order: Number(order) || (currentImages.length + 1),
          createdAt: new Date().toISOString(),
        });

        if (subCatName) {
          await setDoc(targetRef, {
            subCategoryName: subCatName,
            images: currentImages,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        } else {
          await setDoc(targetRef, {
            categoryName: selectedCategory,
            images: currentImages,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }

        triggerSuccess(`Successfully added video live to "${subCatName ? selectedCategory + ' / ' + subCatName : selectedCategory}"!`);

        setVideoUrl("");
        setVideoCaption("");
        setIsPhotoModalOpen(false);
      } catch (err) {
        console.error("Error saving video:", err);
        setError(err?.message || "Failed to save video. Please try again.");
      } finally {
        setIsUploadingBatch(false);
      }
      return;
    }

    // --- IMAGE UPLOAD TAB ---
    if (batchFiles.length === 0) {
      setError("Please select at least one photo to upload.");
      return;
    }

    setIsUploadingBatch(true);
    const total = batchFiles.length;
    setUploadProgress({ current: 0, total });

    try {
      let baseOrder = Number(order) || 1;

      for (let i = 0; i < total; i++) {
        setUploadProgress({ current: i + 1, total });
        const item = batchFiles[i];

        const finalImageUrl = await processAndUploadFile(item.file);

        if (finalImageUrl) {
          currentImages.push({
            id: item.id || Date.now() + "_" + Math.random().toString(36).substring(2, 7),
            url: finalImageUrl,
            mediaType: "image",
            caption: item.caption.trim(),
            subCategory: subCatName,
            order: baseOrder + i,
            createdAt: new Date().toISOString(),
          });
        }
      }

      if (subCatName) {
        await setDoc(targetRef, {
          subCategoryName: subCatName,
          images: currentImages,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } else {
        await setDoc(targetRef, {
          categoryName: selectedCategory,
          images: currentImages,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }

      batchFiles.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });

      triggerSuccess(`Successfully uploaded ${total} photo(s) live to "${subCatName ? selectedCategory + ' / ' + subCatName : selectedCategory}"!`);

      setBatchFiles([]);
      setUploadProgress({ current: 0, total: 0 });
      setIsPhotoModalOpen(false);
    } catch (err) {
      console.error("Error during batch upload:", err);
      setError(err?.message || "Failed to upload photos. Please try again.");
    } finally {
      setIsUploadingBatch(false);
    }
  };

  // Delete Single Media Handler
  const handleDeletePhoto = async (photo) => {
    if (!selectedCategory) return;
    const ok = await siteConfirm({
      title: "Delete Media Item?",
      message: "Are you sure you want to delete this media item?",
      confirmText: "Delete",
      type: "danger",
    });
    if (!ok) return;
    const photoId = typeof photo === "object" ? photo.id : photo;
    const photoSubCat = typeof photo === "object" ? photo.subCategory : "";

    try {
      let targetRef;
      if (photoSubCat) {
        targetRef = doc(db, "galleryImages", selectedCategory, "subcategories", photoSubCat);
      } else {
        targetRef = doc(db, "galleryImages", selectedCategory);
      }

      const targetSnap = await getDoc(targetRef);
      if (targetSnap.exists()) {
        const currentImages = Array.isArray(targetSnap.data().images) ? targetSnap.data().images : [];
        const updatedImages = currentImages.filter((img) => img.id !== photoId);

        await setDoc(targetRef, {
          images: updatedImages,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }

      setSelectedImageIds((prev) => prev.filter((id) => id !== photoId));
      triggerSuccess("Media item removed from gallery.");
    } catch (err) {
      console.error("Error deleting photo:", err);
      await siteAlert({ title: "Delete Failed", message: "Failed to delete photo.", type: "danger" });
    }
  };

  // Multi-Photo Selection & Batch Deletion Logic
  const toggleSelectPhoto = (photoId) => {
    setSelectedImageIds((prev) =>
      prev.includes(photoId) ? prev.filter((id) => id !== photoId) : [...prev, photoId]
    );
  };

  const handleSelectAllPhotos = (currentCategoryPhotos) => {
    if (selectedImageIds.length === currentCategoryPhotos.length) {
      setSelectedImageIds([]);
    } else {
      setSelectedImageIds(currentCategoryPhotos.map((p) => p.id));
    }
  };

  const handleDeleteSelectedPhotos = async (currentCategoryPhotos) => {
    if (selectedImageIds.length === 0 || !selectedCategory) return;
    const ok = await siteConfirm({
      title: "Delete Selected Items?",
      message: `Are you sure you want to permanently delete the ${selectedImageIds.length} selected media item(s)?`,
      confirmText: "Delete Selected",
      type: "danger",
    });
    if (!ok) {
      return;
    }

    try {
      const selectedPhotos = currentCategoryPhotos.filter((p) => selectedImageIds.includes(p.id));

      // Group photo IDs by subCategory (or direct)
      const groups = new Map();
      selectedPhotos.forEach((p) => {
        const sub = p.subCategory || "";
        if (!groups.has(sub)) groups.set(sub, []);
        groups.get(sub).push(p.id);
      });

      for (const [subCat, ids] of groups.entries()) {
        const deleteSet = new Set(ids);
        let targetRef;
        if (subCat) {
          targetRef = doc(db, "galleryImages", selectedCategory, "subcategories", subCat);
        } else {
          targetRef = doc(db, "galleryImages", selectedCategory);
        }

        const targetSnap = await getDoc(targetRef);
        if (targetSnap.exists()) {
          const currentImages = Array.isArray(targetSnap.data().images) ? targetSnap.data().images : [];
          const updatedImages = currentImages.filter((img) => !deleteSet.has(img.id));

          await setDoc(targetRef, {
            images: updatedImages,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }
      }

      setSelectedImageIds([]);
      setIsSelectionMode(false);
      triggerSuccess("Selected media item(s) deleted successfully.");
    } catch (err) {
      console.error("Error deleting selected photos:", err);
      await siteAlert({ title: "Delete Failed", message: "Failed to delete selected photos.", type: "danger" });
    }
  };

  // Move Media to Sub-Category Handlers
  const openMoveModalForItems = (items) => {
    setMovingItems(items);
    setTargetMoveSubCat("");
    setIsMoving(false);
  };

  const handleConfirmMovePhotos = async () => {
    if (movingItems.length === 0 || !selectedCategory) return;
    const destSubCat = targetMoveSubCat.trim();

    setIsMoving(true);
    try {
      // 1. Group moving items by their current source subCategory (or direct "")
      const sourceGroups = new Map();
      movingItems.forEach((photo) => {
        const srcSub = photo.subCategory || "";
        if (!sourceGroups.has(srcSub)) sourceGroups.set(srcSub, []);
        sourceGroups.get(srcSub).push(photo);
      });

      // Filter out items already in the target subCategory
      const itemsToMove = movingItems.filter((p) => (p.subCategory || "") !== destSubCat);
      if (itemsToMove.length === 0) {
        setMovingItems([]);
        setIsMoving(false);
        return;
      }

      // 2. Remove items from their respective source documents
      for (const [srcSub, photosInGroup] of sourceGroups.entries()) {
        const removeIds = new Set(photosInGroup.map((p) => p.id));
        let srcRef;
        if (srcSub) {
          srcRef = doc(db, "galleryImages", selectedCategory, "subcategories", srcSub);
        } else {
          srcRef = doc(db, "galleryImages", selectedCategory);
        }

        const srcSnap = await getDoc(srcRef);
        if (srcSnap.exists()) {
          const currentArr = Array.isArray(srcSnap.data().images) ? srcSnap.data().images : [];
          const updatedArr = currentArr.filter((img) => !removeIds.has(img.id));
          await setDoc(srcRef, { images: updatedArr, updatedAt: serverTimestamp() }, { merge: true });
        }
      }

      // 3. Add items to target document in Firestore (renew path)
      let destRef;
      if (destSubCat) {
        destRef = doc(db, "galleryImages", selectedCategory, "subcategories", destSubCat);
      } else {
        destRef = doc(db, "galleryImages", selectedCategory);
      }

      const destSnap = await getDoc(destRef);
      const destArr = destSnap.exists() && Array.isArray(destSnap.data().images) ? [...destSnap.data().images] : [];

      itemsToMove.forEach((photo) => {
        const cleanPhotoObj = {
          id: photo.id,
          url: photo.imageUrl,
          videoUrl: photo.videoUrl || "",
          mediaType: photo.mediaType || "image",
          caption: photo.caption || "",
          subCategory: destSubCat,
          order: photo.order || 1,
          createdAt: photo.createdAt || new Date().toISOString(),
        };
        destArr.push(cleanPhotoObj);
      });

      if (destSubCat) {
        await setDoc(destRef, {
          subCategoryName: destSubCat,
          images: destArr,
          updatedAt: serverTimestamp(),
        }, { merge: true });

        // Ensure subcategory is registered in main category doc subcategories array
        const mainRef = doc(db, "galleryImages", selectedCategory);
        const mainSnap = await getDoc(mainRef);
        const existingSubCats = mainSnap.exists() && Array.isArray(mainSnap.data().subcategories) ? mainSnap.data().subcategories : [];
        if (!existingSubCats.includes(destSubCat)) {
          await setDoc(mainRef, { subcategories: [...existingSubCats, destSubCat] }, { merge: true });
        }
      } else {
        await setDoc(destRef, {
          categoryName: selectedCategory,
          images: destArr,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }

      setSelectedImageIds([]);
      setIsSelectionMode(false);
      setMovingItems([]);
      triggerSuccess(
        `Successfully moved ${itemsToMove.length} item(s) to "${destSubCat ? destSubCat : 'Direct Category'}"!`
      );
    } catch (err) {
      console.error("Error moving items:", err);
      setError("Failed to move item(s). Please try again.");
    } finally {
      setIsMoving(false);
    }
  };

  const activeCategoryObj = dbCategories.find((cat) => cat.name === selectedCategory);
  const rawCategoryPhotos = images.filter((img) => img.category === selectedCategory);

  const subCatSet = new Set(activeCategoryObj?.subcategories || []);
  rawCategoryPhotos.forEach((p) => {
    if (p.subCategory) subCatSet.add(p.subCategory);
  });
  const activeSubcategories = Array.from(subCatSet);

  const directPhotosCount = rawCategoryPhotos.filter((p) => !p.subCategory).length;

  useEffect(() => {
    if (selectedSubCategory === "Direct" && directPhotosCount === 0) {
      setSelectedSubCategory("All");
    }
  }, [selectedSubCategory, directPhotosCount]);

  const currentCategoryPhotos = rawCategoryPhotos.filter((img) => {
    if (selectedSubCategory === "All") return true;
    if (selectedSubCategory === "Direct") return !img.subCategory;
    return img.subCategory === selectedSubCategory;
  });

  return (
    <div className="min-h-screen bg-[var(--fog)] p-4 sm:p-6 lg:p-8 space-y-8 font-sans">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl border border-[var(--line)] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--iris)]/10 text-[var(--iris)] text-[11px] font-black uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Media Infrastructure
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#2B1F1A] tracking-tight">
            {selectedCategory ? `Gallery: ${selectedCategory}` : "Hospital Gallery Manager"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 max-w-2xl leading-relaxed">
            {selectedCategory
              ? `Manage, upload, or organize photos and videos in '${selectedCategory}'.`
              : "Organize outpatient clinic photos, diagnostic machinery, surgical procedures, and community outreach eye camps into custom categories and sub-categories."}
          </p>
        </div>

        {/* Global Action Header Button */}
        {selectedCategory ? (
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setError("");
                setSelectedCategory(null);
              }}
              className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--ink)] hover:text-[var(--iris)] bg-[var(--fog)] px-4 py-3 rounded-2xl border border-[var(--line)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Categories
            </button>

            <button
              onClick={() => {
                setError("");
                setBatchFiles([]);
                setIsPhotoModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#1E1433] hover:bg-[#2A1C47] text-white text-xs font-extrabold shadow-md hover:opacity-95 transition-all cursor-pointer"
            >
              <UploadCloud className="w-4.5 h-4.5 text-[#5EEAD4]" />
              <span>Add Media to {selectedCategory}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <form onSubmit={handleCreateCategory} className="flex items-center gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New Category Name..."
                className="px-4 py-2.5 rounded-2xl border border-[var(--line)] text-xs font-medium focus:ring-2 focus:ring-[var(--iris)] focus:outline-none bg-slate-50 w-48 sm:w-64"
              />
              <button
                type="submit"
                disabled={isCreatingCategory || !newCatName.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[var(--iris)] hover:bg-[var(--iris-dark)] text-white text-xs font-extrabold shadow-md transition-all disabled:opacity-50 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Create Category</span>
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Global Alerts & Notifications */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError("")} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Content Loader */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 font-medium flex items-center justify-center gap-3">
          <div className="w-5 h-5 border-2 border-[var(--iris)] border-t-transparent rounded-full animate-spin" />
          <span>Loading Gallery Data...</span>
        </div>
      ) : !selectedCategory ? (
        /* ========================================================================= */
        /* VIEW 1: CATEGORIES GRID VIEW                                              */
        /* ========================================================================= */
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-[#2B1F1A]">
              Active Categories ({allCategories.length})
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              Total Gallery Photos: {images.length}
            </span>
          </div>

          {allCategories.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-3xl border border-[var(--line)] shadow-xs max-w-lg mx-auto p-8 space-y-4">
              <FolderOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-slate-800 font-extrabold text-base">No Gallery Categories Created</p>
                <p className="text-slate-400 text-xs font-medium">
                  Create your first category above (e.g. "Surgical Camps", "Outpatient Clinics", "Diagnostics").
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {allCategories.map((cat) => {
                const count = images.filter((img) => img.category === cat.name).length;
                const catObj = dbCategories.find((c) => c.name === cat.name);
                const subCats = catObj?.subcategories || [];
                return (
                  <motion.div
                    key={cat.name}
                    whileHover={{ y: -4 }}
                    onClick={() => {
                      setError("");
                      setSelectedCategory(cat.name);
                    }}
                    className="bg-white rounded-3xl border border-[var(--line)] p-6 shadow-xs hover:shadow-lg transition-all duration-300 cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-[var(--iris)]/10 text-[var(--iris)] flex items-center justify-center font-black group-hover:scale-110 transition-transform">
                          <FolderOpen className="w-6 h-6" />
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCategory({ id: cat.id, oldName: cat.name, newName: cat.name });
                            }}
                            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Rename Category"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCategory(cat, e)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete Category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-base font-black text-slate-900 leading-snug group-hover:text-[var(--iris)] transition-colors">
                          {cat.name}
                        </h3>
                        <p className="text-xs font-bold text-slate-400 mt-1">
                          {count} {count === 1 ? "Item" : "Items"}
                          {subCats.length > 0 && ` • ${subCats.length} Sub-Cat`}
                        </p>

                        {subCats.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {subCats.slice(0, 3).map((s) => (
                              <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                {s}
                              </span>
                            ))}
                            {subCats.length > 3 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[10px] font-semibold">
                                +{subCats.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-[var(--iris)]">
                      <span>Manage Category Photos</span>
                      <span>&rarr;</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ========================================================================= */
        /* VIEW 2: DEDICATED CATEGORY IMAGE MANAGEMENT VIEW                          */
        /* ========================================================================= */
        <div className="space-y-6">
          {/* Breadcrumb Navigation Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-3xl border border-[var(--line)] shadow-xs">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setError("");
                  setSelectedCategory(null);
                }}
                className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--ink)] hover:text-[var(--iris)] bg-[var(--fog)] px-3.5 py-2 rounded-xl border border-[var(--line)] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Categories
              </button>

              <div className="h-6 w-px bg-slate-200 hidden sm:block" />

              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-[#2B1F1A] tracking-tight">
                    Category: {selectedCategory}
                  </h2>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-[var(--iris)]/10 text-[var(--iris)] px-2.5 py-0.5 rounded-full border border-[var(--iris)]/20">
                    {rawCategoryPhotos.length} {rawCategoryPhotos.length === 1 ? "Item" : "Items"}
                  </span>
                </div>
              </div>
            </div>

            {/* Selection Toolbar Controls */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsSelectionMode(!isSelectionMode);
                  setSelectedImageIds([]);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  isSelectionMode
                    ? "bg-slate-900 text-white shadow-md"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {isSelectionMode ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                <span>{isSelectionMode ? "Exit Select Mode" : "Multi-Select Items"}</span>
              </button>

              {isSelectionMode && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectAllPhotos(currentCategoryPhotos)}
                    className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {selectedImageIds.length === currentCategoryPhotos.length ? "Deselect All" : "Select All"}
                  </button>

                  {selectedImageIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const selectedPhotos = currentCategoryPhotos.filter((p) => selectedImageIds.includes(p.id));
                          openMoveModalForItems(selectedPhotos);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--iris)] hover:bg-[var(--iris-dark)] text-white text-xs font-extrabold shadow-md transition-colors cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>Move ({selectedImageIds.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSelectedPhotos(currentCategoryPhotos)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete ({selectedImageIds.length})</span>
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Sub-Category Filter Bar & Sub-Category Creator */}
          <div className="bg-white p-4 rounded-3xl border border-[var(--line)] shadow-xs space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400 mr-1">
                  Sub-Categories:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSubCategory("All")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    selectedSubCategory === "All"
                      ? "bg-[var(--iris)] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All ({rawCategoryPhotos.length})
                </button>

                {directPhotosCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSubCategory("Direct")}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                      selectedSubCategory === "Direct"
                        ? "bg-[var(--iris)] text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Direct / General ({directPhotosCount})
                  </button>
                )}

                {activeSubcategories.map((subCat) => {
                  const subCount = rawCategoryPhotos.filter((p) => p.subCategory === subCat).length;
                  const isActive = selectedSubCategory === subCat;
                  return (
                    <div key={subCat} className="inline-flex items-center gap-1 bg-slate-100 rounded-full px-1 py-0.5 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setSelectedSubCategory(subCat)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                          isActive ? "bg-[#1E1433] text-[#5EEAD4] shadow-xs" : "text-slate-700 hover:text-slate-900"
                        }`}
                      >
                        {subCat} ({subCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubCategory(subCat)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                        title="Delete Sub-Category"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Inline Create Sub-Category Form */}
              <form onSubmit={handleCreateSubCategory} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubCatName}
                  onChange={(e) => setNewSubCatName(e.target.value)}
                  placeholder="New Sub-Category..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-slate-50 w-36 sm:w-48"
                />
                <button
                  type="submit"
                  disabled={isCreatingSubCat || !newSubCatName.trim()}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-extrabold transition-all disabled:opacity-50 cursor-pointer"
                >
                  + Add Sub-Cat
                </button>
              </form>
            </div>
          </div>

          {/* Category Photos Grid */}
          {currentCategoryPhotos.length === 0 ? (
            <div className="py-20 text-center bg-white rounded-3xl border border-[var(--line)] shadow-xs max-w-md mx-auto p-8 space-y-4">
              <ImageIcon className="w-12 h-12 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-slate-800 font-extrabold text-base">
                  No Media in "{selectedCategory}" {selectedSubCategory !== "All" ? `(${selectedSubCategory})` : ""}
                </p>
                <p className="text-slate-400 text-xs font-medium">
                  Click the button below to upload photos or videos into this category.
                </p>
              </div>
              <button
                onClick={() => {
                  setError("");
                  setBatchFiles([]);
                  setIsPhotoModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[var(--iris)] text-white text-xs font-extrabold shadow-md hover:bg-[var(--iris-dark)] transition-all cursor-pointer mt-2"
              >
                <UploadCloud className="w-4 h-4" /> Upload Media Now
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {currentCategoryPhotos.map((photo, photoIndex) => {
                const isSelected = selectedImageIds.includes(photo.id);
                const photoKey = `${photo.category}_${photo.subCategory || "dir"}_${photo.id}_${photoIndex}`;
                return (
                  <div
                    key={photoKey}
                    onClick={() => isSelectionMode && toggleSelectPhoto(photo.id)}
                    className={`group relative bg-white rounded-2xl border overflow-hidden aspect-square transition-all duration-300 ${
                      isSelectionMode ? "cursor-pointer" : ""
                    } ${
                      isSelected
                        ? "ring-4 ring-[var(--iris)] border-[var(--iris)] scale-98 shadow-md"
                        : "border-slate-200/80 hover:border-slate-300 hover:shadow-md"
                    }`}
                  >
                    <Image
                      src={photo.imageUrl}
                      alt={photo.caption || `${photo.category || "Hospital"} Gallery Photo - Haji Murad Eye Hospital Trust Gujranwala`}
                      width={200}
                      height={200}
                      unoptimized
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    {/* Sub-Category Badge */}
                    {photo.subCategory && (
                      <div className="absolute top-2.5 left-2.5 z-10 bg-slate-900/80 text-[#5EEAD4] border border-[#5EEAD4]/30 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider backdrop-blur-xs shadow-md">
                        {photo.subCategory}
                      </div>
                    )}

                    {/* Center Play Icon Overlay for Videos */}
                    {photo.mediaType === "video" && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <div className="w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center border border-white/30 backdrop-blur-xs shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-current translate-x-0.5" />
                        </div>
                      </div>
                    )}

                    {/* Selection Mode Checkbox Indicator */}
                    {isSelectionMode && (
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shadow-md transition-colors ${
                            isSelected ? "bg-[var(--iris)] text-white" : "bg-white/80 backdrop-blur-xs text-transparent"
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 fill-current" />
                        </div>
                      </div>
                    )}

                    {/* Default Actions & Caption Hover Overlay */}
                    {!isSelectionMode && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-3 flex flex-col justify-between z-20">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openMoveModalForItems([photo])}
                            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-[#5EEAD4] transition-colors cursor-pointer shadow-md"
                            title="Move to Sub-Category"
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(photo)}
                            className="p-2 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white transition-colors cursor-pointer shadow-md"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {photo.caption && (
                          <p className="text-white text-xs font-semibold line-clamp-2 leading-snug drop-shadow-xs">
                            {photo.caption}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Multi-Media Upload Modal */}
      {isPhotoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[var(--line)] max-w-2xl w-full p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl relative">
            <button
              onClick={() => setIsPhotoModalOpen(false)}
              className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:text-slate-600 bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[var(--iris)] bg-[var(--iris)]/10 px-3 py-1 rounded-full border border-[var(--iris)]/20">
                Category: {selectedCategory}
              </span>
              <h2 className="text-xl font-black text-slate-900 mt-2">
                Add Media to "{selectedCategory}"
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Upload photos or videos directly into this category or choose a sub-category.
              </p>
            </div>

            {/* Sub-Category Selection Input (Optional) */}
            <div className="space-y-1 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <label className="text-xs font-extrabold text-[#2B1F1A] block">
                Sub-Category (Optional)
              </label>
              <select
                value={selectedUploadSubCat}
                onChange={(e) => setSelectedUploadSubCat(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-white"
              >
                <option value="">-- None (Direct Category Upload) --</option>
                {activeSubcategories.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>

            {/* Media Type Toggle Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => setUploadTab("image")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-extrabold transition-all cursor-pointer ${
                  uploadTab === "image"
                    ? "bg-[var(--iris)] text-white shadow-md"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Upload Image(s)</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadTab("video")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-extrabold transition-all cursor-pointer ${
                  uploadTab === "video"
                    ? "bg-[#1E1433] text-[#5EEAD4] shadow-md"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Video className="w-4 h-4" />
                <span>Upload Video</span>
              </button>
            </div>

            {uploadTab === "image" ? (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFilesSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-8 rounded-2xl border-2 border-dashed border-slate-200 hover:border-[var(--iris)] bg-slate-50/50 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer group"
                >
                  <UploadCloud className="w-10 h-10 text-[var(--iris)] group-hover:scale-110 transition-transform" />
                  <span className="font-extrabold text-sm text-slate-800">Click to Select Photos</span>
                  <span className="text-xs text-slate-400 font-medium">Supports multiple PNG, JPG, WEBP images</span>
                </button>

                {/* Batch files preview list */}
                {batchFiles.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black text-slate-700">{batchFiles.length} Photo(s) Selected:</p>
                      <button
                        type="button"
                        onClick={() => setBatchFiles([])}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Clear All
                      </button>
                    </div>

                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {batchFiles.map((item) => (
                        <div key={item.id} className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                          <img src={item.previewUrl} alt={item.caption || "Batch upload image preview"} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                          <input
                            type="text"
                            value={item.caption}
                            onChange={(e) => {
                              const text = e.target.value;
                              setBatchFiles((prev) =>
                                prev.map((i) => (i.id === item.id ? { ...i, caption: text } : i))
                              );
                            }}
                            placeholder="Photo caption (optional)..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[var(--iris)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveFileFromBatch(item.id)}
                            className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <VideoPicker
                  value={videoUrl}
                  onChange={setVideoUrl}
                  label="Select Gallery Video File or Paste Link"
                />

                <div className="space-y-1 pt-1">
                  <label className="text-xs font-extrabold text-[#2B1F1A] block">
                    Video Caption (Optional)
                  </label>
                  <input
                    type="text"
                    value={videoCaption}
                    onChange={(e) => setVideoCaption(e.target.value)}
                    placeholder="Enter caption for this video..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-white"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBatchPhotos}
                disabled={isUploadingBatch || (uploadTab === "image" ? batchFiles.length === 0 : !videoUrl)}
                className="px-6 py-2.5 rounded-xl bg-[var(--iris)] hover:bg-[var(--iris-dark)] text-white text-xs font-extrabold shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isUploadingBatch ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : uploadTab === "image" ? (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    <span>Upload {batchFiles.length} Photo(s)</span>
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" />
                    <span>Save Video to Gallery</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleRenameCategory} className="bg-white rounded-3xl border border-[var(--line)] max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900">Rename Category</h3>
            <input
              type="text"
              value={editingCategory.newName}
              onChange={(e) => setEditingCategory({ ...editingCategory, newName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50 focus:ring-2 focus:ring-[var(--iris)] focus:outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isRenaming || !editingCategory.newName.trim()}
                className="px-5 py-2 rounded-xl bg-[var(--iris)] text-white text-xs font-extrabold hover:bg-[var(--iris-dark)] disabled:opacity-50 cursor-pointer"
              >
                {isRenaming ? "Saving..." : "Save Rename"}
              </button>
            </div>
          </form>
        </div>
      )}
      {movingItems.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[var(--line)] max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <button
              onClick={() => setMovingItems([])}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-600 bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[var(--iris)] bg-[var(--iris)]/10 px-3 py-1 rounded-full border border-[var(--iris)]/20">
                Category: {selectedCategory}
              </span>
              <h3 className="text-lg font-black text-slate-900 mt-2">
                Move {movingItems.length} Media Item(s)
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Select the destination sub-category for the selected item(s).
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#2B1F1A] block">
                Destination Sub-Category
              </label>
              <select
                value={targetMoveSubCat}
                onChange={(e) => setTargetMoveSubCat(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-white"
              >
                <option value="">-- Direct Category (No Sub-Category) --</option>
                {activeSubcategories.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMovingItems([])}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMovePhotos}
                disabled={isMoving}
                className="px-5 py-2 rounded-xl bg-[var(--iris)] text-white text-xs font-extrabold hover:bg-[var(--iris-dark)] disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {isMoving ? (
                  <span>Moving...</span>
                ) : (
                  <>
                    <FolderPlus className="w-4 h-4" />
                    <span>Confirm Move</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
