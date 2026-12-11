import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "../lib/firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const pendingDisplayName = useRef(null);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setProfile(firebaseUser ? await ensureUserProfile(firebaseUser, pendingDisplayName.current) : null);
      setLoading(false);
    });
  }, []);

  const value = {
    user,
    role: profile?.role ?? null,
    displayName: profile?.displayName || user?.email,
    loading,
    register: async (email, password, displayName) => {
      // onAuthStateChanged creates the profile before updateProfile resolves, so it reads the name from here.
      pendingDisplayName.current = displayName;
      const { user: created } = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(created, { displayName });
    },
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    loginWithGoogle: () => signInWithPopup(auth, googleProvider),
    logout: () => signOut(auth),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

async function ensureUserProfile(firebaseUser, pendingDisplayName) {
  const ref = doc(db, "users", firebaseUser.uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) return snapshot.data();
  const profile = {
    displayName: firebaseUser.displayName ?? pendingDisplayName ?? "",
    email: firebaseUser.email,
    role: "user",
  };
  await setDoc(ref, { ...profile, createdAt: serverTimestamp() });
  return profile;
}
