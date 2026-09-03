import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc } from "firebase/firestore";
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

const potentialCatNames = [
  "Diagnostics", "Diagnostic", "OCT", "Biometry", "Slit Lamp",
  "Outpatient Clinics", "Outpatient Clinic", "Outpatient",
  "Surgical Camps", "Surgical Suites", "Surgeries",
  "Internship", "Internships",
  "Annual Meeting 2026", "Events", "News",
  "Hospital Gallery", "Gallery", "Photos", "Videos",
  "Outreach", "Community", "Hospital"
];

async function run() {
  console.log("=== CHECKING POTENTIAL CATEGORY NAMES AND SUB-COLLECTIONS ===");

  // 1. Get all root docs in galleryImages
  const rootSnap = await getDocs(collection(db, "galleryImages"));
  console.log(`\nExisting Root Docs in 'galleryImages' (${rootSnap.size}):`);
  const rootDocIds = new Set();
  rootSnap.docs.forEach((d) => {
    rootDocIds.add(d.id);
    console.log(` - ID: "${d.id}" | categoryName: "${d.data().categoryName}" | images count: ${(d.data().images || []).length} | subcategories array:`, d.data().subcategories);
  });

  // Combine root doc IDs and potentialCatNames
  const allTestIds = Array.from(new Set([...rootDocIds, ...potentialCatNames]));

  console.log("\n--- Searching Sub-collections for all candidate paths ---");
  for (const catId of allTestIds) {
    const subColRef = collection(db, "galleryImages", catId, "subcategories");
    try {
      const subSnap = await getDocs(subColRef);
      if (subSnap.size > 0) {
        console.log(`\nFOUND SUBCATEGORIES under Path: galleryImages/${catId}/subcategories (${subSnap.size} docs):`);
        subSnap.docs.forEach((sd) => {
          console.log(`   SubDoc ID: "${sd.id}" | Data:`, JSON.stringify(sd.data(), null, 2));
        });
      }
    } catch (e) {
      // Ignore
    }
  }

  process.exit(0);
}

run();
