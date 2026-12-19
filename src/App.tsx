import { useState, useEffect, useRef, useCallback } from "react";
import { User, Book, SimulatedEmail, SecurityLog, QuizAttempt, PurchaseRecord, ReadingHistoryRecord } from "./types";
import { PRESET_BOOKS } from "./booksData";
import { Language, getStoredLanguage, setStoredLanguage } from "./utils/i18n";
import { BookOpen, ChevronUp, Compass, X, LogIn } from "lucide-react";

// Firebase Auth & Firestore
import { auth, db, storage } from "./firebase";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  getIdTokenResult,
  sendPasswordResetEmail,
  UserCredential
} from "firebase/auth";
import { addDoc, collection, doc, setDoc, getDocs, getDoc, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { getBlob, getDownloadURL, ref as storageRef } from "firebase/storage";
import { sendPhoneOtp, verifyPhoneOtp, clearRecaptchaVerifier, formatE164PhoneNumber, getPhoneAuthErrorMessage } from "./lib/phoneAuth";

// UI Components
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Footer from "./components/Footer";
import PublicHero from "./components/PublicHero";
import Auth from "./components/Auth";
import TamilDashboard from "./components/TamilDashboard";
import TamilLibrary from "./components/TamilLibrary";
import TamilVideoLibrary from "./components/TamilVideoLibrary";
import TamilShorts from "./components/TamilShorts";
import Library from "./components/Library";
import BookDetails from "./components/BookDetails";
import Reader from "./components/Reader";
import StoragePdfReader from "./components/StoragePdfReader";
import NewsLinksPage from "./components/NewsLinksPage";
import MyBooks from "./components/MyBooks";
import ProgressDashboard from "./components/ProgressDashboard";
import AIFeatures from "./components/AIFeatures";
import Profile from "./components/Profile";
import Settings from "./components/Settings";
import EmailInbox from "./components/EmailInbox";
import Admin from "./components/Admin";
import AdminRoute from "./components/AdminRoute";
import AdminWorkspace from "./components/AdminWorkspace";
import Feedback from "./components/Feedback";
import LocalDatabase from "./components/LocalDatabase";
import CinematicIntro from "./components/CinematicIntro";
import ComingSoonPage from "./components/ComingSoonPage";
import SidebarPages from "./components/SidebarPages";
import LevelsSystem from "./components/LevelsSystem";
import { awardXp } from "./services/levelService";
import { getPublishedBooks, normalizeFirestoreBook } from "./services/bookService";
import {
  clearLocalUserReadingData,
  GUEST_USER_SCOPE,
  readLocalBookmarks,
  readLocalReadingHistory,
  saveReadingProgress,
  subscribeReadingHistory,
  subscribeUserBookmarks,
  subscribeUserPurchases,
  toggleUserBookmark,
  writeLocalBookmarks,
  writeLocalReadingHistory,
} from "./services/libraryUserService";
import { getPublishedNovelChapters } from "./services/adminService";
import type { FirestoreBook } from "./types/firestore";

// Quiz Components & Auth Gates
import QuizCenter from "./components/QuizCenter";
import QuizDetails from "./components/QuizDetailsView";
import QuizPlayer from "./components/QuizPlayer";
import QuizResult from "./components/QuizResult";
import QuizHistory from "./components/QuizHistory";
import QuizLeaderboard from "./components/QuizLeaderboard";
import WordFinder from "./components/WordFinder";
import LoginRequiredModal from "./components/LoginRequiredModal";
import LoginRequiredScreen from "./components/LoginRequiredScreen";
import { QUIZ_DATABASE } from "./quizData";

// Initial Preset Users for fallback display
const INITIAL_USERS: User[] = [
  {
    id: "user-admin",
    email: "admin@kaviyam.com",
    username: "Admin Boopathi",
    isVerified: true,
    profile: {
      username: "Admin Boopathi",
      bio: "Editorial board director at Kaviyam Reading platform.",
      profilePhoto: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=100",
      dob: "1995-04-12",
      gender: "male",
      privacy: { publicBookshelf: true, showActivity: true }
    },
    security: { is2FAEnabled: false, isBlocked: false, loginAttempts: 0 },
    createdAt: "2026-01-01T00:00:00Z"
  }
];

// Safe Quiz Lookup Helper
export function findQuizById(id: string | null | undefined): (typeof QUIZ_DATABASE)[number] | undefined {
  if (!id || typeof id !== "string") return undefined;
  const clean = id.trim().toLowerCase().replace(/[-_]/g, "");
  const directMatch = QUIZ_DATABASE.find((q) => {
    const qId = (q.id || "").toLowerCase().replace(/[-_]/g, "");
    const qQuizId = (((q as any).quizId) || "").toLowerCase().replace(/[-_]/g, "");
    return qId === clean || qQuizId === clean;
  });
  if (directMatch) return directMatch;

  const numMatch = id.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    return QUIZ_DATABASE.find((q) => {
      const qNumMatch = (q.id || (q as any).quizId || "").match(/\d+/);
      return qNumMatch && parseInt(qNumMatch[0], 10) === num;
    });
  }
  return undefined;
}

// Route Mapping Helpers
function tabToPath(tab: string, bookId?: string | null, quizId?: string | null): string {
  if (bookId) return `/book/${bookId}`;
  if (tab === "quizzes" && quizId) {
    const found = findQuizById(quizId);
    return `/quizzes/${(found?.id || quizId).replace("_", "-")}`;
  }
  switch (tab) {
    case "home": return "/home";
    case "tamil-library": return "/tamil-library";
    case "tamil-videos": return "/tamil-videos";
    case "tamil-shorts": return "/tamil-shorts";
    case "news": return "/news";
    case "catalog": return "/catalog";
    case "quizzes": return "/quizzes";
    case "word-finder": return "/word-finder";
    case "quiz-history": return "/quiz-history";
    case "quiz-leaderboard": return "/quiz-leaderboard";
    case "quiz-stats": return "/quiz-stats";
    case "mybooks": return "/my-books";
    case "progress": return "/progress";
    case "aifeatures": return "/ai-features";
    case "profile": return "/profile";
    case "mailbox": return "/mailbox";
    case "localdb": return "/local-db";
    case "help": return "/help";
    case "settings": return "/settings";
    case "admin": return "/admin/dashboard";
    default: return `/${tab}`;
  }
}

function pathToTab(pathname: string): { tab: string; bookId?: string; isReader?: boolean; quizId?: string; puzzleId?: string } {
  const clean = pathname.toLowerCase().replace(/\/$/, "") || "/";
  if (clean === "/login") return { tab: "login" };
  if (clean === "/home" || clean === "/") return { tab: "home" };
  if (clean === "/tamil-library") return { tab: "tamil-library" };
  if (clean === "/tamil-videos") return { tab: "tamil-videos" };
  if (clean === "/tamil-shorts") return { tab: "tamil-shorts" };
  if (clean === "/news") return { tab: "news" };
  if (clean === "/catalog" || clean === "/books" || clean === "/library") return { tab: "catalog" };
  if (clean === "/word-finder") return { tab: "word-finder" };
  if (clean.startsWith("/word-finder/")) return { tab: "word-finder", puzzleId: clean.replace("/word-finder/", "") };
  if (clean.startsWith("/quizzes/")) {
    const raw = clean.replace("/quizzes/", "");
    const found = findQuizById(raw);
    return { tab: "quizzes", quizId: found ? found.id : raw };
  }
  if (clean === "/quizzes") return { tab: "quizzes" };
  if (clean === "/quiz-history") return { tab: "quiz-history" };
  if (clean === "/quiz-leaderboard") return { tab: "quiz-leaderboard" };
  if (clean === "/quiz-stats") return { tab: "quiz-stats" };
  if (clean.startsWith("/quiz-result/")) return { tab: "quizzes" };
  if (clean === "/my-books" || clean === "/mybooks") return { tab: "mybooks" };
  if (clean === "/progress") return { tab: "progress" };
  if (clean === "/ai-features" || clean === "/aifeatures") return { tab: "aifeatures" };
  if (clean === "/profile") return { tab: "profile" };
  if (clean === "/mailbox") return { tab: "mailbox" };
  if (clean === "/local-db" || clean === "/localdb") return { tab: "localdb" };
  if (clean === "/help" || clean === "/faq") return { tab: "help" };
  if (clean === "/settings") return { tab: "settings" };
  if (clean === "/admin" || clean.startsWith("/admin/")) return { tab: "admin" };
  if (clean.startsWith("/book/")) return { tab: "catalog", bookId: clean.replace("/book/", ""), isReader: false };
  if (clean.startsWith("/reader/")) return { tab: "catalog", bookId: clean.replace("/reader/", ""), isReader: true };
  
  // Dynamic tab mapping for new sidebar routes
  if (clean.startsWith("/")) {
    return { tab: clean.substring(1) };
  }
  return { tab: "home" };
}

const RECOGNIZED_TABS = [
  "home",
  "tamil-library",
  "tamil-videos",
  "tamil-shorts",
  "news",
  "catalog",
  "library",
  "mybooks",
  "progress",
  "quizzes",
  "word-finder",
  "quiz-history",
  "quiz-leaderboard",
  "quiz-stats",
  "aifeatures",
  "profile",
  "mailbox",
  "localdb",
  "help",
  "settings",
  "about",
  "admin",
  "login",
  "levels",
  "level-history",
  "xp-history"
];

