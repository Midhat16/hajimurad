"use client";

import React, { useState, useEffect } from "react";
import NextImage from "next/image";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { RowsPhotoAlbum } from "react-photo-album";
import "react-photo-album/rows.css";
import { Image as ImageIcon, Sparkles, X, Check, Camera, Play, Video, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getOptimizedCloudinaryVideoUrl,
  getCloudinaryVideoPosterUrl,
  getYoutubeEmbedUrl,
  isDirectVideoUrl,
} from "@/lib/cloudinaryVideoUtil";

const DEFAULT_GALLERY_IMAGES = [
  {
    id: "def-1",
    key: "def-1",
    imageUrl: "https://images.unsplash.com/photo-1516549655169-df83a0774514?q=80&w=1200&auto=format&fit=crop",
    title: "Visual Field Testing",
    category: "Diagnostics",
    order: 1,
    mediaType: "image",
  },
  {
    id: "def-2",
    key: "def-2",
    imageUrl: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?q=80&w=1200&auto=format&fit=crop",
    title: "Biometry performing",
    category: "Doctor Clinic",
    order: 2,
    mediaType: "image",
  },
  {
    id: "def-3",
    key: "def-3",
    imageUrl: "https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?q=80&w=1200&auto=format&fit=crop",
    title: "OCT Performing",
    category: "Diagnostics",
    order: 3,
    mediaType: "image",
  },
  {
    id: "def-4",
    key: "def-4",
    imageUrl: "https://images.unsplash.com/photo-1629909613654-28e377c37b09?q=80&w=1200&auto=format&fit=crop",
    title: "Slit-Lamp Examination",
    category: "Laser Procedure",
    order: 4,
    mediaType: "image",
  },
  {
    id: "def-5",
    key: "def-5",
    imageUrl: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1200&auto=format&fit=crop",
    title: "Autorefratometer Diagnostics",
    category: "Diagnostics",
    order: 5,
    mediaType: "image",
  },
  {
    id: "def-6",
    key: "def-6",
    imageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=1200&auto=format&fit=crop",
    title: "Haji Murad Eye Hospital Trust Campus",
    category: "Hospital Campus",
    order: 6,
    mediaType: "image",
  },
];

