// Firebase web config for 築跡 Buildprint.
// From Firebase → Project settings → General → Your apps → buildprint-web → Config.
// These keys are meant to be public; the data is protected by firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAS0xEaoA_r1OvUABm6gk_NpjZm5PaKMNU",
  authDomain: "buildprint-c9222.firebaseapp.com",
  projectId: "buildprint-c9222",
  storageBucket: "buildprint-c9222.firebasestorage.app",
  messagingSenderId: "1023699368127",
  appId: "1:1023699368127:web:867a4ede63b94337336e0a",
};
// New photos and drawings go to Cloud Storage (cheaper) instead of the database. Turn on only after: the project is on the Blaze plan,
// the bucket exists with CORS set, and storage.rules is published. Photos saved earlier keep loading from the database.
export const PHOTO_STORE = false;
// 免費方案 (Danny 2026-12-26): lets people open a company themselves from the sign-up screen. Turn on only after firestore.rules is
// published, settings/plans has { open: true }, and the project is on the Blaze plan (the free quota would run out and stop everyone).
export const FREE_PLAN = false;
