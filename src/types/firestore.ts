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
