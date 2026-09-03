import { initializeApp } from "firebase/app";
import { getFirestore, collectionGroup, getDocs } from "firebase/firestore";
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
  console.log("=== CHECKING ALL SUBCATEGORIES SUB-COLLECTIONS ACROSS ENTIRE FIRESTORE ===");
  try {
    const snap = await getDocs(collectionGroup(db, "subcategories"));
    console.log(`Found ${snap.size} subcategory documents across collectionGroup:`);
    snap.docs.forEach((d) => {
      console.log(`Path: ${d.ref.path} | Data:`, JSON.stringify(d.data(), null, 2));
    });
  } catch (err) {
    console.error("Error with collectionGroup:", err);
  }
  process.exit(0);
}

run();
