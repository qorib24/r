// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-app.js";
import { getDatabase, ref, set, push, onValue, update, remove, get, child } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-database.js";

// TODO: Ganti dengan konfigurasi project Firebase Anda
const firebaseConfig = {
  apiKey: "AIzaSyA8Hkwb-PYMeTdCwY0wfP3UVv7MFnGFZdE",
  authDomain: "catatan-9a225.firebaseapp.com",
  databaseURL: "https://catatan-9a225-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "catatan-9a225",
  storageBucket: "catatan-9a225.firebasestorage.app",
  messagingSenderId: "989304269442",
  appId: "1:989304269442:web:e90f948a5f8b2bd795a29b",
  measurementId: "G-PCEN5GK1EM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export { db, ref, set, push, onValue, update, remove, get, child };
