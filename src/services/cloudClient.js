export { initializeApp, getApps } from 'firebase/app';
export {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
export {
  getFirestore,
  getDoc,
  setDoc,
  doc,
  onSnapshot,
  collection,
  deleteDoc,
} from 'firebase/firestore';
