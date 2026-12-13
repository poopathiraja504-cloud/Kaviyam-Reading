import { deleteObject, ref, uploadBytesResumable } from "firebase/storage";
import { storage } from "../config/firebase";

const MAX_BOOK_BYTES = 100 * 1024 * 1024;
const MAX_COVER_BYTES = 5 * 1024 * 1024;

function uploadFile(path: string, file: File, onProgress?: (progress: number) => void) {
  const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
  return new Promise<string>((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => onProgress?.(snapshot.bytesTransferred / snapshot.totalBytes),
      reject,
      () => resolve(path),
    );
  });
}

export async function uploadBookFile(bookId: string, file: File, onProgress?: (progress: number) => void) {
  if (file.type !== "application/pdf" && file.type !== "application/epub+zip") {
    throw new Error("PDF அல்லது EPUB கோப்பை மட்டும் தேர்ந்தெடுக்கவும்.");
  }
  if (file.size > MAX_BOOK_BYTES) throw new Error("கோப்பு 100 MBக்கு மேல் இருக்கக்கூடாது.");
  const extension = file.type === "application/pdf" ? "pdf" : "epub";
  return uploadFile(`books/${bookId}/document.${extension}`, file, onProgress);
}

export async function uploadCover(bookId: string, file: File, onProgress?: (progress: number) => void) {
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensionByType[file.type];
  if (!extension) throw new Error("JPEG, PNG அல்லது WebP அட்டையை மட்டும் தேர்ந்தெடுக்கவும்.");
  if (file.size > MAX_COVER_BYTES) throw new Error("அட்டை கோப்பு 5 MBக்கு மேல் இருக்கக்கூடாது.");
  return uploadFile(`covers/${bookId}/cover.${extension}`, file, onProgress);
}

export async function uploadNewsThumbnail(newsId: string, file: File, onProgress?: (progress: number) => void) {
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensionByType[file.type];
  if (!extension) throw new Error("JPEG, PNG அல்லது WebP படத்தை மட்டும் தேர்ந்தெடுக்கவும்.");
  if (file.size > MAX_COVER_BYTES) throw new Error("சிறுபடம் 5 MBக்கு மேல் இருக்கக்கூடாது.");
  return uploadFile(`news/${newsId}/thumbnail.${extension}`, file, onProgress);
}

export async function deleteManagedBookFile(path: string) {
  const [collectionName, bookId, fileName] = path.split("/");
  if (!["books", "covers"].includes(collectionName) || !bookId || !fileName || path.includes("..")) {
    throw new Error("The selected file is outside the managed book storage paths.");
  }
  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "storage/object-not-found") return;
    throw error;
  }
}