const FEATURE_NAMES: Record<string, { en: string; ta: string }> = {
  "explore": { en: "Explore", ta: "ஆராய்ந்து காண்க" },
  "discover": { en: "Discover", ta: "கண்டுபிடி" },
  "trending": { en: "Trending Books", ta: "பிரபலமான நூல்கள்" },
  "book-of-day": { en: "Book of the Day", ta: "இன்றைய சிறந்த நூல்" },
  "continue-reading": { en: "Continue Reading", ta: "தொடர்ந்து வாசிக்க" },
  "reading-queue": { en: "Reading Queue", ta: "வாசிப்பு வரிசை" },
  "recently-read": { en: "Recently Read", ta: "சமீபத்தில் வாசித்தவை" },
  "recently-opened": { en: "Recently Opened", ta: "சமீபத்தில் திறந்தவை" },
  "finished-books": { en: "Finished Books", ta: "வாசித்து முடித்தவை" },
  "paused-books": { en: "Paused Books", ta: "நிறுத்தப்பட்ட நூல்கள்" },
  "collections": { en: "Collections", ta: "தொகுப்புகள்" },
  "create-shelf": { en: "Create Shelf", ta: "புதிய அலமாரி உருவாக்கு" },
  "saved-for-later": { en: "Saved for Later", ta: "பின்னர் படிக்க சேமித்தவை" },
  "quiz-stats": { en: "My Quiz Stats", ta: "எனது வினாடி வினா புள்ளிவிவரங்கள்" },
  "achievements": { en: "Achievements", ta: "சாதனைகள்" },
  "challenges": { en: "Reading Challenges", ta: "வாசிப்பு சவால்கள்" },
  "smart-summary": { en: "Smart Summary", ta: "அறிவுசார் சுருக்கம்" },
  "key-ideas": { en: "Key Ideas", ta: "முக்கிய கருத்துக்கள்" },
  "explain-this": { en: "Explain This", ta: "இதனை விளக்கு" },
  "character-guide": { en: "Character Guide", ta: "கதைமாந்தர் வழிகாட்டி" },
  "story-timeline": { en: "Story Timeline", ta: "கதை காலவரிசை" },
  "story-map": { en: "Story Map", ta: "கதை வரைபடம்" },
  "related-topics": { en: "Related Topics", ta: "தொடர்புடைய தலைப்புகள்" },
  "story-connections": { en: "Story Connections", ta: "கதை தொடர்புகள்" },
  "quiz-me": { en: "Quiz Me", ta: "என்னை சோதி" },
  "read-aloud": { en: "Read Aloud", ta: "உரக்க வாசி" },
  "listen-book": { en: "Listen to Book", ta: "குரல்வழி கேட்க" },
  "find-in-book": { en: "Find in Book", ta: "நூலில் தேடுக" },
  "dictionary": { en: "Dictionary", ta: "அகராதி" },
  "translation": { en: "Translation", ta: "மொழிபெயர்ப்பு" },
  "notes": { en: "Notes", ta: "குறிப்புகள்" },
  "highlights": { en: "Highlights", ta: "முன்னிலைப்படுத்தியவை" },
  "bookmarks": { en: "Bookmarks", ta: "புத்தகக் குறியீடுகள்" },
  "reading-mode": { en: "Reading Mode", ta: "வாசிப்பு முறை" },
  "focus-mode": { en: "Focus Mode", ta: "கவனம் செலுத்தும் முறை" },
  "fullscreen-reader": { en: "Fullscreen Reader", ta: "முழுத்திரை வாசிப்பு" },
  "streak": { en: "Reading Streak", ta: "தொடர் வாசிப்பு நாட்கள்" },
  "daily-mission": { en: "Daily Mission", ta: "தினசரி பணி" },
  "weekly-challenge": { en: "Weekly Challenge", ta: "வாராந்திர சவால்" },
  "monthly-challenge": { en: "Monthly Challenge", ta: "மாதாந்திர சவால்" },
  "xp": { en: "XP & Levels", ta: "அனுபவப் புள்ளிகள் (XP)" },
  "kaviyam-coins": { en: "Kaviyam Coins", ta: "காவியம் நாணயங்கள்" },
  "levels": { en: "Levels", ta: "நிலைகள்" },
  "badges": { en: "Badges", ta: "பதக்கங்கள்" },
  "achievements-reward": { en: "Rewards & Achievements", ta: "சாதனைகள் மற்றும் பரிசுகள்" },
  "rewards": { en: "Rewards", ta: "பரிசுகள்" },
  "my-ranking": { en: "My Ranking", ta: "எனது தரவரிசை" },
  "book-discussions": { en: "Book Discussions", ta: "நூல் விவாதங்கள்" },
  "reader-clubs": { en: "Reader Clubs", ta: "வாசகர் மன்றங்கள்" },
  "community-posts": { en: "Community Posts", ta: "சமூகப் பதிவுகள்" },
  "reader-thoughts": { en: "Reader Thoughts", ta: "வாசகர் சிந்தனைகள்" },
  "popular-quotes": { en: "Popular Quotes", ta: "பிரபலமான மேற்கோள்கள்" },
  "book-polls": { en: "Book Polls", ta: "நூல் கருத்துக்கணிப்புகள்" },
  "trending-discussions": { en: "Trending Discussions", ta: "பிரபலமான விவாதங்கள்" },
  "find-readers": { en: "Find Readers", ta: "வாசகர்களைக் கண்டறி" },
  "invite-friends": { en: "Invite Friends", ta: "நண்பர்களை அழை" },
  "notifications": { en: "Notifications", ta: "அறிவிப்புகள்" },
  "new-book-alerts": { en: "New Book Alerts", ta: "புதிய நூல் அறிவிப்புகள்" },
  "favorite-updates": { en: "Favorite Updates", ta: "விருப்பமானவற்றின் புதுப்பிப்புகள்" },
  "goal-reminders": { en: "Goal Reminders", ta: "இலக்கு நினைவூட்டல்கள்" },
  "streak-reminders": { en: "Streak Reminders", ta: "தொடர் வாசிப்பு நினைவூட்டல்" },
  "community-updates": { en: "Community Updates", ta: "சமூகப் புதுப்பிப்புகள்" },
  "announcements": { en: "Announcements", ta: "அறிவிப்புகள் & செய்திகள்" },
  "premium": { en: "Kaviyam Premium", ta: "காவியம் பிரீமியம்" },
  "premium-books": { en: "Premium Books", ta: "பிரீமியம் புத்தகங்கள்" },
  "book-pass": { en: "Book Pass", ta: "புத்தகக் அனுமதிச் சீட்டு" },
  "subscription": { en: "Subscription", ta: "சந்தா விவரங்கள்" },
  "store": { en: "Kaviyam Store", ta: "காவியம் கடை" },
  "gift-book": { en: "Gift a Book", ta: "நூலைப் பரிசளி" },
  "purchase-history": { en: "Purchase History", ta: "வாங்கிய வரலாறு" },
  "downloads": { en: "Downloads", ta: "பதிவிறக்கங்கள்" }
};

function toLibraryBook(record: FirestoreBook & Record<string, unknown>): Book {
  return normalizeFirestoreBook(record);
}

function getFeatureName(tabId: string, lang: Language): string {
  const match = FEATURE_NAMES[tabId];
  if (match) {
    return lang === "ta" ? match.ta : match.en;
  }
  return tabId.charAt(0).toUpperCase() + tabId.slice(1);
}

