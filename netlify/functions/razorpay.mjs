import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { createHmac, timingSafeEqual } from "node:crypto";

const ALLOWED_PRICES = new Set([10, 20, 30, 50]);

function getAdminServices() {
  const serviceAccountText = Netlify.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!serviceAccountText) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");

  const app = getApps()[0] || initializeApp({
    credential: cert(JSON.parse(serviceAccountText)),
  });
  return { auth: getAuth(app), db: getFirestore(app) };
}

function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay credentials are not configured.");
  return { keyId, keySecret };
}

async function authenticatedUser(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw Object.assign(new Error("Authentication required."), { status: 401 });
  const { auth } = getAdminServices();
  return auth.verifyIdToken(token);
}

async function parseJson(request) {
  try {
    return await request.json();
  } catch {
    throw Object.assign(new Error("Invalid request."), { status: 400 });
  }
}

function json(body, status = 200) {
  return Response.json(body, { status });
}

async function createOrder(request, user, db) {
  const payload = await parseJson(request);
  const bookId = typeof payload.bookId === "string" ? payload.bookId.trim() : "";
  if (!bookId || bookId.length > 128) {
    throw Object.assign(new Error("A valid book ID is required."), { status: 400 });
  }

  const bookRef = db.collection("books").doc(bookId);
  const book = await bookRef.get();
  if (!book.exists) throw Object.assign(new Error("Book not found."), { status: 404 });

  const data = book.data();
  if (data.published !== true || data.isPaid !== true || !ALLOWED_PRICES.has(data.price)) {
    throw Object.assign(new Error("This book is not available for purchase."), { status: 400 });
  }

  const existingPurchase = await db.collection("purchases").doc(`${user.uid}_${bookId}`).get();
  if (existingPurchase.exists && existingPurchase.data()?.status === "active") {
    return json({ success: true, alreadyPurchased: true });
  }

  const { keyId, keySecret } = getRazorpayCredentials();
  const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: data.price * 100,
      currency: "INR",
      receipt: `kaviyam_${user.uid.slice(0, 12)}_${bookId.slice(0, 16)}`,
      notes: { userId: user.uid, bookId },
    }),
  });

  if (!orderResponse.ok) {
    console.error("Razorpay order creation failed:", await orderResponse.text());
    throw Object.assign(new Error("Payment order could not be created."), { status: 502 });
  }

  const order = await orderResponse.json();
  await db.collection("payments").doc(order.id).set({
    userId: user.uid,
    bookId,
    amount: data.price,
    currency: "INR",
    razorpayOrderId: order.id,
    razorpayPaymentId: null,
    status: "created",
    timestamp: FieldValue.serverTimestamp(),
  });

  return json({
    success: true,
    keyId,
    orderId: order.id,
    amount: data.price * 100,
    currency: "INR",
    bookName: data.titleTamil || data.titleEnglish || bookId,
  });
}

async function verifyPayment(request, user, db) {
  const payload = await parseJson(request);
  const orderId = typeof payload.razorpay_order_id === "string" ? payload.razorpay_order_id.trim() : "";
  const paymentId = typeof payload.razorpay_payment_id === "string" ? payload.razorpay_payment_id.trim() : "";
  const signature = typeof payload.razorpay_signature === "string" ? payload.razorpay_signature.trim() : "";
  if (!orderId || !paymentId || !signature) {
    throw Object.assign(new Error("Incomplete payment verification data."), { status: 400 });
  }

  const paymentRef = db.collection("payments").doc(orderId);
  const payment = await paymentRef.get();
  if (!payment.exists) throw Object.assign(new Error("Payment record not found."), { status: 404 });
  const paymentData = payment.data();
  if (paymentData.userId !== user.uid || paymentData.status === "failed") {
    throw Object.assign(new Error("Payment does not belong to this account."), { status: 403 });
  }

  const { keySecret } = getRazorpayCredentials();
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest();
  const received = Buffer.from(signature, "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    await paymentRef.update({ status: "failed", razorpayPaymentId: paymentId, timestamp: FieldValue.serverTimestamp() });
    throw Object.assign(new Error("Payment verification failed."), { status: 400 });
  }

  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(paymentRef);
    if (current.data()?.status === "paid") return;
    transaction.update(paymentRef, {
      razorpayPaymentId: paymentId,
      status: "paid",
      timestamp: FieldValue.serverTimestamp(),
    });
    transaction.set(db.collection("purchases").doc(`${user.uid}_${paymentData.bookId}`), {
      userId: user.uid,
      bookId: paymentData.bookId,
      paymentId,
      orderId,
      amount: paymentData.amount,
      status: "active",
      purchasedAt: FieldValue.serverTimestamp(),
    });
  });

  return json({ success: true, unlocked: true });
}

export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const user = await authenticatedUser(request);
    const { db } = getAdminServices();
    const url = new URL(request.url);
    if (url.pathname.endsWith("/create-order")) return createOrder(request, user, db);
    if (url.pathname.endsWith("/verify")) return verifyPayment(request, user, db);
    return json({ error: "Endpoint not found." }, 404);
  } catch (error) {
    console.error("Razorpay request failed:", error);
    return json({ error: error instanceof Error ? error.message : "Payment request failed." }, error?.status || 500);
  }
};
