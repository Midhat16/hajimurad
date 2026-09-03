import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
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
  console.log("=== INSPECTING galleryImages ===");
  const snap = await getDocs(collection(db, "galleryImages"));
  console.log(`Found ${snap.size} main category documents:`);
  
  for (const d of snap.docs) {
    const data = d.data();
    console.log(`\nDoc ID: "${d.id}" | categoryName: "${data.categoryName}" | direct images: ${(data.images || []).length} | subcats array:`, data.subcategories);
    
    // Check subcategories sub-collection
    const subSnap = await getDocs(collection(db, "galleryImages", d.id, "subcategories"));
    console.log(`  Sub-collection "subcategories" size: ${subSnap.size}`);
    subSnap.docs.forEach((sd) => {
      const sData = sd.data();
      console.log(`    SubDoc ID: "${sd.id}" | subCategoryName: "${sData.subCategoryName}" | images count: ${(sData.images || []).length}`);
    });
  }
  process.exit(0);
}

run();
