export type UserRole = "user" | "editor" | "admin";
export type ThemePreference = "light" | "dark";
export type LanguagePreference = "ta" | "en";

export interface FirestoreUser {
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  preferredLanguage: LanguagePreference;
  preferredTheme: ThemePreference;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FirestoreBook {
  id: string;
  /** Standard schema fields */
  title?: string;
  author?: string;
  category?: string;
  description?: string;
  coverImage?: string;
  pdfUrl?: string;
  pdfStoragePath?: string;
  bookType?: "free" | "premium";
  currency?: string;
  isFree?: boolean;
  isPublished?: boolean;
  licenseInformation?: string;
  publicationInfo?: string;
  /** Legacy / existing Kaviyam fields preserved for backward compatibility */
  titleTamil: string;
  titleEnglish?: string;
  slug: string;
  authorId: string;
  authorName: string;
  descriptionTamil: string;
  descriptionEnglish?: string;
  contentTamil?: string;
  contentType: "book" | "novel" | "short_story" | "poetry" | "article" | "politics" | "history" | "children" | "current_affairs" | "news_link";
  categoryIds: string[];
  tags: string[];
  publisher?: string;
  publicationDate?: string;
  publicationYear?: number;
  language: "ta" | "en";
  pageCount?: number;
  coverPath?: string;
  coverUrl?: string;
  filePath?: string;
  fileType?: "pdf" | "epub";
  fileSize?: number;
  licenseType: "public_domain" | "cc" | "original" | "licensed";
  licenseUrl?: string;
  sourceName?: string;
  sourceUrl?: string;
  copyrightStatus: "cleared" | "public_domain" | "cc" | "licensed";
  allowOnlineReading: boolean;
  allowDownload: boolean;
  isPaid?: boolean;
  price?: number;
  accessLevel: "public" | "signed_in";
  featured: boolean;
  published: boolean;
  publishedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy: string;
}

export interface NewBookInput {
  title: string;
  author: string;
  category: string;
  description: string;
  coverUrl: string;
  pdfUrl: string;
  price: number;
  isFree: boolean;
  isPublished: boolean;
  currency?: string;
  language?: "ta" | "en";
  pdfStoragePath?: string;
  coverPath?: string;
  pageCount?: number;
  publisher?: string;
  publicationInfo?: string;
  licenseType?: "public_domain" | "cc" | "original" | "licensed";
  licenseInformation?: string;
  licenseUrl?: string;
  sourceName?: string;
  sourceUrl?: string;
  tags?: string[];
  featured?: boolean;
  allowOnlineReading?: boolean;
  allowDownload?: boolean;
  accessLevel?: "public" | "signed_in";
}