export default function App() {
  // Global Language State
  const [lang, setLangState] = useState<Language>(getStoredLanguage);

  const handleLanguageChange = (newLang: Language) => {
    setLangState(newLang);
    setStoredLanguage(newLang);
  };

  // Auth Initialization State
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(true);

  // Current Auth User
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const cached = localStorage.getItem("kaviyam_current_user");
      if (!cached) return null;
      const parsed = JSON.parse(cached) as User;
      return parsed.id === "guest-user-session" ? parsed : { ...parsed, role: "user" };
    } catch (error) {
      console.error("Could not restore the cached user profile:", error);
      return null;
    }
  });

  // Navigation State
  const [activeTab, setActiveTabState] = useState<string>("home");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [activeSmartCollection, setActiveSmartCollection] = useState<string>("");
  const [selectedBookId, setSelectedBookIdState] = useState<string | null>(null);
  const [readerMode, setReaderMode] = useState<boolean>(false);
  const [readingChapterNum, setReadingChapterNum] = useState<number>(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isIntroOpen, setIsIntroOpen] = useState(false);

  // Monitor Window Scroll Position for Scroll To Top button
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 250) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Data State
  const [books, setBooks] = useState<Book[]>(PRESET_BOOKS);
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const usersRef = useRef(users);
  usersRef.current = users;
  const [bookmarks, setBookmarks] = useState<string[]>(() => readLocalBookmarks(GUEST_USER_SCOPE));
  const [readingHistory, setReadingHistory] = useState<Record<string, ReadingHistoryRecord>>(() =>
    readLocalReadingHistory(GUEST_USER_SCOPE)
  );
  const [historyLoaded, setHistoryLoaded] = useState<boolean>(true);
  const lastActiveUserIdRef = useRef<string | null>(null);
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [emails, setEmails] = useState<SimulatedEmail[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [purchasedBookIds, setPurchasedBookIds] = useState<Set<string>>(new Set());

  // Quiz State
  const [userAttempts, setUserAttempts] = useState<QuizAttempt[]>(() => {
    try {
      const saved = localStorage.getItem("kaviyam_quiz_attempts");
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [activeQuizAttempt, setActiveQuizAttempt] = useState<QuizAttempt | null>(null);
  const [quizPlaying, setQuizPlaying] = useState<boolean>(false);

  // Auth Gate & Modal State
  const [showLoginRequiredModal, setShowLoginRequiredModal] = useState<boolean>(false);
  const [loginModalType, setLoginModalType] = useState<"quiz" | "word-finder" | "quiz-history" | "quiz-stats" | "general">("quiz");
  const [authInitialMode, setAuthInitialMode] = useState<"login" | "register">("login");
  const [pendingWordFinderPuzzle, setPendingWordFinderPuzzle] = useState<string | null>(null);
  const [isGuestBannerDismissed, setIsGuestBannerDismissed] = useState<boolean>(false);

  // Helper to test if user is authenticated vs guest
  const isUserGuest = (user: User | null): boolean => {
    return !user || user.id === "guest-user-session" || user.role === "guest";
  };
  const isUserAuthenticated = (user: User | null): boolean => {
    return !isUserGuest(user);
  };

  // Security State
  const [isSecurityHardened, setIsSecurityHardened] = useState<boolean>(false);
  const [customCsp, setCustomCsp] = useState<string>("default-src 'self';");

  // Route Navigator
  const navigateTo = (tab: string, bookId?: string | null, quizId?: string | null) => {
    setActiveTabState(tab);
    let resolvedQuizId = quizId;
    let resolvedBookId = bookId;

    if (tab === "quizzes") {
      if (bookId && !quizId) {
        resolvedQuizId = bookId;
        resolvedBookId = null;
      }
      if (resolvedQuizId) {
        const found = findQuizById(resolvedQuizId);
        setSelectedQuizId(found ? found.id : resolvedQuizId);
      }
    } else {
      setSelectedBookIdState(resolvedBookId || null);
      setQuizPlaying(false);
    }

    if (!resolvedBookId) setReaderMode(false);
    const path = tabToPath(tab, resolvedBookId, resolvedQuizId);
    if (typeof window !== "undefined" && window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
  };

  // Post-Auth Redirect Helper
  const navigateAfterAuthSuccess = (isAdmin = false) => {
    const pendingQuizId = localStorage.getItem("pendingQuizId") || localStorage.getItem("kaviyam_pending_quiz_id");
    const pendingWordFinderId = localStorage.getItem("pendingWordFinderId") || localStorage.getItem("kaviyam_pending_word_finder_id");
    const pendingRoute = localStorage.getItem("pendingQuizRoute") || localStorage.getItem("kaviyam_pending_quiz_route");

    // Clean up storage
    localStorage.removeItem("pendingQuizId");
    localStorage.removeItem("kaviyam_pending_quiz_id");
    localStorage.removeItem("pendingWordFinderId");
    localStorage.removeItem("kaviyam_pending_word_finder_id");
    localStorage.removeItem("pendingQuizRoute");
    localStorage.removeItem("kaviyam_pending_quiz_route");

    if (isAdmin) {
      navigateTo("admin");
      return;
    }

    if (pendingQuizId) {
      setSelectedQuizId(pendingQuizId);
      setActiveTabState("quizzes");
      setQuizPlaying(true);
      window.history.replaceState({}, "", `/quizzes/${pendingQuizId.replace("_", "-")}`);
      return;
    }

    if (pendingWordFinderId) {
      setPendingWordFinderPuzzle(pendingWordFinderId);
      setActiveTabState("word-finder");
      window.history.replaceState({}, "", `/word-finder`);
      return;
    }

    if (pendingRoute) {
      const parsed = pathToTab(pendingRoute);
      if (parsed.tab === "quizzes" && parsed.quizId) {
        setSelectedQuizId(parsed.quizId);
        setQuizPlaying(true);
      }
      setActiveTabState(parsed.tab);
      window.history.replaceState({}, "", pendingRoute);
      return;
    }

    navigateTo("home");
  };

  // Listen to Firebase Auth Redirect Results
  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          addSystemLog(`Google Sign-In Redirect Success (${result.user.email || result.user.uid})`, "Success");
          return getIdTokenResult(result.user, true).then((token) => navigateAfterAuthSuccess(token.claims.admin === true));
        }
      })
      .catch((err) => {
        if (err?.code && err.code !== "auth/credential-already-in-use") {
          console.warn("Firebase Redirect result notice:", err?.message || err);
        }
      });
  }, []);

  // Listen to Firebase Auth state change (REAL FIREBASE AUTH)
  useEffect(() => {
    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        void (async () => {
          if (firebaseUser) {
            const tokenResult = await getIdTokenResult(firebaseUser, true);
            const verifiedRole = tokenResult.claims.admin === true ? "admin" : "user";
            const uid = firebaseUser.uid;
            const userEmail = firebaseUser.email || (firebaseUser.phoneNumber ? `${firebaseUser.phoneNumber.replace(/[^0-9]/g, "")}@phone.kaviyam.com` : `user-${uid.substring(0, 6)}@kaviyam.com`);
            const fallbackName = firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split("@")[0] : (firebaseUser.phoneNumber ? `Reader ${firebaseUser.phoneNumber}` : `Reader ${uid.substring(0, 6)}`));

            const foundUser = usersRef.current.find((user) => user.id === uid || user.email.toLowerCase() === userEmail.toLowerCase());
            if (foundUser) {
              const updatedUser: User = {
                ...foundUser,
                id: uid,
                email: userEmail,
                isVerified: firebaseUser.emailVerified,
                role: verifiedRole,
                profile: {
                  ...foundUser.profile,
                  phoneNumber: firebaseUser.phoneNumber || foundUser.profile?.phoneNumber || "",
                },
              };
              setCurrentUser(updatedUser);
              localStorage.setItem("kaviyam_current_user", JSON.stringify(updatedUser));
            } else {
              const newUser: User = {
                id: uid,
                email: userEmail,
                username: fallbackName,
                isVerified: firebaseUser.emailVerified,
                role: verifiedRole,
                profile: {
                  username: fallbackName,
                  bio: "Kaviyam Reader authenticated via Firebase Auth",
                  profilePhoto: firebaseUser.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=100",
                  phoneNumber: firebaseUser.phoneNumber || "",
                  dob: "2000-01-01",
                  gender: "Not Specified",
                  privacy: { publicBookshelf: true, showActivity: true },
                },
                security: { is2FAEnabled: false, isBlocked: false, loginAttempts: 0 },
                createdAt: new Date().toISOString(),
              };
              setUsers((previous) => [...previous, newUser]);
              setCurrentUser(newUser);
              localStorage.setItem("kaviyam_current_user", JSON.stringify(newUser));
            }
          } else {
            const cached = localStorage.getItem("kaviyam_current_user");
            if (cached) {
              try {
                const parsed = JSON.parse(cached);
                if (parsed?.id === "guest-user-session") {
                  setCurrentUser(parsed);
                } else {
                  setCurrentUser(null);
                  localStorage.removeItem("kaviyam_current_user");
                }
              } catch (error) {
                console.error("Could not restore the guest session:", error);
                setCurrentUser(null);
              }
            } else {
              setCurrentUser(null);
            }
          }
          setIsAuthInitializing(false);
        })().catch((error: unknown) => {
          console.error("Firebase Auth state handling failed:", error);
          setCurrentUser(null);
          setIsAuthInitializing(false);
        });
      }, (error) => {
        console.error("Firebase Auth state listener failed:", error);
        setCurrentUser(null);
        setIsAuthInitializing(false);
      });
    } catch (error) {
      console.error("Could not initialize Firebase Auth listener:", error);
      setCurrentUser(null);
      setIsAuthInitializing(false);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  // Route & Auth Boundary enforcement
  useEffect(() => {
    if (isAuthInitializing) return;

    const pathname = window.location.pathname;
    const route = pathToTab(pathname);

    if (pathname === "/login") {
      setActiveTabState("login");
      return;
    }

    if (pathname === "/" || pathname === "") {
      window.history.replaceState({}, "", "/home");
      setActiveTabState("home");
      return;
    }

    setActiveTabState(route.tab);
    if (route.bookId) {
      setSelectedBookIdState(route.bookId);
      setReaderMode(Boolean(route.isReader));
    } else {
      setReaderMode(false);
    }
    if (route.quizId) {
      const found = findQuizById(route.quizId);
      const targetId = found ? found.id : route.quizId;
      setSelectedQuizId(targetId);
      if (!currentUser) {
        setQuizPlaying(false);
      }
    }
    if (route.puzzleId) {
      setPendingWordFinderPuzzle(route.puzzleId);
    }
  }, [currentUser, isAuthInitializing]);

  // Listen to Browser Back / Forward buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const pathname = window.location.pathname;
      if (pathname === "/login") {
        setActiveTabState("login");
        return;
      }
      const route = pathToTab(pathname);
      setActiveTabState(route.tab);
      if (route.bookId) {
        setSelectedBookIdState(route.bookId);
        setReaderMode(Boolean(route.isReader));
      } else {
        setSelectedBookIdState(null);
        setReaderMode(false);
      }
      if (route.quizId) {
        const found = findQuizById(route.quizId);
        const targetId = found ? found.id : route.quizId;
        setSelectedQuizId(targetId);
        if (!currentUser) {
          setQuizPlaying(false);
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [currentUser]);

  // Load published Firestore books and merge cleanly with the local verified catalog
  // (Firestore documents always take precedence by ID; existing Firestore data is never overwritten).
  useEffect(() => {
    const fetchFirestoreBooks = async () => {
      try {
        const publishedBooks = await getPublishedBooks(100, Boolean(auth.currentUser));
        if (publishedBooks.length > 0) {
          const loadedBooks = await Promise.all(
            publishedBooks.map(async (book) => {
              let coverUrl = book.coverUrl || book.coverImage || "";
              if (book.coverPath) {
                try {
                  coverUrl = await getDownloadURL(storageRef(storage, book.coverPath));
                } catch (error) {
                  console.error(`Could not load cover for book ${book.id}:`, error);
                }
              }
              const chapters =
                book.contentType === "novel" && book.allowOnlineReading
                  ? await getPublishedNovelChapters(book.id)
                  : [];
              return toLibraryBook({
                ...book,
                coverUrl,
                ...(book.contentType === "novel"
                  ? {
                      chapters: chapters.map((chapter) => ({
                        id: chapter.id,
                        chapterNumber: chapter.chapterNumber,
                        chapterTitle: chapter.titleTamil,
                        content: chapter.content,
                      })),
                    }
                  : {}),
              } as FirestoreBook & Record<string, unknown>);
            })
          );
          const mergedMap = new Map<string, Book>();
          PRESET_BOOKS.forEach((item) => mergedMap.set(item.id, item));
          loadedBooks.forEach((item) => mergedMap.set(item.id, item));
          const merged = Array.from(mergedMap.values());
          setBooks(merged);
          localStorage.setItem("kaviyam_books", JSON.stringify(merged));
        } else {
          setBooks(PRESET_BOOKS);
          localStorage.setItem("kaviyam_books", JSON.stringify(PRESET_BOOKS));
        }
      } catch (err) {
        console.error("Could not load published books:", err);
        setBooks(PRESET_BOOKS);
      }
    };

    fetchFirestoreBooks();
  }, [currentUser?.id]);

  // Strict user data isolation: clear previous user's state whenever active UID changes
  // (e.g. User A -> logout -> User B, or User A -> Guest).
  useEffect(() => {
    const nextUserId =
      currentUser && currentUser.id !== GUEST_USER_SCOPE && auth.currentUser?.uid === currentUser.id
        ? currentUser.id
        : GUEST_USER_SCOPE;
    const prevUserId = lastActiveUserIdRef.current;

    if (prevUserId && prevUserId !== nextUserId) {
      if (prevUserId !== GUEST_USER_SCOPE) {
        clearLocalUserReadingData(prevUserId);
      }
      setReadingHistory({});
      setBookmarks([]);
      setPurchases([]);
      setPurchasedBookIds(new Set());
      setUserAttempts([]);
    }
    lastActiveUserIdRef.current = nextUserId;
  }, [currentUser?.id]);

  // Subscribe to verified user purchases (read-only on client)
  useEffect(() => {
    if (!currentUser || currentUser.id === GUEST_USER_SCOPE || !auth.currentUser || auth.currentUser.uid !== currentUser.id) {
      setPurchases([]);
      setPurchasedBookIds(new Set());
      return;
    }

    return subscribeUserPurchases(
      currentUser.id,
      (records) => {
        setPurchases(records);
        setPurchasedBookIds(new Set(records.map((r) => r.bookId)));
      },
      () => {
        setPurchases([]);
        setPurchasedBookIds(new Set());
      }
    );
  }, [currentUser?.id]);

  // Subscribe to user bookmarks (Firestore for signed-in users, guest localStorage otherwise)
  useEffect(() => {
    if (!currentUser || currentUser.id === GUEST_USER_SCOPE || !auth.currentUser || auth.currentUser.uid !== currentUser.id) {
      clearLocalUserReadingData();
      setBookmarks(readLocalBookmarks(GUEST_USER_SCOPE));
      return;
    }

    const uid = currentUser.id;
    setBookmarks([]);
    return subscribeUserBookmarks(
      uid,
      (ids) => {
        setBookmarks(ids);
        writeLocalBookmarks(ids, uid);
      },
      () => {
        setBookmarks(readLocalBookmarks(uid));
      }
    );
  }, [currentUser?.id]);

  // Subscribe to user reading history (Firestore for signed-in users, guest localStorage otherwise)
  useEffect(() => {
    if (!currentUser || currentUser.id === GUEST_USER_SCOPE || !auth.currentUser || auth.currentUser.uid !== currentUser.id) {
      clearLocalUserReadingData();
      setReadingHistory(readLocalReadingHistory(GUEST_USER_SCOPE));
      setHistoryLoaded(true);
      return;
    }

    const uid = currentUser.id;
    setReadingHistory({});
    setHistoryLoaded(false);
    return subscribeReadingHistory(
      uid,
      (history) => {
        setReadingHistory(history);
        writeLocalReadingHistory(history, uid);
        setHistoryLoaded(true);
      },
      () => {
        setReadingHistory(readLocalReadingHistory(uid));
        setHistoryLoaded(true);
      }
    );
  }, [currentUser?.id]);

  // Load User Quiz Attempts from Firestore or LocalStorage
  useEffect(() => {
    const fetchQuizAttempts = async () => {
      if (!currentUser) {
        setUserAttempts([]);
        return;
      }

      const isFirebaseAuthUser = auth.currentUser && auth.currentUser.uid === currentUser.id;

      if (!isFirebaseAuthUser || currentUser.id === "guest-user-session") {
        try {
          const cached = currentUser.id === "guest-user-session"
            ? localStorage.getItem("kaviyam_guest_quiz_attempts")
            : localStorage.getItem("kaviyam_quiz_attempts");
          setUserAttempts(cached ? JSON.parse(cached) : []);
        } catch (_) {
          setUserAttempts([]);
        }
        return;
      }

      try {
        const attemptsSnapshot = await getDocs(collection(db, "users", currentUser.id, "quizAttempts"));
        const loadedAttempts: QuizAttempt[] = [];
        attemptsSnapshot.forEach((docSnap) => {
          loadedAttempts.push(docSnap.data() as QuizAttempt);
        });
        
        // Sort newest first
        loadedAttempts.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
        setUserAttempts(loadedAttempts);
        localStorage.setItem("kaviyam_quiz_attempts", JSON.stringify(loadedAttempts));
      } catch (_) {
        // Fallback to localStorage gracefully
        try {
          const cached = localStorage.getItem("kaviyam_quiz_attempts");
          setUserAttempts(cached ? JSON.parse(cached) : []);
        } catch (_) {
          setUserAttempts([]);
        }
      }
    };

    fetchQuizAttempts();
  }, [currentUser]);

  // Save Helpers
  const saveBooks = async (updatedBooks: Book[]) => {
    setBooks(updatedBooks);
    localStorage.setItem("kaviyam_books", JSON.stringify(updatedBooks));
  };

  const saveUsers = async (updatedUsers: User[]) => {
    setUsers(updatedUsers);
    localStorage.setItem("kaviyam_users", JSON.stringify(updatedUsers));
  };

  const saveBookmarks = async (updatedBms: string[]) => {
    setBookmarks(updatedBms);
    localStorage.setItem("kaviyam_bookmarks", JSON.stringify(updatedBms));
  };

  const addSystemLog = async (action: string, status: "Success" | "Failed" | "Blocked") => {
    const newLog: SecurityLog = {
      id: `log-${Date.now()}`,
      action,
      timestamp: new Date().toISOString(),
      device: "Linux Chrome",
      ip: "127.0.0.1",
      status
    };
    setSecurityLogs((prev) => [newLog, ...prev]);
  };

  // REAL FIREBASE AUTH METHOD 1: EMAIL & PASSWORD SIGN IN
  const handleLogin = async (emailInput: string, passwordInput: string) => {
    const cleanEmail = emailInput.trim().toLowerCase();
    try {
      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
      const token = await getIdTokenResult(userCredential.user, true);
      addSystemLog(`Firebase Login Success (${cleanEmail})`, "Success");
      navigateAfterAuthSuccess(token.claims.admin === true);
      return { success: true };
    } catch (err: any) {
      console.error("Firebase Login error:", err);
      const code = err?.code || "";

      let friendly = "Invalid credentials. Please check your email and password.";

      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        friendly = "Incorrect password. Please verify your credentials.";
      } else if (code === "auth/user-not-found") {
        friendly = "No account found matching this email address.";
      } else if (code === "auth/invalid-email") {
        friendly = "Please enter a valid email address.";
      } else if (code === "auth/too-many-requests") {
        friendly = "Access temporarily disabled due to multiple failed login attempts. Please try again later.";
      } else if (code === "auth/api-key-not-valid") {
        friendly = "Authentication service connection restored. Please try again.";
      }

      addSystemLog(`Login Failed (${cleanEmail}): ${friendly}`, "Failed");
      return { success: false, error: friendly };
    }
  };

  // REAL FIREBASE AUTH METHOD: REGISTER USER
  const handleRegister = async (emailInput: string, usernameInput: string, dobInput: string, genderInput: string, passwordInput?: string) => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!passwordInput) return { success: false, error: "கடவுச்சொல்லை உள்ளிடவும்." };

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
      const uid = userCredential.user.uid;
      const emailVerified = userCredential.user.emailVerified;

      const newUser: User = {
        id: uid,
        email: cleanEmail,
        username: usernameInput,
        name: usernameInput,
        isVerified: emailVerified,
        profile: {
          username: usernameInput,
          bio: "Just joined Kaviyam Readers!",
          profilePhoto: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=100",
          dob: dobInput || "2000-01-01",
          gender: genderInput || "Not Specified",
          privacy: { publicBookshelf: true, showActivity: true }
        },
        security: { is2FAEnabled: false, isBlocked: false, loginAttempts: 0 },
        createdAt: new Date().toISOString()
      };

      saveUsers([...users, newUser]);
      setCurrentUser(newUser);
      localStorage.setItem("kaviyam_current_user", JSON.stringify(newUser));
      addSystemLog(`Account Created (${cleanEmail})`, "Success");
      navigateAfterAuthSuccess();
      return { success: true };
    } catch (err: any) {
      console.error("Registration error:", err);
      const code = err?.code || "";
      let friendly = "Account registration failed.";

      if (code === "auth/email-already-in-use") {
        friendly = "This email address is already registered. Please sign in instead.";
      } else if (code === "auth/weak-password") {
        friendly = "Password is too weak. Please enter at least 6 characters.";
      } else if (code === "auth/invalid-email") {
        friendly = "Please enter a valid email address.";
      }

      addSystemLog(`Registration Failed (${cleanEmail}): ${friendly}`, "Failed");
      return { success: false, error: friendly };
    }
  };

  // REAL FIREBASE AUTH METHOD: FORGOT PASSWORD
  const handleForgotPassword = async (emailInput: string) => {
    const cleanEmail = emailInput.trim().toLowerCase();
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      addSystemLog(`Password Reset Email Sent (${cleanEmail})`, "Success");
      return { success: true };
    } catch (err: any) {
      const code = err?.code || "";
      let friendly = "Failed to send password reset email.";
      if (code === "auth/user-not-found") {
        friendly = "No account found matching this email address.";
      } else if (code === "auth/invalid-email") {
        friendly = "Please enter a valid email address.";
      }
      return { success: false, error: friendly };
    }
  };

  // REAL FIREBASE AUTH METHOD 3: GOOGLE SIGN-IN
  const isGooglePopupActiveRef = useRef(false);

  const handleGoogleLogin = async (): Promise<{ success: boolean; error?: string }> => {
    if (isGooglePopupActiveRef.current) return { success: false, error: "Popup already active" };
    isGooglePopupActiveRef.current = true;

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      let result: UserCredential | null = null;
      try {
        result = await signInWithPopup(auth, provider);
      } catch (popupErr: any) {
        if (popupErr?.code === "auth/popup-blocked") {
          await signInWithRedirect(auth, provider);
          return { success: true };
        }
        if (popupErr?.code === "auth/unauthorized-domain") {
          // Handled in catch block below
          throw popupErr;
        }
        throw popupErr;
      }

      if (result?.user) {
        const token = await getIdTokenResult(result.user, true);
        addSystemLog(`Google Sign-In Success (${result.user.email || result.user.uid})`, "Success");
        navigateAfterAuthSuccess(token.claims.admin === true);
        return { success: true };
      }
      return { success: true };
    } catch (err: any) {
      const code = err?.code || "";

      console.error("Google Auth error:", err);
      let friendly = "Google Sign-In failed.";

      if (code === "auth/popup-closed-by-user") {
        friendly = "Google Sign-In window was closed before completing.";
      } else if (code === "auth/popup-blocked") {
        friendly = "Browser blocked popup window. Redirecting...";
      } else if (code === "auth/unauthorized-domain") {
        friendly = "இந்த இணைய முகவரி Firebase Authorized Domains பட்டியலில் சேர்க்கப்படவில்லை.";
      }

      addSystemLog(`Google Sign-In Failed: ${code || friendly}`, "Failed");
      return { success: false, error: friendly };
    } finally {
      isGooglePopupActiveRef.current = false;
    }
  };

  const handleSendPhoneOTP = async (phoneInput: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const cleanedPhone = phoneInput.trim().replace(/[\s\-()]/g, "");
      const phone = cleanedPhone.startsWith("+")
        ? cleanedPhone
        : formatE164PhoneNumber("+91", cleanedPhone);
      await sendPhoneOtp(phone);
      return { success: true };
    } catch (error) {
      console.error("Firebase phone OTP dispatch failed:", error);
      return { success: false, error: getPhoneAuthErrorMessage(error) };
    }
  };

  const handleVerifyPhoneOTP = async (otp: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const credential = await verifyPhoneOtp(otp);
      const user = credential.user;
      const userRef = doc(db, "users", user.uid);
      const existing = await getDoc(userRef);
      const existingData = existing.data();
      const existingRole = existingData?.role;
      const role = existingRole === "editor" || existingRole === "admin" ? existingRole : "user";
      const token = await getIdTokenResult(user, true);
      const isAdmin = token.claims.admin === true || existingData?.isAdmin === true || role === "admin";

      await setDoc(userRef, {
        uid: user.uid,
        phoneNumber: user.phoneNumber,
        displayName: existingData?.displayName || user.phoneNumber || "Phone Reader",
        role,
        isAdmin,
        createdAt: existingData?.createdAt || serverTimestamp(),
        lastLogin: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(existingData?.email ? { email: existingData.email } : {}),
      }, { merge: true });

      addSystemLog(`Phone OTP Login Success (${user.phoneNumber || user.uid})`, "Success");
      navigateAfterAuthSuccess(isAdmin);
      return { success: true };
    } catch (error) {
      console.error("Firebase phone OTP verification failed:", error);
      addSystemLog("Phone OTP Login Failed", "Failed");
      return { success: false, error: getPhoneAuthErrorMessage(error) };
    }
  };

  // LOGOUT METHOD (clears previous user's reading data from state & local cache)
  const handleLogout = async () => {
    const previousUid = auth.currentUser?.uid || currentUser?.id || null;
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Firebase sign-out failed:", error);
      return;
    }
    clearLocalUserReadingData(previousUid);
    localStorage.removeItem("kaviyam_current_user");
    setCurrentUser(null);
    setBookmarks([]);
    setReadingHistory({});
    setHistoryLoaded(true);
    setPurchases([]);
    setPurchasedBookIds(new Set());
    setUserAttempts([]);
    setSelectedBookIdState(null);
    setReaderMode(false);
    setQuizPlaying(false);
    setSelectedQuizId(null);
    window.history.replaceState({}, "", "/login");
    setActiveTabState("login");
    addSystemLog("User Logged Out", "Success");
  };

  // Toggle Bookmarks (strictly scoped to signed-in UID in Firestore or guest localStorage)
  const handleToggleBookmark = (bookId: string) => {
    const isSignedInFirebaseUser = Boolean(
      currentUser &&
        currentUser.id !== GUEST_USER_SCOPE &&
        auth.currentUser?.uid === currentUser.id
    );
    const scopeId = isSignedInFirebaseUser && currentUser ? currentUser.id : GUEST_USER_SCOPE;
    const isB = bookmarks.includes(bookId);
    const updated = isB ? bookmarks.filter((id) => id !== bookId) : [bookId, ...bookmarks];
    setBookmarks(updated);
    writeLocalBookmarks(updated, scopeId);

    if (isSignedInFirebaseUser && currentUser) {
      void toggleUserBookmark(currentUser.id, bookId, isB).catch((error) => {
        console.error("Could not sync bookmark to Firestore:", error);
      });
    }
  };

  // Persist PDF reading progress (Firestore `reading_history` for signed-in users, guest localStorage otherwise)
  const handleReadingProgressChange = useCallback(
    (bookId: string, page: number, totalPages: number) => {
      const isSignedInFirebaseUser = Boolean(
        currentUser &&
          currentUser.id !== GUEST_USER_SCOPE &&
          auth.currentUser?.uid === currentUser.id
      );
      const scopeId = isSignedInFirebaseUser && currentUser ? currentUser.id : GUEST_USER_SCOPE;
      const safePage = Math.max(1, Math.floor(page));
      const safeTotal = totalPages > 0 ? Math.max(safePage, Math.floor(totalPages)) : 0;
      const progress =
        safeTotal > 0 ? Math.min(100, Math.round((safePage / safeTotal) * 100)) : 0;
      const nowIso = new Date().toISOString();
      const record: ReadingHistoryRecord = {
        id: `${scopeId}_${bookId}`,
        userId: scopeId,
        bookId,
        lastPage: safePage,
        currentPage: safePage,
        ...(safeTotal > 0 ? { totalPages: safeTotal, progress, progressPercent: progress } : {}),
        updatedAt: nowIso,
        lastReadAt: nowIso,
      };
      setReadingHistory((prev) => {
        const next = { ...prev, [bookId]: record };
        writeLocalReadingHistory(next, scopeId);
        return next;
      });

      if (isSignedInFirebaseUser && currentUser) {
        void saveReadingProgress(currentUser.id, bookId, safePage, safeTotal).catch((error) => {
          console.error("Could not sync reading progress to Firestore:", error);
        });
      }
    },
    [currentUser]
  );

  // Chapter Reading Completion Award
  const handleChapterComplete = async (chapterNum: number) => {
    if (!currentUser || !selectedBook) return;
    const userId = currentUser.id;
    const sourceId = `read-${selectedBook.id}-ch-${chapterNum}-${userId}`;
    const xpAmount = 50; // Award 50 XP per chapter read
    const descTa = `${selectedBook.title} - அத்தியாயம் ${chapterNum} வாசித்து முடிக்கப்பட்டது`;
    const descEn = `Completed reading Chapter ${chapterNum} of ${selectedBook.title}`;
    const description = lang === "ta" ? descTa : descEn;

    const res = await awardXp(userId, "reading", description, xpAmount, sourceId);

    if (res.success) {
      const cached = localStorage.getItem("kaviyam_current_user");
      if (cached) {
        const updated = JSON.parse(cached);
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => u.id === updated.id ? updated : u));
      }
    }
  };

  // Add Custom / Ingested Book
  const handleAddCustomBook = (newBook: Book) => {
    const updated = [...books, newBook];
    saveBooks(updated);
  };

  const handleDownloadBook = async (book: Book, cachedBlob?: Blob) => {
    const isPremium = Boolean(
      (book.isPaid || book.isFree === false || book.bookType === "premium") &&
        Number(book.numericPrice ?? book.price ?? 0) > 0
    );
    if (isPremium && !purchasedBookIds.has(book.id)) {
      window.alert("இந்த கட்டண நூலைப் பதிவிறக்க முதலில் பாதுகாப்பாகக் கொள்முதல் செய்ய வேண்டும்.");
      return;
    }
    const storagePath = book.pdfStoragePath || book.storagePath;
    if (storagePath && book.allowDownload !== true) {
      window.alert("இந்த நூலைப் பதிவிறக்க அனுமதி இல்லை.");
      return;
    }

    try {
      let blob = cachedBlob;
      if (!blob && storagePath) {
        blob = await getBlob(storageRef(storage, storagePath));
      }

      if (!blob && book.pdfUrl) {
        const link = document.createElement("a");
        link.href = book.pdfUrl;
        link.download = `${book.title.replace(/[<>:"/\\|?*]/g, "_")}.pdf`;
        link.rel = "noopener";
        link.click();
        return;
      }
      if (!blob) throw new Error("நூல் கோப்பு கிடைக்கவில்லை.");

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${book.title.replace(/[<>:"/\\|?*]/g, "_")}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      if (auth.currentUser) {
        void addDoc(collection(db, "downloads"), {
          uid: auth.currentUser.uid,
          bookId: book.id,
          downloadedAt: serverTimestamp(),
        }).catch((error) => console.error("Could not save download history:", error));
      }
    } catch (error) {
      console.error("Book download failed:", error);
      window.alert("பதிவிறக்கம் தோல்வியடைந்தது. இணைய இணைப்பையும் அனுமதியையும் சரிபார்க்கவும்.");
    }
  };

  const handlePublishedBookSaved = async (record: FirestoreBook) => {
    if (!record.published) {
      await saveBooks(books.filter((book) => book.id !== record.id));
      return;
    }
    let coverUrl = record.coverUrl || "";
    if (record.coverPath) {
      try {
        coverUrl = await getDownloadURL(storageRef(storage, record.coverPath));
      } catch (error) {
        console.error("Could not load uploaded book cover:", error);
      }
    }
    const chapters = record.contentType === "novel" && record.allowOnlineReading
      ? await getPublishedNovelChapters(record.id)
      : [];
    const newBook = toLibraryBook({
      ...record,
      coverUrl,
      ...(record.contentType === "novel" ? { chapters: chapters.map((chapter) => ({
        id: chapter.id,
        chapterNumber: chapter.chapterNumber,
        chapterTitle: chapter.titleTamil,
        content: chapter.content,
      })) } : {}),
    } as FirestoreBook & Record<string, unknown>);
    const updated = [newBook, ...books.filter((book) => book.id !== newBook.id)];
    saveBooks(updated);
  };

  const handleManagedBookDeleted = (bookId: string) => {
    void saveBooks(books.filter((book) => book.id !== bookId));
  };

  // Submit Quiz Attempt to Firestore or LocalStorage
  const handleSubmitQuiz = async (attempt: QuizAttempt) => {
    if (!currentUser) return;

    const isFirebaseAuthUser = auth.currentUser && auth.currentUser.uid === currentUser.id;

    if (!isFirebaseAuthUser || currentUser.id === "guest-user-session") {
      const updatedAttempts = [attempt, ...userAttempts.filter(a => a.attemptId !== attempt.attemptId)];
      setUserAttempts(updatedAttempts);
      if (currentUser.id === "guest-user-session") {
        localStorage.setItem("kaviyam_guest_quiz_attempts", JSON.stringify(updatedAttempts));
      }
      localStorage.setItem("kaviyam_quiz_attempts", JSON.stringify(updatedAttempts));
    } else {
      try {
        await setDoc(doc(db, "users", currentUser.id, "quizAttempts", attempt.attemptId), attempt);
        const updatedAttempts = [attempt, ...userAttempts.filter(a => a.attemptId !== attempt.attemptId)];
        setUserAttempts(updatedAttempts);
        localStorage.setItem("kaviyam_quiz_attempts", JSON.stringify(updatedAttempts));
      } catch (_) {
        const updatedAttempts = [attempt, ...userAttempts.filter(a => a.attemptId !== attempt.attemptId)];
        setUserAttempts(updatedAttempts);
        localStorage.setItem("kaviyam_quiz_attempts", JSON.stringify(updatedAttempts));
      }
    }

    // Award XP for Quiz Submission
    const xpBase = 100;
    const xpBonus = Math.round(attempt.score * 2); // Perfect score gets +200 XP bonus, total +300 XP
    const xpTotal = xpBase + xpBonus;
    const descTa = `${attempt.title || "வினாடி வினா"} - வினாடி வினா நிறைவு செய்யப்பட்டுள்ளது (மதிப்பெண்: ${attempt.score}%)`;
    const descEn = `Completed Quiz: ${attempt.title || "Quiz"} with score ${attempt.score}%`;
    const description = lang === "ta" ? descTa : descEn;
    const userId = currentUser.id;
    const sourceId = `quiz-${attempt.attemptId}-${userId}`;

    const res = await awardXp(userId, "quiz", description, xpTotal, sourceId);
    if (res.success) {
      const cached = localStorage.getItem("kaviyam_current_user");
      if (cached) {
        const updated = JSON.parse(cached);
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => u.id === updated.id ? updated : u));
      }
    }

    setActiveQuizAttempt(attempt);
    setQuizPlaying(false);
  };

  const selectedBook = books.find((b) => b.id === selectedBookId);

  // 1. LOADING SCREEN DURING AUTH INITIALIZATION
  if (isAuthInitializing) {
    return (
      <div className="min-h-screen bg-[#3B0B12] text-amber-100 flex flex-col items-center justify-center font-sans space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#9A7B24] p-0.5 shadow-2xl animate-pulse">
          <div className="w-full h-full bg-[#3B0B12] rounded-xl flex items-center justify-center">
            <BookOpen className="w-7 h-7 text-[#D4AF37]" />
          </div>
        </div>
        <h2 className="font-serif text-2xl font-extrabold text-white tracking-wide">
          Kaviyam<span className="text-[#D4AF37] font-normal">-Reading</span>
        </h2>
        <p className="text-xs text-amber-200/60 font-sans tracking-wider">
          {lang === "ta" ? "சரிபார்க்கப்படுகிறது..." : "Initializing session..."}
        </p>
      </div>
    );
  }

  // GUEST LOGIN METHOD
  const handleGuestLogin = (redirectHome: boolean = true) => {
    const guestUser: User = {
      id: "guest-user-session",
      uid: "guest-user-session",
      email: "guest@kaviyam.com",
      username: lang === "ta" ? "விருந்தினர் வாசகர்" : "Guest Reader",
      isVerified: true,
      role: "reader",
      createdAt: new Date().toISOString(),
      profile: {
        username: lang === "ta" ? "விருந்தினர் வாசகர்" : "Guest Reader",
        bio: "Guest Explorer Mode",
        profilePhoto: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=100",
        dob: "2000-01-01",
        gender: "other",
        privacy: { publicBookshelf: true, showActivity: true }
      },
      security: { is2FAEnabled: false, isBlocked: false, loginAttempts: 0 }
    };
    setCurrentUser(guestUser);
    try {
      localStorage.setItem("kaviyam_current_user", JSON.stringify(guestUser));
    } catch {}
    addSystemLog("Guest Session Started", "Success");
    if (activeTab === "login" || redirectHome) {
      navigateAfterAuthSuccess();
    }
  };

  // 2. EXPLICIT AUTH ROUTE: SHOW LOGIN SCREEN
  if (activeTab === "login") {
    return (
      <Auth
        currentUser={currentUser}
        initialMode={authInitialMode}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onForgotPassword={handleForgotPassword}
        onResetPasswordWithToken={async () => ({ success: true })}
        onResendVerification={async () => ({ success: true })}
        resetToken={resetToken}
        setResetToken={setResetToken}
        addSystemLog={addSystemLog}
        onGoogleLogin={handleGoogleLogin}
        onSendPhoneOTP={handleSendPhoneOTP}
        onVerifyPhoneOTP={handleVerifyPhoneOTP}
        onGuestLogin={handleGuestLogin}
        onCancel={() => navigateTo("home")}
        lang={lang}
        onLanguageChange={handleLanguageChange}
      />
    );
  }

  // 3. AUTHENTICATED: READER MODE (FULL SCREEN)
  if (readerMode && selectedBook) {
    if (selectedBook.pdfStoragePath || selectedBook.storagePath || selectedBook.pdfUrl) {
      return (
        <StoragePdfReader
          book={selectedBook}
          initialPage={
            readingHistory[selectedBook.id]?.lastPage ??
            readingHistory[selectedBook.id]?.currentPage ??
            readingChapterNum ??
            1
          }
          progressReady={historyLoaded}
          onProgressChange={(page, totalPages) =>
            handleReadingProgressChange(selectedBook.id, page, totalPages)
          }
          isPurchased={purchasedBookIds.has(selectedBook.id)}
          lang={lang}
          onClose={() => {
            setReaderMode(false);
            navigateTo("catalog", selectedBook.id);
          }}
          onDownload={(book, cachedBlob) => { void handleDownloadBook(book, cachedBlob); }}
        />
      );
    }
    return (
      <Reader
        book={selectedBook}
        initialChapter={readingChapterNum}
        onBack={() => {
          setReaderMode(false);
          navigateTo("catalog", selectedBook.id);
        }}
        isBookmarked={bookmarks.includes(selectedBook.id)}
        onToggleBookmark={() => handleToggleBookmark(selectedBook.id)}
        lang={lang}
        onChapterComplete={handleChapterComplete}
      />
    );
  }

  const isDarkLibraryRoute =
    Boolean(selectedBookId) ||
    ["home", "tamil-library", "catalog", "library", "mybooks"].includes(activeTab);

  // 4. AUTHENTICATED: MAIN WEBSITE LAYOUT
  return (
    <div className={`min-h-screen flex flex-col font-sans max-w-full overflow-x-hidden transition-colors ${isDarkLibraryRoute ? "bg-[#060b18] text-slate-100 selection:bg-purple-500/40 selection:text-white" : "bg-[#FDFBF7] text-stone-900 selection:bg-[#F5E6B3] selection:text-[#3B0B12]"}`}>
      
      {/* Header Bar */}
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setMobileMenuOpen(false);
          navigateTo(tab);
        }}
        lang={lang}
        onLanguageChange={handleLanguageChange}
        currentUser={currentUser}
        onSignInClick={() => {
          setAuthInitialMode("login");
          navigateTo("login");
        }}
        onSignOutClick={handleLogout}
        onGuestLogin={() => handleGuestLogin(false)}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim() && activeTab !== "tamil-library" && activeTab !== "catalog") {
            navigateTo("tamil-library");
          }
        }}
        unreadEmailCount={emails.filter(e => !e.read).length}
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        isMobileMenuOpen={mobileMenuOpen}
        onPlayIntro={() => setIsIntroOpen(true)}
      />

      {/* Cinematic Intro Overlay Component */}
      <CinematicIntro 
        isOpen={isIntroOpen} 
        onClose={() => setIsIntroOpen(false)} 
        onComplete={() => {}} 
      />

      {/* Main Workspace Layout (Sidebar + Content Body) */}
      <div className="flex-1 flex relative max-w-full overflow-x-hidden">
        
        {/* Left Sidebar Navigation */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setMobileMenuOpen(false);
            navigateTo(tab);
          }}
          lang={lang}
          currentUser={currentUser}
          onSignOut={handleLogout}
          onGuestLogin={() => handleGuestLogin(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          userAttempts={userAttempts}
          activeCategory={activeCategory}
          activeSmartCollection={activeSmartCollection}
          onSelectCategory={(categoryId) => {
            setMobileMenuOpen(false);
            setActiveCategory(categoryId);
            setActiveSmartCollection("");
            navigateTo("tamil-library");
          }}
          onSelectSmartCollection={(collectionId) => {
            setMobileMenuOpen(false);
            setActiveSmartCollection(collectionId);
            if (collectionId === "surprise" || collectionId === "random") {
              if (books.length > 0) {
                const randomBook = books[Math.floor(Math.random() * books.length)];
                navigateTo("catalog", randomBook.id);
              }
            } else {
              let targetCat = "all";
              if (collectionId === "tonight") targetCat = "novels";
              else if (collectionId === "morning") targetCat = "stories";
              else if (collectionId === "quick") targetCat = "stories";
              else if (collectionId === "hidden") targetCat = "rare";
              else if (collectionId === "discover") targetCat = "all";
              
              setActiveCategory(targetCat);
              navigateTo("tamil-library");
            }
          }}
          onPlayIntro={() => {
            setMobileMenuOpen(false);
            setIsIntroOpen(true);
          }}
          onStartReading={() => {
            setMobileMenuOpen(false);
            if (books.length > 0) {
              const firstBook = books[0];
              setSelectedBookIdState(firstBook.id);
              setReadingChapterNum(1);
              setReaderMode(true);
              window.history.pushState({}, "", `/reader/${firstBook.id}`);
            }
          }}
        />

        {/* Content Body Container */}
        <div className={`flex-1 min-w-0 transition-all duration-300 ${sidebarCollapsed ? "md:ml-20" : "md:ml-64"} ml-0 overflow-x-hidden`}>
          
          {/* Public Hero section on Home tab */}
          {activeTab === "home" && !selectedBookId && (
            <PublicHero
              lang={lang}
              totalBooks={books.length}
              readablePdfCount={
                books.filter((b) => Boolean(b.hasVerifiedPdf || b.pdfUrl || b.pdfStoragePath || b.storagePath)).length
              }
              categoryCount={12}
              onBrowseBooks={() => navigateTo("tamil-library")}
              onStartReading={() => {
                const readable =
                  books.find((b) => Boolean(b.hasVerifiedPdf || b.pdfUrl || b.pdfStoragePath || b.storagePath)) ||
                  PRESET_BOOKS[0];
                setSelectedBookIdState(readable.id);
                setReadingChapterNum(
                  readingHistory[readable.id]?.lastPage ??
                    readingHistory[readable.id]?.currentPage ??
                    1
                );
                setReaderMode(true);
                window.history.pushState({}, "", `/reader/${readable.id}`);
              }}
              onPlayIntro={() => setIsIntroOpen(true)}
              onGuestLogin={() => handleGuestLogin(false)}
              isGuest={currentUser?.id === "guest-user-session"}
            />
          )}

          {/* Guest Mode Active Banner */}
          {currentUser && currentUser.id === "guest-user-session" && !isGuestBannerDismissed && (
            <div className="mx-4 sm:mx-6 lg:mx-8 mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-stone-50 to-amber-100/60 border border-amber-300/80 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-200/60 border border-amber-300 flex items-center justify-center shrink-0 text-[#3B0B12]">
                  <Compass className="w-4 h-4 text-[#5C121E]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#3B0B12]">
                      {lang === "ta" ? "விருந்தினர் பயன்முறை செயலில் உள்ளது" : "Guest Mode Active"}
                    </span>
                    <span className="text-[10px] bg-amber-200/90 text-amber-950 font-bold px-1.5 py-0.2 rounded-md">
                      {lang === "ta" ? "உள்ளூர் சேமிப்பு" : "Local Session"}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 line-clamp-1 sm:line-clamp-none mt-0.5">
                    {lang === "ta"
                      ? "நூல்கள் & வினாடி வினாக்களைத் தடையின்றி வாசிக்கலாம். வாசிப்பு சாதனைகளை நிரந்தரமாகப் பாதுகாக்க எப்போது வேண்டுமானாலும் கணக்கில் உள்நுழையவும்."
                      : "You can read books & attend quizzes. Sign in anytime to permanently sync your progress and XP across devices."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <button
                  onClick={() => {
                    setAuthInitialMode("login");
                    navigateTo("login");
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#5C121E] hover:bg-[#3B0B12] text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lang === "ta" ? "கணக்கில் உள்நுழைக" : "Sign In to Save"}</span>
                </button>
                <button
                  onClick={() => setIsGuestBannerDismissed(true)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-amber-200/40 transition-colors cursor-pointer"
                  title="Dismiss banner"
                  aria-label="Dismiss banner"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
            
            {/* BOOK DETAILS VIEW */}
            {selectedBookId && selectedBook ? (
              <BookDetails
                book={selectedBook}
                allBooks={books}
                onSelectBook={(id) => navigateTo("catalog", id)}
                onBack={() => navigateTo(activeTab)}
                onStartReading={(chNum) => {
                  setReadingChapterNum(chNum || 1);
                  setReaderMode(true);
                  if (selectedBookId) window.history.pushState({}, "", `/reader/${selectedBookId}`);
                }}
                isBookmarked={bookmarks.includes(selectedBook.id)}
                onToggleBookmark={() => handleToggleBookmark(selectedBook.id)}
                lang={lang}
                onDownloadBook={(book) => { void handleDownloadBook(book); }}
                purchased={purchasedBookIds.has(selectedBook.id)}
                purchaseRecord={purchases.find((p) => p.bookId === selectedBook.id)}
                purchasedBookIds={purchasedBookIds}
                bookmarks={bookmarks}
                readingHistory={readingHistory}
                isSignedIn={Boolean(currentUser && currentUser.id !== "guest-user-session" && auth.currentUser?.uid === currentUser.id)}
                onRequireLogin={() => {
                  setAuthInitialMode("login");
                  navigateTo("login");
                }}
                onPurchased={() => setPurchasedBookIds((current) => new Set([...current, selectedBook.id]))}
              />
            ) : (
              <>
                {/* ROUTE: HOME / DASHBOARD */}
                {activeTab === "home" && (
                  <TamilDashboard
                    books={books}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    bookmarks={bookmarks}
                    onToggleBookmark={handleToggleBookmark}
                    onAddCustomBook={handleAddCustomBook}
                    onViewAllBooks={() => navigateTo("tamil-library")}
                    purchasedBookIds={purchasedBookIds}
                    readingHistory={readingHistory}
                    lang={lang}
                  />
                )}

                {/* ROUTE: TAMIL LIBRARY (/tamil-library) */}
                {activeTab === "tamil-library" && (
                  <TamilLibrary
                    books={books}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    bookmarks={bookmarks}
                    onToggleBookmark={handleToggleBookmark}
                    onAddCustomBook={handleAddCustomBook}
                    purchasedBookIds={purchasedBookIds}
                    readingHistory={readingHistory}
                    lang={lang}
                    externalCategory={activeCategory}
                    onCategoryChange={(cat) => {
                      setActiveCategory(cat);
                      setActiveSmartCollection("");
                    }}
                  />
                )}

                {/* ROUTE: TAMIL VIDEO LIBRARY (/tamil-videos) */}
                {activeTab === "tamil-videos" && <TamilVideoLibrary lang={lang} />}

                {/* ROUTE: TAMIL SHORTS (/tamil-shorts) */}
                {activeTab === "tamil-shorts" && <TamilShorts lang={lang} />}

                {/* ROUTE: CATALOG LIBRARY (/catalog) */}
                {(activeTab === "catalog" || activeTab === "library") && (
                  <Library
                    books={books}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    bookmarks={bookmarks}
                    onToggleBookmark={handleToggleBookmark}
                    purchasedBookIds={purchasedBookIds}
                    readingHistory={readingHistory}
                    lang={lang}
                  />
                )}

                {/* ROUTE: MY BOOKS (/my-books) */}
                {activeTab === "mybooks" && (
                  <MyBooks
                    books={books}
                    bookmarks={bookmarks}
                    purchases={purchases}
                    readingHistory={readingHistory}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    onRemoveBookmark={handleToggleBookmark}
                    isSignedIn={Boolean(currentUser && currentUser.id !== "guest-user-session" && auth.currentUser?.uid === currentUser.id)}
                    onSignInClick={() => {
                      setAuthInitialMode("login");
                      navigateTo("login");
                    }}
                    lang={lang}
                  />
                )}

                {/* ROUTE: PROGRESS (/progress) */}
                {activeTab === "progress" && (
                  <ProgressDashboard lang={lang} />
                )}

                {/* ROUTE: QUIZZES (/quizzes) */}
                {activeTab === "quizzes" && (
                  quizPlaying && selectedQuizId ? (
                    (() => {
                      const activeQuiz = findQuizById(selectedQuizId) || QUIZ_DATABASE[0];
                      return (
                        <QuizPlayer
                          quiz={activeQuiz}
                          currentUser={currentUser}
                          onSubmitQuiz={handleSubmitQuiz}
                          onCancelQuiz={() => {
                            setQuizPlaying(false);
                            setSelectedQuizId(null);
                            window.history.replaceState({}, "", "/quizzes");
                          }}
                          onRequireLogin={(qId) => {
                            const safeId = typeof qId === "string" ? qId : selectedQuizId || "quiz-001";
                            const cleanId = (findQuizById(safeId) || QUIZ_DATABASE[0]).id;
                            localStorage.setItem("pendingQuizId", cleanId);
                            localStorage.setItem("kaviyam_pending_quiz_id", cleanId);
                            localStorage.setItem("pendingQuizRoute", `/quizzes/${cleanId.replace("_", "-")}`);
                            localStorage.setItem("kaviyam_pending_quiz_route", `/quizzes/${cleanId.replace("_", "-")}`);
                            setAuthInitialMode("login");
                            navigateTo("login");
                          }}
                          onRequireRegister={(qId) => {
                            const safeId = typeof qId === "string" ? qId : selectedQuizId || "quiz-001";
                            const cleanId = (findQuizById(safeId) || QUIZ_DATABASE[0]).id;
                            localStorage.setItem("pendingQuizId", cleanId);
                            localStorage.setItem("kaviyam_pending_quiz_id", cleanId);
                            localStorage.setItem("pendingQuizRoute", `/quizzes/${cleanId.replace("_", "-")}`);
                            localStorage.setItem("kaviyam_pending_quiz_route", `/quizzes/${cleanId.replace("_", "-")}`);
                            setAuthInitialMode("login");
                            navigateTo("login");
                          }}
                          onGoogleLogin={handleGoogleLogin}
                          onGuestLogin={() => handleGuestLogin(false)}
                          lang={lang}
                        />
                      );
                    })()
                  ) : activeQuizAttempt ? (
                    <QuizResult
                      attempt={activeQuizAttempt}
                      quiz={findQuizById(activeQuizAttempt.quizId) || { title: activeQuizAttempt.quizTitle || "Quiz" }}
                      onRetake={() => {
                        setActiveQuizAttempt(null);
                        setQuizPlaying(true);
                      }}
                      onNextQuiz={() => {
                        const currentId = activeQuizAttempt.quizId || "quiz-001";
                        const match = currentId.match(/\d+/);
                        const num = match ? parseInt(match[0], 10) : 1;
                        const nextId = `quiz-${String(num + 1).padStart(3, "0")}`;
                        const nextQuiz = findQuizById(nextId);
                        if (nextQuiz) {
                          setSelectedQuizId(nextQuiz.id);
                          setQuizPlaying(true);
                          setActiveQuizAttempt(null);
                          window.history.replaceState({}, "", `/quizzes/${nextQuiz.id.replace("_", "-")}`);
                        } else {
                          setActiveQuizAttempt(null);
                          setSelectedQuizId(null);
                          window.history.replaceState({}, "", "/quizzes");
                        }
                      }}
                      onBackToCenter={() => {
                        setActiveQuizAttempt(null);
                        setSelectedQuizId(null);
                        window.history.replaceState({}, "", "/quizzes");
                      }}
                      lang={lang}
                    />
                  ) : selectedQuizId ? (
                    <QuizDetails
                      quiz={findQuizById(selectedQuizId) || QUIZ_DATABASE[0]}
                      userAttempts={userAttempts}
                      currentUser={currentUser}
                      onBack={() => {
                        setSelectedQuizId(null);
                        window.history.replaceState({}, "", "/quizzes");
                      }}
                      onStartQuiz={(qId) => {
                        const targetId = typeof qId === "string" ? qId : (selectedQuizId || "quiz-001");
                        const found = findQuizById(targetId) || QUIZ_DATABASE[0];
                        const cleanId = found.id;
                        if (!currentUser) {
                          localStorage.setItem("pendingQuizId", cleanId);
                          localStorage.setItem("kaviyam_pending_quiz_id", cleanId);
                          localStorage.setItem("pendingQuizRoute", `/quizzes/${cleanId.replace("_", "-")}`);
                          localStorage.setItem("kaviyam_pending_quiz_route", `/quizzes/${cleanId.replace("_", "-")}`);
                          setSelectedQuizId(cleanId);
                          setLoginModalType("quiz");
                          setShowLoginRequiredModal(true);
                          return;
                        }
                        setSelectedQuizId(cleanId);
                        setQuizPlaying(true);
                        window.history.replaceState({}, "", `/quizzes/${cleanId.replace("_", "-")}`);
                      }}
                      lang={lang}
                    />
                  ) : (
                    <QuizCenter
                      quizzes={QUIZ_DATABASE}
                      userAttempts={userAttempts}
                      currentUser={currentUser}
                      onSelectQuiz={(id) => {
                        const safeId = typeof id === "string" ? id : "quiz-001";
                        const found = findQuizById(safeId) || QUIZ_DATABASE[0];
                        setSelectedQuizId(found.id);
                        window.history.replaceState({}, "", `/quizzes/${found.id.replace("_", "-")}`);
                      }}
                      onViewHistory={() => navigateTo("quiz-history")}
                      onViewLeaderboard={() => navigateTo("quiz-leaderboard")}
                      onBack={() => navigateTo("home")}
                      onGoogleLogin={handleGoogleLogin}
                      onStartQuiz={(id) => {
                        const targetId = typeof id === "string" ? id : "quiz-001";
                        const found = findQuizById(targetId) || QUIZ_DATABASE[0];
                        const cleanId = found.id;
                        if (!currentUser) {
                          localStorage.setItem("pendingQuizId", cleanId);
                          localStorage.setItem("kaviyam_pending_quiz_id", cleanId);
                          localStorage.setItem("pendingQuizRoute", `/quizzes/${cleanId.replace("_", "-")}`);
                          localStorage.setItem("kaviyam_pending_quiz_route", `/quizzes/${cleanId.replace("_", "-")}`);
                          setSelectedQuizId(cleanId);
                          setLoginModalType("quiz");
                          setShowLoginRequiredModal(true);
                          return;
                        }
                        setSelectedQuizId(cleanId);
                        setQuizPlaying(true);
                        window.history.replaceState({}, "", `/quizzes/${cleanId.replace("_", "-")}`);
                      }}
                      lang={lang}
                    />
                  )
                )}

                {/* ROUTE: QUIZ HISTORY (/quiz-history) */}
                {activeTab === "quiz-history" && (
                  <QuizHistory
                    attempts={userAttempts}
                    quizzes={QUIZ_DATABASE}
                    currentUser={currentUser}
                    onSelectQuiz={(id) => {
                      const safeId = typeof id === "string" ? id : "quiz-001";
                      const found = findQuizById(safeId) || QUIZ_DATABASE[0];
                      setSelectedQuizId(found.id);
                      setQuizPlaying(true);
                      navigateTo("quizzes");
                    }}
                    onSelectAttempt={(att) => {
                      setActiveQuizAttempt(att);
                      navigateTo("quizzes");
                      setSelectedQuizId(att.quizId);
                    }}
                    onBackToCenter={() => navigateTo("quizzes")}
                    onRequireLogin={() => {
                      localStorage.setItem("pendingQuizRoute", "/quiz-history");
                      localStorage.setItem("kaviyam_pending_quiz_route", "/quiz-history");
                      setLoginModalType("quiz");
                      setShowLoginRequiredModal(true);
                    }}
                    onViewStats={() => navigateTo("quiz-stats")}
                    lang={lang}
                  />
                )}

                {/* ROUTE: QUIZ LEADERBOARD (/quiz-leaderboard) */}
                {activeTab === "quiz-leaderboard" && (
                  <QuizLeaderboard
                    userAttempts={userAttempts}
                    onBackToCenter={() => navigateTo("quizzes")}
                    lang={lang}
                  />
                )}

                {/* ROUTE: AI FEATURES (/ai-features) */}
                {activeTab === "aifeatures" && (
                  <AIFeatures lang={lang} />
                )}

                {/* ROUTE: PROFILE SETTINGS (/profile) */}
                {activeTab === "profile" && (
                  <Profile currentUser={currentUser} onSelectTab={(t) => navigateTo(t)} lang={lang} />
                )}

                {/* ROUTE: LEVELS SYSTEM (/levels) */}
                {["levels", "level-history", "xp-history"].includes(activeTab) && (
                  <LevelsSystem
                    currentUser={currentUser}
                    books={books}
                    bookmarks={bookmarks}
                    userAttempts={userAttempts}
                    lang={lang}
                    onSelectTab={(t) => navigateTo(t)}
                  />
                )}

                {/* ROUTE: MAILBOX (/mailbox) */}
                {activeTab === "mailbox" && (
                  <EmailInbox
                    emails={emails}
                    onReadEmail={(id) => {
                      setEmails(emails.map((m) => (m.id === id ? { ...m, read: true } : m)));
                    }}
                    onDeleteEmail={(id) => {
                      setEmails(emails.filter((m) => m.id !== id));
                    }}
                    onTriggerLink={(action) => {
                      if (action === "ResetPassword") navigateTo("profile");
                    }}
                  />
                )}

                {/* ROUTE: LOCAL DB (/local-db) */}
                {activeTab === "localdb" && <LocalDatabase />}

                {/* ROUTE: HELP & FAQ (/help) */}
                {activeTab === "help" && <Feedback />}

                {/* ROUTE: SETTINGS (/settings) */}
                {activeTab === "settings" && (
                  <Settings
                    lang={lang}
                    onLanguageChange={handleLanguageChange}
                    isDarkMode={false}
                    onToggleDarkMode={() => {}}
                    onBack={() => navigateTo("home")}
                  />
                )}

                {/* ROUTE: ABOUT */}
                {activeTab === "about" && (
                  <div className="p-8 rounded-3xl bg-white border border-[#E2DDD5] space-y-4 font-sans">
                    <h2 className="font-serif text-2xl font-bold text-[#3B0B12]">
                      {lang === "ta" ? "Kaviyam-Reading பற்றி" : "About Kaviyam-Reading"}
                    </h2>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {lang === "ta"
                        ? "Kaviyam-Reading என்பது நவீன டிஜிட்டல் தொழில்நுட்பத்துடன் தமிழ் இலக்கியங்களை வாசிக்கவும், கற்கவும், அனுபவிக்கவும் உருவாக்கப்பட்ட பிரீமியம் தளமாகும்."
                        : "Kaviyam-Reading is a modern digital platform designed to preserve, promote, and revolutionize the reading experience of Tamil literature."}
                    </p>
                  </div>
                )}

                {activeTab === "news" && <NewsLinksPage />}

                {/* ROUTE: ADMIN */}
                {activeTab === "admin" && (
                  <AdminRoute>
                    <AdminWorkspace
                      uid={auth.currentUser?.uid || ""}
                      onBookSaved={handlePublishedBookSaved}
                      onBookDeleted={handleManagedBookDeleted}
                      legacyTools={(
                        <Admin
                          usersList={users}
                          allSecurityLogs={securityLogs}
                          booksList={books}
                          onBlockUser={() => {}}
                          onDeleteUser={() => {}}
                          isSecurityHardened={isSecurityHardened}
                          onToggleSecurityHardening={() => setIsSecurityHardened(!isSecurityHardened)}
                          customCsp={customCsp}
                          onUpdateCustomCsp={setCustomCsp}
                          currentUserId={currentUser?.id}
                          isAdmin={currentUser?.role === "admin"}
                          onBookSaved={handlePublishedBookSaved}
                        />
                      )}
                    />
                  </AdminRoute>
                )}

                {/* ROUTE: WORD FINDER (/word-finder) */}
                {activeTab === "word-finder" && (
                  <WordFinder
                    currentUser={currentUser}
                    initialPuzzleId={pendingWordFinderPuzzle}
                    onRequireLogin={(puzzleId) => {
                      if (puzzleId) {
                        localStorage.setItem("pendingWordFinderId", puzzleId);
                        localStorage.setItem("kaviyam_pending_word_finder_id", puzzleId);
                      }
                      localStorage.setItem("pendingQuizRoute", "/word-finder");
                      localStorage.setItem("kaviyam_pending_quiz_route", "/word-finder");
                      setLoginModalType("word-finder");
                      setShowLoginRequiredModal(true);
                    }}
                    onBackToHome={() => navigateTo("home")}
                    onSelectTab={(tab) => navigateTo(tab)}
                    onLevelUp={(lvl, name) => {
                      console.log("User leveled up to:", lvl, name);
                    }}
                    lang={lang}
                  />
                )}

                {/* ROUTE: QUIZ STATS (/quiz-stats) */}
                {activeTab === "quiz-stats" && (
                  <SidebarPages
                    activeTab={activeTab}
                    books={books}
                    bookmarks={bookmarks}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    onToggleBookmark={handleToggleBookmark}
                    lang={lang}
                    currentUser={currentUser}
                    navigateTo={navigateTo}
                  />
                )}

                {/* ROUTE: DYNAMIC COMING SOON OR CUSTOM SIDEBAR PAGES */}
                {!RECOGNIZED_TABS.includes(activeTab) && (
                  <SidebarPages
                    activeTab={activeTab}
                    books={books}
                    bookmarks={bookmarks}
                    onSelectBook={(id) => navigateTo("catalog", id)}
                    onToggleBookmark={handleToggleBookmark}
                    lang={lang}
                    currentUser={currentUser}
                    navigateTo={navigateTo}
                  />
                )}
              </>
            )}

          </div>

          {/* Footer */}
          <Footer lang={lang} onLanguageChange={handleLanguageChange} onSelectTab={(t) => navigateTo(t)} />
        </div>

      </div>

      {/* Login Required Gate Modal */}
      <LoginRequiredModal
        isOpen={showLoginRequiredModal}
        onClose={() => setShowLoginRequiredModal(false)}
        onLogin={() => {
          setShowLoginRequiredModal(false);
          setAuthInitialMode("login");
          navigateTo("login");
        }}
        onRegister={() => {
          setShowLoginRequiredModal(false);
          setAuthInitialMode("register");
          navigateTo("login");
        }}
        onGoogleLogin={handleGoogleLogin}
        onGuestLogin={() => {
          setShowLoginRequiredModal(false);
          handleGuestLogin(false);
          if (selectedQuizId) {
            setQuizPlaying(true);
          }
        }}
        type={loginModalType}
        lang={lang}
      />

      {/* Floating Scroll To Top Button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-40 p-3 rounded-full bg-[#5C121E] text-[#D4AF37] shadow-2xl hover:bg-[#3B0B12] hover:scale-110 active:scale-95 transition-all border border-[#D4AF37]/50 flex items-center justify-center cursor-pointer group"
          title={lang === "ta" ? "மேலே செல்க" : "Scroll to top"}
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}

    </div>
  );
}
