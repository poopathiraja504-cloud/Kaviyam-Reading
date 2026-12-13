import React, { createContext, useEffect, useState } from "react";
import { getIdTokenResult, onAuthStateChanged, type User } from "firebase/auth";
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
  const [role, setRole] = useState<UserRole>("user");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let profileRequest = 0;
    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(auth, (user) => {
        const requestId = ++profileRequest;
        setFirebaseUser(user);
        if (!user) {
          setProfile(null);
          setRole("user");
          setLoading(false);
          return;
        }

        setLoading(true);
        const loadProfile = async () => {
          try {
            const token = await getIdTokenResult(user, true);
            setRole(token.claims.admin === true ? "admin" : "user");
            const userRef = doc(db, "users", user.uid);
            const snapshot = await getDoc(userRef);
            let profile: FirestoreUser;
            if (snapshot.exists()) {
              profile = snapshot.data() as FirestoreUser;
            } else {
              profile = {
                displayName: user.displayName || user.email?.split("@")[0] || "Reader",
                email: user.email || "",
                photoURL: user.photoURL || undefined,
                role: "user",
                preferredLanguage: "ta",
                preferredTheme: "light",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              await setDoc(userRef, profile);
            }
            if (active && requestId === profileRequest) setProfile(profile);
          } catch (error) {
            console.error("Could not verify the signed-in user or load their profile:", error);
            if (active && requestId === profileRequest) setRole("user");
            if (active && requestId === profileRequest) setProfile(null);
          } finally {
            if (active && requestId === profileRequest) setLoading(false);
          }
        };
        void loadProfile();
      }, (error) => {
        console.error("Firebase Auth state listener failed:", error);
        if (active) {
          setFirebaseUser(null);
          setProfile(null);
          setRole("user");
          setLoading(false);
        }
      });
    } catch (error) {
      console.error("Could not initialize Firebase Auth listener:", error);
      setFirebaseUser(null);
      setProfile(null);
      setRole("user");
      setLoading(false);
    }

    return () => {
      active = false;
      profileRequest += 1;
      unsubscribe();
    };
  }, []);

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
