export interface UserProfile {
  username: string;
  bio: string;
  profilePhoto: string;
  phoneNumber?: string;
  dob?: string;
  gender?: string;
  privacy: {
    publicBookshelf: boolean;
    showActivity: boolean;
  };
}

export interface User {
  id: string;
  uid?: string;
  name?: string;
  email: string;
  username: string;
  avatarUrl?: string;
  phone?: string;
  dob?: string;
  gender?: string;
  isVerified: boolean;
  role?: string;
  photoFileName?: string;
  bio?: string;
  updatedAt?: string;
  profile?: UserProfile;
  totalXP?: number;
  totalXp?: number;
  levelUpAlert?: {
    level: number;
    levelNameTa: string;
    xp: number;
  };
  security?: {
    is2FAEnabled: boolean;
    isBlocked: boolean;
    loginAttempts: number;
    lockedUntil?: string;
  };
  createdAt: string;
}

export interface Chapter {
  id?: string;
  number?: number;
  chapterNumber?: number;
  title?: string;
  chapterTitle?: string;
  content: string;
}

export interface Review {
  id: string;
  userId: string;
  username: string;
  userPhoto: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Book {
  id: string;
  title: string;
  tamilTitle?: string;
  englishTitle?: string;
  author: string;
  description: string;
  coverUrl: string;
  coverImage?: string;
  genre: string;
  category?: string;
  categoryLabelTa?: string;
  categoryIds?: string[];
  tags?: string[];
  language?: string;
  chapters: Chapter[];
  rating: number;
  ratingCount: number;
  reviews: Review[];
  isCustomAI?: boolean;
  pdfUrl?: string;
  fileSize?: string;
  monthYear?: string;
  publicationInfo?: string;
  publicationYear?: string;
  pageCount?: number;
  publisher?: string;
  highlights?: string[];
  isPdf?: boolean;
  hasVerifiedPdf?: boolean;
  editionStatus?: "verified_local_pdf" | "verified_storage_pdf" | "pdf_pending" | "text_sample_only";
  editionNote?: string;
  issueNumber?: string;
  tableOfContents?: any[];
  price?: number | string;
  numericPrice?: number;
  currency?: string;
  isbn?: string;
  downloadUrl?: string;
  storagePath?: string;
  pdfStoragePath?: string;
  allowDownload?: boolean;
  allowReadOnline?: boolean;
  isPaid?: boolean;
  isFree?: boolean;
  bookType?: "free" | "premium";
  isPublished?: boolean;
  featured?: boolean;
  popularity?: number;
  licenseType?: "public_domain" | "cc" | "original" | "licensed" | "verify_required";
  licenseInformation?: string;
  licenseUrl?: string;
  sourceName?: string;
  sourceUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  publishedAt?: unknown;
}

export interface PurchaseRecord {
  id: string;
  userId: string;
  bookId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  orderId?: string;
  paymentId?: string;
  amount: number;
  currency: string;
  paymentStatus: "verified" | "pending" | "failed" | "refunded" | string;
  status: "active" | "revoked" | string;
  purchasedAt?: unknown;
  verifiedAt?: unknown;
}

export interface ReadingHistoryRecord {
  id?: string;
  userId: string;
  bookId: string;
  lastPage: number;
  currentPage: number;
  totalPages?: number;
  progress?: number;
  progressPercent?: number;
  updatedAt?: unknown;
  lastReadAt: unknown;
}

export interface BookmarkRecord {
  id?: string;
  userId: string;
  bookId: string;
  createdAt: unknown;
}

export interface SecurityLog {
  id: string;
  action: string;
  timestamp: string;
  device: string;
  ip: string;
  status: "Success" | "Failed" | "Blocked";
}

export interface SimulatedEmail {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  sentAt: string;
  category: "auth" | "security" | "newsletter" | "announcement";
  read: boolean;
}

export interface ProjectLink {
  id: string;
  title: string;
  titleTa?: string;
  url: string;
  category: string;
  description?: string;
  descriptionTa?: string;
  tags?: string[];
  addedBy?: string;
  createdAt?: string;
  uploadedAt?: string;
  isSystem?: boolean;
  isVerified?: boolean;
}

export interface TemplateItem {
  id: string;
  title?: string;
  name?: string;
  nameTa?: string;
  titleTa?: string;
  category: string;
  previewUrl?: string;
  previewImage?: string;
  description: string;
  descriptionTa?: string;
  themeClass?: string;
  bgColor?: string;
  accentColor?: string;
  isPopular?: boolean;
  likes?: number;
}

export interface WallpaperItem {
  id: string;
  title: string;
  titleTa?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  category: string;
  resolution?: string;
  downloads: number;
}

export interface AppNotification {
  id: string;
  title: string;
  titleTa?: string;
  message: string;
  messageTa?: string;
  timestamp?: string;
  time?: string;
  read: boolean;
  category?: string;
  type?: "info" | "warning" | "success";
}

// Quiz System Interfaces
export interface QuizQuestion {
  questionId: string;
  quizId: string;
  question: string;
  questionTa?: string;
  questionEn?: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionsTa?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionsEn?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: "A" | "B" | "C" | "D";
  explanation: string;
  explanationTa?: string;
  explanationEn?: string;
  difficulty: "Easy" | "Medium" | "Hard";
  category: string;
  categoryEn?: string;
  marks: number;
}

export interface QuizSet {
  quizId?: string;
  id?: string;
  title: string;
  titleTa?: string;
  titleEn?: string;
  description: string;
  descriptionTa?: string;
  descriptionEn?: string;
  category: string;
  categoryTa?: string;
  categoryEn?: string;
  difficulty: "Easy" | "Medium" | "Hard" | string;
  totalQuestions: number;
  marksPerQuestion: number;
  totalMarks: number;
  timeLimit?: number; // in seconds (e.g. 600)
  timeLimitMinutes?: number;
  isPublished?: boolean;
  associatedBookId?: string;
  questions: QuizQuestion[] | any[];
}

export type Quiz = QuizSet;

export interface QuizAttempt {
  attemptId: string;
  id?: string;
  quizId: string;
  quizTitle: string;
  title?: string;
  userId: string;
  username: string;
  answers: Record<string, "A" | "B" | "C" | "D">;
  score: number;
  totalScore?: number;
  totalMarks?: number;
  percentage: number;
  correctAnswers: number;
  wrongAnswers: number;
  unansweredQuestions: number;
  unansweredCount?: number;
  timeUsed: number;
  timeTakenSeconds?: number;
  startedAt: string;
  completedAt: string;
  status: "Completed" | "Failed" | "In-Progress" | "completed" | "timed_out" | "abandoned" | string;
}

export interface QuizUserStats {
  quizzesTaken: number;
  questionsAnswered: number;
  correctAnswers: number;
  wrongAnswers: number;
  averageScore: number;
  highestScore: number;
  completionRate: number;
  quizStreak: number;
  totalXp: number;
}

export interface QuizAchievement {
  id: string;
  title: string;
  titleTa?: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
}
