import { collection, getDocs, limit, query, where, type DocumentData } from "firebase/firestore";
import { db } from "../firebase";

export type TamilVideoType = {
  id: string;
  title: string;
  description: string;
  youtubeVideoId: string;
  youtubeUrl: string;
  thumbnailUrl: string;
  category: string;
  subCategory?: string;
  channelName: string;
  published: boolean;
  featured?: boolean;
  createdAt?: unknown;
  createdBy?: string;
};

export function extractYouTubeVideoId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.hostname === "youtu.be") {
      return url.pathname.split("/").filter(Boolean)[0] || null;
    }
    if (url.hostname.endsWith("youtube.com")) {
      if (url.pathname === "/watch") return url.searchParams.get("v");
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts") return parts[1] || null;
    }
  } catch {
    if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;
  }

  return null;
}

export function toTamilVideo(id: string, data: DocumentData): TamilVideoType {
  const youtubeUrl = typeof data.youtubeUrl === "string" ? data.youtubeUrl : "";
  return {
    id,
    title: typeof data.title === "string" ? data.title : "Tamil video",
    description: typeof data.description === "string" ? data.description : "",
    youtubeVideoId: typeof data.youtubeVideoId === "string" ? data.youtubeVideoId : extractYouTubeVideoId(youtubeUrl) || "",
    youtubeUrl,
    thumbnailUrl: typeof data.thumbnailUrl === "string" ? data.thumbnailUrl : "",
    category: typeof data.category === "string" ? data.category : "Tamil Videos",
    subCategory: typeof data.subCategory === "string" ? data.subCategory : "",
    channelName: typeof data.channelName === "string" ? data.channelName : "YouTube",
    published: data.published !== false,
    featured: data.featured === true,
    createdAt: data.createdAt,
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
  };
}

export async function getPublishedTamilVideos(collectionName: "tamil_videos" | "tamil_shorts", maxResults = 60) {
  const videosQuery = query(
    collection(db, collectionName),
    where("published", "==", true),
    limit(maxResults)
  );
  const snapshot = await getDocs(videosQuery);
  const videos = snapshot.docs.map((videoDoc) => toTamilVideo(videoDoc.id, videoDoc.data()));
  return videos.sort((left, right) => {
    const leftTime = left.createdAt && typeof left.createdAt === "object" && "toMillis" in left.createdAt
      ? (left.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    const rightTime = right.createdAt && typeof right.createdAt === "object" && "toMillis" in right.createdAt
      ? (right.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    return rightTime - leftTime;
  });
}
