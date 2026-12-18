import { notFound } from "next/navigation";
import { collection, getDocs, query, where, limit, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArticleDetailClient } from "@/components/PatientEducationClient";
import DOMPurify from "isomorphic-dompurify";

// Article bodies are rich text authored in the admin TipTap editor and
// rendered as HTML. Sanitize before rendering so no script, event handler
// or unsafe URL stored in an article can execute in a visitor's browser
// (stored XSS). TipTap's normal output (headings, paragraphs, lists,
// links, images, blockquotes) is preserved by DOMPurify's defaults.
function sanitizeArticleHtml(html) {
  return DOMPurify.sanitize(html || "", {
    ADD_ATTR: ["target", "rel"],
  });
}

export async function generateStaticParams() {
  try {
    const snap = await getDocs(collection(db, "articles"));
    const params = snap.docs.map((docSnap) => ({
      slug: docSnap.data().slug || docSnap.id,
    }));
    return params.length > 0 ? params : [{ slug: "welcome" }];
  } catch (e) {
    return [{ slug: "welcome" }];
  }
}

export const dynamic = "force-static";

// Helper to fetch article by slug or document ID across articles & newsletters collections
async function getArticleBySlug(slugParam) {
  if (!slugParam) return null;
  const cleanSlug = decodeURIComponent(slugParam).replace(/\/+$/, "").trim();

  try {
    // 1. Query by slug property in articles collection
    try {
      const q = query(
        collection(db, "articles"),
        where("slug", "==", cleanSlug),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() };
      }
    } catch (e) {}

    // 2. Direct doc fetch by ID in articles collection
    try {
      const docSnap = await getDoc(doc(db, "articles", cleanSlug));
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      }
    } catch (e) {}

    // 3. Scan all docs in articles collection
    try {
      const allSnap = await getDocs(collection(db, "articles"));
      const match = allSnap.docs.find(
        (d) =>
          d.id === cleanSlug ||
          d.data().slug === cleanSlug ||
          d.data().title?.toLowerCase().replace(/[^a-z0-9]+/g, "-") === cleanSlug
      );
      if (match) {
        return { id: match.id, ...match.data() };
      }
    } catch (e) {}

    // 4. Legacy fallback check in newsletters collection
    try {
      const docSnapN = await getDoc(doc(db, "newsletters", cleanSlug));
      if (docSnapN.exists()) {
        return { id: docSnapN.id, ...docSnapN.data() };
      }
    } catch (e) {}
  } catch (err) {
    console.error("Error fetching article by slug:", err);
  }

  return null;
}

// Fetch related articles from same category
async function getRelatedArticles(category, currentId) {
  try {
    let combined = [];

    try {
      const allSnap = await getDocs(collection(db, "articles"));
      allSnap.docs.forEach((d) => combined.push({ id: d.id, ...d.data() }));
    } catch (e) {}

    try {
      const allSnapN = await getDocs(collection(db, "newsletters"));
      allSnapN.docs.forEach((d) => {
        const data = d.data();
        if (data.type === "article" || data.isArticle === true || data.contentHtml) {
          combined.push({ id: d.id, ...data });
        }
      });
    } catch (e) {}

    const uniqueMap = new Map();
    combined.forEach((art) => uniqueMap.set(art.id, art));

    const list = Array.from(uniqueMap.values())
      .filter(
        (a) =>
          (a.status === "Published" || !a.status) &&
          a.id !== currentId &&
          (category ? a.category === category : true)
      );
    return list.slice(0, 3);
  } catch (e) {
    return [];
  }
}

// Generate dynamic SEO metadata per article
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: "Article Not Found | Haji Murad Eye Hospital Trust Gujranwala",
      description: "Patient education article could not be found.",
    };
  }

  return {
    title: `${article.title} | Haji Murad Eye Hospital Trust Gujranwala`,
    description:
      article.excerpt ||
      `Read ${article.title} - Patient education guide from Haji Murad Eye Hospital Trust in Gujranwala.`,
  };
}

export default async function PatientEducationDetailPage({ params }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article || article.status === "Draft") {
    notFound();
  }

  const related = await getRelatedArticles(article.category, article.id);

  // Plain serializable props for the client detail UI (Firestore docs may
  // carry Timestamp objects). Both bodies pass through the exact same
  // DOMPurify sanitization here on the server; the client only picks
  // between the sanitized English/Urdu HTML by language, falling back to
  // English when contentHtmlUr is absent or sanitizes to nothing.
  const sanitizedUr = sanitizeArticleHtml(article.contentHtmlUr);
  const articleProps = {
    title: article.title || "",
    titleUr: article.titleUr || "",
    excerpt: article.excerpt || "",
    excerptUr: article.excerptUr || "",
    category: article.category || "",
    categoryUr: article.categoryUr || "",
    publishedAt:
      typeof article.publishedAt === "string" || typeof article.publishedAt === "number"
        ? String(article.publishedAt)
        : "",
    featuredImage: typeof article.featuredImage === "string" ? article.featuredImage : "",
    contentHtml: sanitizeArticleHtml(article.contentHtml),
    ...(sanitizedUr.trim() ? { contentHtmlUr: sanitizedUr } : {}),
  };
  const relatedProps = related.map((rel) => ({
    id: rel.id,
    slug: rel.slug || "",
    title: rel.title || "",
    titleUr: rel.titleUr || "",
    category: rel.category || "",
    categoryUr: rel.categoryUr || "",
  }));

  return <ArticleDetailClient article={articleProps} related={relatedProps} />;
}
