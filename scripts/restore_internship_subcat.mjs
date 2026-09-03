import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDocs, collection } from "firebase/firestore";
import fs from "fs";

if (fs.existsSync(".env.local")) {
  const envConfig = fs.readFileSync(".env.local", "utf-8");
  envConfig.split("\n").forEach((line) => {
    const parts = line.split("=");
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join("=").trim().replace(/^["']|["']$/g, "");
      process.env[key] = val;
    }
  });
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function run() {
  console.log("=== RESTORING SUBCATEGORY DATA ON 'Internship' DOCUMENT ===");
  
  // Find all sub-categories under galleryImages/Internship/subcategories
  const subSnap = await getDocs(collection(db, "galleryImages", "Internship", "subcategories"));
  const subCatNames = subSnap.docs.map(d => d.data().subCategoryName || d.id);
  console.log("Found subcategory names under Internship:", subCatNames);

  await setDoc(doc(db, "galleryImages", "Internship"), {
    categoryName: "Internship",
    subcategories: subCatNames.length > 0 ? subCatNames : ["intern"],
  }, { merge: true });

  console.log("SUCCESSFULLY RESTORED 'subcategories' ARRAY ON 'Internship' DOC!");
  process.exit(0);
}

run();