export default function GalleryClient() {
  const [images, setImages] = useState([]);
  const [photoDimensions, setPhotoDimensions] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSubCategory, setSelectedSubCategory] = useState("All");
  const [selectedImage, setSelectedImage] = useState(null);

  // Reset selected sub-category when main category tab changes
  useEffect(() => {
    setSelectedSubCategory("All");
  }, [selectedCategory]);

  // Fetch gallery category documents & sub-collections from 'galleryImages'
  useEffect(() => {
    const subUnsubsMap = new Map();

    const unsubMain = onSnapshot(
      collection(db, "galleryImages"),
      (snap) => {
        const allPhotosMap = new Map();
        const activeCatDocIds = new Set(snap.docs.map((d) => d.id));

        subUnsubsMap.forEach((unsub, catId) => {
          if (!activeCatDocIds.has(catId)) {
            unsub();
            subUnsubsMap.delete(catId);
          }
        });

        const syncAllPhotos = () => {
          const allPhotos = Array.from(allPhotosMap.values());
          allPhotos.sort((a, b) => (a.order || 0) - (b.order || 0));

          if (allPhotos.length > 0) {
            setImages(allPhotos);
          } else {
            setImages(DEFAULT_GALLERY_IMAGES);
          }
          setLoading(false);
        };

        snap.docs.forEach((d) => {
          const data = d.data();
          const catName = data.categoryName || d.id;
          const imgArr = Array.isArray(data.images) ? data.images : [];

          // Direct category images
          imgArr.forEach((img, idx) => {
            const rawUrl = img.url || img.imageUrl || img.src || "";
            const rawVideoUrl = img.videoUrl || "";
            const mediaType = img.mediaType || (rawVideoUrl ? "video" : "image");
            const posterUrl = rawUrl || (rawVideoUrl ? getCloudinaryVideoPosterUrl(rawVideoUrl) : "");
            const subCat = img.subCategory || "";

            if (posterUrl || rawVideoUrl) {
              const imgId = img.id ? String(img.id) : `img-${idx}`;
              const uniqueKey = `${d.id}_direct_${imgId}`;
              allPhotosMap.set(uniqueKey, {
                id: uniqueKey,
                key: uniqueKey,
                imageUrl: posterUrl || rawVideoUrl,
                videoUrl: rawVideoUrl,
                mediaType: mediaType,
                title: img.caption || img.title || "",
                category: catName,
                subCategory: subCat,
                order: Number(img.order) || (idx + 1),
              });
            }
          });

          // Listen to subcategories sub-collection: galleryImages/{catId}/subcategories
          if (!subUnsubsMap.has(d.id)) {
            const subColRef = collection(db, "galleryImages", d.id, "subcategories");
            const unsubSub = onSnapshot(
              subColRef,
              (subSnap) => {
                subSnap.docs.forEach((subDoc) => {
                  const subData = subDoc.data();
                  const subCatName = subData.subCategoryName || subDoc.id;
                  const subImgArr = Array.isArray(subData.images) ? subData.images : [];

                  subImgArr.forEach((img, idx) => {
                    const rawUrl = img.url || img.imageUrl || img.src || "";
                    const rawVideoUrl = img.videoUrl || "";
                    const mediaType = img.mediaType || (rawVideoUrl ? "video" : "image");
                    const posterUrl = rawUrl || (rawVideoUrl ? getCloudinaryVideoPosterUrl(rawVideoUrl) : "");

                    if (posterUrl || rawVideoUrl) {
                      const imgId = img.id ? String(img.id) : `subimg-${idx}`;
                      const uniqueKey = `${d.id}_sub_${subDoc.id}_${imgId}`;
                      allPhotosMap.set(uniqueKey, {
                        id: uniqueKey,
                        key: uniqueKey,
                        imageUrl: posterUrl || rawVideoUrl,
                        videoUrl: rawVideoUrl,
                        mediaType: mediaType,
                        title: img.caption || img.title || "",
                        category: catName,
                        subCategory: subCatName,
                        order: Number(img.order) || (idx + 1),
                      });
                    }
                  });
                });

                syncAllPhotos();
              },
              (err) => console.warn(`Public sub-collection error for ${d.id}:`, err)
            );
            subUnsubsMap.set(d.id, unsubSub);
          }
        });

        syncAllPhotos();
      },
      (err) => {
        console.warn("Error subscribing to galleryImages:", err);
        setImages(DEFAULT_GALLERY_IMAGES);
        setLoading(false);
      }
    );

    return () => {
      unsubMain();
      subUnsubsMap.forEach((u) => u());
    };
  }, []);

  // Measure actual natural dimensions for exact aspect ratio calculation
  useEffect(() => {
    if (!images || images.length === 0) return;

    images.forEach((img) => {
      const url = img.imageUrl || img.url || "";
      if (url && !photoDimensions[url]) {
        const tempImg = new window.Image();
        tempImg.src = url;
        tempImg.onload = () => {
          setPhotoDimensions((prev) => ({
            ...prev,
            [url]: {
              width: tempImg.naturalWidth || 800,
              height: tempImg.naturalHeight || 600,
            },
          }));
        };
        tempImg.onerror = () => {
          setPhotoDimensions((prev) => ({
            ...prev,
            [url]: { width: 800, height: 600 },
          }));
        };
      }
    });
  }, [images]);

  const categories = React.useMemo(() => {
    return ["All", ...Array.from(new Set((images || []).map((img) => img.category).filter(Boolean)))];
  }, [images]);

  const subCategories = React.useMemo(() => {
    if (selectedCategory === "All") return [];
    const catImages = (images || []).filter((img) => img.category === selectedCategory);
    const subSet = new Set(catImages.map((img) => img.subCategory).filter(Boolean));
    return Array.from(subSet);
  }, [images, selectedCategory]);

  const filteredImages = React.useMemo(() => {
    let list = images || [];
    if (selectedCategory !== "All") {
      list = list.filter((img) => img.category === selectedCategory);
    }
    if (selectedSubCategory !== "All") {
      if (selectedSubCategory === "General") {
        list = list.filter((img) => !img.subCategory);
      } else {
        list = list.filter((img) => img.subCategory === selectedSubCategory);
      }
    }
    return list;
  }, [images, selectedCategory, selectedSubCategory]);

  const measuredPhotos = React.useMemo(() => {
    return (filteredImages || []).map((img, index) => {
      const url = img.imageUrl || img.url || "";
      const dims = photoDimensions[url] || { width: 800, height: 600 };
      return {
        ...img,
        key: `${img.category}_${img.subCategory || "dir"}_${img.id || "img"}_${index}`,
        src: url,
        width: dims.width,
        height: dims.height,
      };
    });
  }, [filteredImages, photoDimensions]);

  // Lightbox Navigation Logic (Prev / Next)
  const selectedIndex = React.useMemo(() => {
    if (!selectedImage || !measuredPhotos.length) return -1;
    return measuredPhotos.findIndex(
      (p) => (p.key || p.id) === (selectedImage.key || selectedImage.id)
    );
  }, [selectedImage, measuredPhotos]);

  const handlePrev = React.useCallback(
    (e) => {
      e?.stopPropagation();
      if (!measuredPhotos.length) return;
      const prevIdx =
        selectedIndex > 0 ? selectedIndex - 1 : measuredPhotos.length - 1;
      setSelectedImage(measuredPhotos[prevIdx]);
    },
    [selectedIndex, measuredPhotos]
  );

  const handleNext = React.useCallback(
    (e) => {
      e?.stopPropagation();
      if (!measuredPhotos.length) return;
      const nextIdx =
        selectedIndex < measuredPhotos.length - 1 ? selectedIndex + 1 : 0;
      setSelectedImage(measuredPhotos[nextIdx]);
    },
    [selectedIndex, measuredPhotos]
  );

  // Keyboard navigation (ArrowLeft, ArrowRight, Escape)
  useEffect(() => {
    if (!selectedImage) return;

    const handleKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "Escape") {
        setSelectedImage(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedImage, handlePrev, handleNext]);

  return (
    <main className="min-h-screen bg-[var(--fog)] pb-0 font-sans">
      {/* Top Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden mb-3 shadow-md">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5EEAD4] bg-white/10 px-4 py-1.5 rounded-full border border-white/10">
            <Camera className="w-4 h-4" /> Photo & Video Gallery
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            Hospital Media Gallery
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            A visual showcase of our state-of-the-art facilities, surgical suites, community eye camps, and hospital events.
          </p>

          {/* Category Filter Tabs */}
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-2">
            {categories.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSelectedSubCategory("All");
                  }}
                  className={`px-4.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${isActive
                      ? "bg-white text-[var(--ink)] shadow-md scale-105"
                      : "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                    }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-[10px]">
        {/* Normal Sub-Category & Reserved Spacing Container */}
        <div className="py-4 sm:py-5 min-h-[64px] sm:min-h-[72px] flex items-center justify-center transition-all mb-4">
          {selectedCategory !== "All" && subCategories.length > 0 && (
            <div className="flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap animate-fadeIn">
              {subCategories.map((subCat) => {
                const isActive = selectedSubCategory === subCat;
                return (
                  <button
                    key={subCat}
                    onClick={() => setSelectedSubCategory(isActive ? "All" : subCat)}
                    className={`px-5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-300 cursor-pointer border shadow-xs flex items-center gap-2 ${
                      isActive
                        ? "bg-[#C4232C] text-white border-[#C4232C] shadow-md shadow-red-950/20 scale-105"
                        : "bg-white/90 backdrop-blur-md text-slate-700 border-slate-200/90 hover:bg-[#C4232C] hover:text-white hover:border-[#C4232C] hover:shadow-md"
                    }`}
                  >
                    <span>{subCat}</span>
                  </button>
                );
              })}

              {images.some((img) => img.category === selectedCategory && !img.subCategory) && (
                <button
                  onClick={() => setSelectedSubCategory(selectedSubCategory === "General" ? "All" : "General")}
                  className={`px-5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-300 cursor-pointer border shadow-xs flex items-center gap-2 ${
                    selectedSubCategory === "General"
                      ? "bg-[#C4232C] text-white border-[#C4232C] shadow-md shadow-red-950/20 scale-105"
                      : "bg-white/90 backdrop-blur-md text-slate-700 border-slate-200/90 hover:bg-[#C4232C] hover:text-white hover:border-[#C4232C] hover:shadow-md"
                  }`}
                >
                  <span>General</span>
                </button>
              )}
            </div>
          )}
        </div>
        {loading ? (
          <div className="py-24 text-center text-slate-700 font-bold flex items-center justify-center gap-3">
            <div className="w-6 h-6 border-3 border-[#4A1521] border-t-transparent rounded-full animate-spin" />
            <span>Loading Hospital Gallery...</span>
          </div>
        ) : measuredPhotos.length === 0 ? (
          <div className="py-24 text-center bg-white/60 backdrop-blur-md rounded-3xl border border-white/40 shadow-sm max-w-md mx-auto p-8 mb-[10px]">
            <ImageIcon className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-800 font-bold text-base">No media found in this category.</p>
          </div>
        ) : (
          <div className="w-full mb-[10px]">
            <RowsPhotoAlbum
              photos={measuredPhotos}
              targetRowHeight={280}
              spacing={16}
              padding={0}
              rowConstraints={{ singleRowMaxHeight: 280 }}
              onClick={({ photo }) => setSelectedImage(photo)}
              componentsProps={{
                wrapper: {
                  className: "group relative shadow-md hover:shadow-2xl transition-all duration-300 border border-white/20 bg-slate-900 mb-[15px]",
                  style: {
                    borderRadius: "1.25rem",
                    overflow: "hidden",
                    clipPath: "inset(0 round 1.25rem)",
                    WebkitClipPath: "inset(0 round 1.25rem)",
                    marginBottom: "15px",
                  },
                },
                image: {
                  className: "w-full h-full object-contain transition-transform duration-500 group-hover:scale-105",
                  style: {
                    borderRadius: "1.25rem",
                    overflow: "hidden",
                  },
                },
              }}
              render={{
                extras: (_, { photo }) => (
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-4 flex flex-col justify-end text-center transition-opacity duration-300 pointer-events-none"
                    style={{
                      borderRadius: "1.25rem",
                      clipPath: "inset(0 round 1.25rem)",
                      WebkitClipPath: "inset(0 round 1.25rem)",
                    }}
                  >
                    {/* Video Play Overlay */}
                    {photo.mediaType === "video" && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full bg-slate-900/80 text-[#5EEAD4] border border-[#5EEAD4]/40 flex items-center justify-center shadow-xl group-hover:scale-110 group-hover:bg-[#5EEAD4] group-hover:text-slate-950 transition-all duration-300">
                          <Play className="w-7 h-7 fill-current translate-x-0.5" />
                        </div>
                      </div>
                    )}

                    {photo.title && (
                      <h3 className="text-white text-xs sm:text-sm font-bold font-serif drop-shadow-md line-clamp-2 px-2 pb-1 relative z-10">
                        {photo.title}
                      </h3>
                    )}
                  </div>
                ),
              }}
            />
          </div>
        )}
      </main>

      {/* Modal Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
            {/* Close Button */}
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-6 right-6 p-3 rounded-full bg-white/15 text-white hover:bg-white/30 transition-colors z-50 cursor-pointer shadow-lg border border-white/10"
              title="Close Preview (Esc)"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Media Counter Indicator */}
            {measuredPhotos.length > 1 && selectedIndex >= 0 && (
              <div className="absolute top-6 left-6 text-xs font-mono font-black text-[#5EEAD4] bg-[#1E1433]/80 px-4 py-2 rounded-full border border-[#5EEAD4]/30 backdrop-blur-md shadow-lg z-50">
                {selectedIndex + 1} / {measuredPhotos.length}
              </div>
            )}

            {/* Left / Previous Arrow Button */}
            {measuredPhotos.length > 1 && (
              <button
                onClick={handlePrev}
                aria-label="Previous Media"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-full bg-slate-950/70 text-white hover:bg-white hover:text-slate-950 transition-all z-50 cursor-pointer border border-white/20 backdrop-blur-md shadow-2xl group hover:scale-110 active:scale-95"
              >
                <ChevronLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform" />
              </button>
            )}

            {/* Right / Next Arrow Button */}
            {measuredPhotos.length > 1 && (
              <button
                onClick={handleNext}
                aria-label="Next Media"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-full bg-slate-950/70 text-white hover:bg-white hover:text-slate-950 transition-all z-50 cursor-pointer border border-white/20 backdrop-blur-md shadow-2xl group hover:scale-110 active:scale-95"
              >
                <ChevronRight className="w-6 h-6 group-hover:translate-x-0.5 transition-transform" />
              </button>
            )}

            <div className="max-w-5xl w-full space-y-4 text-center">
              <div className="relative aspect-video max-h-[75vh] mx-auto rounded-3xl overflow-hidden shadow-2xl border border-white/20 bg-black flex items-center justify-center">
                {selectedImage.mediaType === "video" || selectedImage.videoUrl ? (
                  isDirectVideoUrl(selectedImage.videoUrl || selectedImage.src) ? (
                    <video
                      key={selectedImage.key || selectedImage.id}
                      src={getOptimizedCloudinaryVideoUrl(selectedImage.videoUrl || selectedImage.src)}
                      poster={selectedImage.src || selectedImage.imageUrl}
                      controls
                      autoPlay
                      playsInline
                      preload="auto"
                      className="w-full h-full object-contain"
                    />
                  ) : getYoutubeEmbedUrl(selectedImage.videoUrl || selectedImage.src) ? (
                    <iframe
                      key={selectedImage.key || selectedImage.id}
                      src={getYoutubeEmbedUrl(selectedImage.videoUrl || selectedImage.src)}
                      title={selectedImage.title || "Gallery Video"}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      key={selectedImage.key || selectedImage.id}
                      src={getOptimizedCloudinaryVideoUrl(selectedImage.videoUrl || selectedImage.src)}
                      poster={selectedImage.src || selectedImage.imageUrl}
                      controls
                      autoPlay
                      playsInline
                      preload="auto"
                      className="w-full h-full object-contain"
                    />
                  )
                ) : (
                  <NextImage
                    key={selectedImage.key || selectedImage.id}
                    src={selectedImage.src || selectedImage.imageUrl}
                    alt={selectedImage.title || selectedImage.caption || `${selectedImage.category || "Hospital Gallery"} Photo - Haji Murad Eye Hospital Trust`}
                    width={1200}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain transition-opacity duration-300"
                  />
                )}
              </div>

              <div className="space-y-1">
                <span className="text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-500/30 inline-flex items-center gap-1.5">
                  {selectedImage.mediaType === "video" && <Video className="w-3.5 h-3.5 text-emerald-400" />}
                  {selectedImage.category}
                </span>
                {selectedImage.title && (
                  <h3 className="text-lg sm:text-xl font-bold font-serif text-white max-w-2xl mx-auto pt-1">
                    {selectedImage.title}
                  </h3>
                )}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
