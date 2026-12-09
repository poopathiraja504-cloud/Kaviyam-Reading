import React, { createContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../config/firebase";
import type { FirestoreUser, UserRole } from "../types/firestore";

interface AuthContextValue {
  firebaseUser: User | null;
  profile: FirestoreUser | null;
  role: UserRole;
  loading: boolean;
  isEditor: boolean;
  isAdmin: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FirestoreUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setFirebaseUser(user);
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const userRef = doc(db, "users", user.uid);
    try {
      const snapshot = await getDoc(userRef);
      if (snapshot.exists()) {
        setProfile(snapshot.data() as FirestoreUser);
      } else {
        const newProfile: FirestoreUser = {
          displayName: user.displayName || user.email?.split("@")[0] || "Reader",
          email: user.email || "",
          photoURL: user.photoURL || undefined,
          role: "user",
          preferredLanguage: "ta",
          preferredTheme: "light",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfile);
        setProfile(newProfile);
      }
    } finally {
      setLoading(false);
    }
  }), []);

  const role = profile?.role || "user";
  return (
    <AuthContext.Provider value={{
      firebaseUser,
      profile,
      role,
      loading,
      isEditor: role === "editor",
      isAdmin: role === "admin",
    }}>
      {children}
    </AuthContext.Provider>
  );
}
