import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const MIN_PRICE_INR = 1;
const MAX_PRICE_INR = 100000;
const ALLOWED_CURRENCIES = new Set(["INR"]);

function getEnv(name) {
  const netlifyEnv = globalThis.Netlify?.env;
  if (netlifyEnv && typeof netlifyEnv.get === "function") {
    const value = netlifyEnv.get(name);
    if (value) return value;
  }
  return process.env[name] || "";
}

function getAdminServices() {
  const serviceAccountText = getEnv("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!serviceAccountText) {
    throw Object.assign(new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured."), { status: 503 });
  }

  const app =
    getApps()[0] ||
    initializeApp({
      credential: cert(JSON.parse(serviceAccountText)),
    });
  return { auth: getAuth(app), db: getFirestore(app) };
}

function getRazorpayCredentials() {
  const keyId = getEnv("RAZORPAY_KEY_ID");
  const keySecret = getEnv("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) {
    throw Object.assign(
      new Error("Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured."),
      { status: 503 }
    );
  }
  return { keyId, keySecret };
}

function getWebhookSecret() {
  const secret = getEnv("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) {
    throw Object.assign(
      new Error("RAZORPAY_WEBHOOK_SECRET is not configured."),
      { status: 503 }
    );
  }
  return secret;
}

export function verifyHmacSignature(payload, receivedHexSignature, secret) {
  if (!payload || !receivedHexSignature || !secret) return false;
  if (typeof receivedHexSignature !== "string" || !/^[0-9a-fA-F]+$/.test(receivedHexSignature)) {
    return false;
  }
  const expected = createHmac("sha256", secret).update(payload).digest();
  const received = Buffer.from(receivedHexSignature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function isBookPurchasable(data) {
  if (!data || typeof data !== "object") return false;
  const published = data.isPublished === true || data.published === true;
  const isPaid =
    data.isPaid === true ||
    data.isFree === false ||
    data.bookType === "premium";
  const price = Number(data.price);
  const currency = String(data.currency || "INR").toUpperCase();
  return (
    published &&
    isPaid &&
    Number.isFinite(price) &&
    price >= MIN_PRICE_INR &&
    price <= MAX_PRICE_INR &&
    ALLOWED_CURRENCIES.has(currency)
  );
}

export function getExpectedAmountPaise(price) {
  return Math.round(Number(price) * 100);
}

function buildReceipt(userId, bookId) {
  const hash = createHash("sha256")
    .update(`${userId}_${bookId}_${Date.now()}`)
    .digest("hex")
    .slice(0, 8);
  return `kvy_${userId.slice(0, 10)}_${bookId.slice(0, 12)}_${hash}`.slice(0, 40);
}

async function authenticatedUser(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw Object.assign(new Error("Authentication required."), { status: 401 });
  const { auth } = getAdminServices();
  return auth.verifyIdToken(token, true);
}

async function parseJson(request) {
  try {
    return await request.json();
  } catch {
    throw Object.assign(new Error("Invalid JSON request body."), { status: 400 });
  }
}

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function fetchRazorpayPayment(paymentId, keyId, keySecret) {
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: { Authorization: authHeader },
  });
  if (!response.ok) {
    console.error("Razorpay payment fetch failed:", response.status, await response.text());
    throw Object.assign(new Error("Unable to confirm payment status with Razorpay."), { status: 502 });
  }
  return response.json();
}

async function grantPurchaseTransaction({
  db,
  orderId,
  paymentId,
  userId,
  bookId,
  amount,
  amountPaise,
  currency,
  remoteStatus,
  source,
  eventId,
}) {
  const paymentRef = db.collection("payments").doc(orderId);
  const lockRef = db.collection("razorpayPaymentLocks").doc(paymentId);
  const purchaseRef = db.collection("purchases").doc(`${userId}_${bookId}`);
  const webhookRef = eventId ? db.collection("webhookEvents").doc(eventId) : null;

  return db.runTransaction(async (transaction) => {
    if (webhookRef) {
      const existingEvent = await transaction.get(webhookRef);
      if (existingEvent.exists) {
        return { duplicateEvent: true, alreadyVerified: true };
      }
    }

    const currentPayment = await transaction.get(paymentRef);
    if (!currentPayment.exists) {
      throw Object.assign(new Error("Payment order record not found."), { status: 404 });
    }
    const paymentData = currentPayment.data();

    if (paymentData.status === "paid" && paymentData.razorpayPaymentId === paymentId) {
      if (webhookRef) {
        transaction.set(webhookRef, {
          eventId,
          orderId,
          paymentId,
          outcome: "already_verified",
          processedAt: FieldValue.serverTimestamp(),
        });
      }
      return { alreadyVerified: true };
    }

    if (paymentData.status === "paid" && paymentData.razorpayPaymentId && paymentData.razorpayPaymentId !== paymentId) {
      throw Object.assign(new Error("Order has already been settled with another payment."), { status: 409 });
    }

    const existingLock = await transaction.get(lockRef);
    if (existingLock.exists && existingLock.data()?.orderId !== orderId) {
      throw Object.assign(new Error("This payment ID has already been applied to another order."), { status: 409 });
    }

    const now = FieldValue.serverTimestamp();

    transaction.update(paymentRef, {
      razorpayPaymentId: paymentId,
      status: "paid",
      paymentStatus: "verified",
      razorpayStatus: remoteStatus || "captured",
      verificationSource: source,
      verifiedAt: now,
      timestamp: now,
    });

    transaction.set(lockRef, {
      paymentId,
      orderId,
      userId,
      bookId,
      amount,
      amountPaise,
      currency,
      lockedAt: now,
    });

    // Preserve legacy fields (paymentId, orderId, status, purchasedAt) AND canonical requested fields
    transaction.set(
      purchaseRef,
      {
        userId,
        bookId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        orderId,
        paymentId,
        amount,
        currency,
        paymentStatus: "verified",
        status: "active",
        verifiedAt: now,
        purchasedAt: now,
      },
      { merge: true }
    );

    if (webhookRef) {
      transaction.set(webhookRef, {
        eventId,
        orderId,
        paymentId,
        outcome: "verified",
        processedAt: now,
      });
    }

    return { alreadyVerified: false };
  });
}

async function createOrder(request, user, db) {
  const payload = await parseJson(request);
  const bookId = typeof payload.bookId === "string" ? payload.bookId.trim() : "";
  if (!bookId || bookId.length > 128 || bookId.includes("/")) {
    throw Object.assign(new Error("A valid book ID is required."), { status: 400 });
  }

  const book = await db.collection("books").doc(bookId).get();
  if (!book.exists) throw Object.assign(new Error("Book not found."), { status: 404 });

  const data = book.data();
  if (!isBookPurchasable(data)) {
    throw Object.assign(
      new Error("This book is not currently authorized or configured for paid purchase."),
      { status: 400 }
    );
  }

  const existingPurchase = await db.collection("purchases").doc(`${user.uid}_${bookId}`).get();
  if (
    existingPurchase.exists &&
    (existingPurchase.data()?.status === "active" ||
      existingPurchase.data()?.paymentStatus === "verified")
  ) {
    return json({ success: true, alreadyPurchased: true });
  }

  // Never trust client-supplied prices; always read authoritative price from Firestore
  const price = Number(data.price);
  const currency = String(data.currency || "INR").toUpperCase();
  const amountPaise = getExpectedAmountPaise(price);
  const receipt = buildReceipt(user.uid, bookId);

  const { keyId, keySecret } = getRazorpayCredentials();
  const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency,
      receipt,
      notes: { userId: user.uid, bookId },
    }),
  });

  if (!orderResponse.ok) {
    console.error("Razorpay order creation failed:", orderResponse.status, await orderResponse.text());
    throw Object.assign(new Error("Payment order could not be created."), { status: 502 });
  }

  const order = await orderResponse.json();
  const now = FieldValue.serverTimestamp();
  await db.collection("payments").doc(order.id).set({
    userId: user.uid,
    bookId,
    amount: price,
    amountPaise,
    currency,
    receipt,
    razorpayOrderId: order.id,
    razorpayPaymentId: null,
    status: "created",
    paymentStatus: "pending",
    createdAt: now,
    timestamp: now,
  });

  return json({
    success: true,
    keyId,
    orderId: order.id,
    amount: amountPaise,
    currency,
    bookName: data.title || data.titleTamil || data.titleEnglish || bookId,
  });
}

async function verifyPayment(request, user, db) {
  const payload = await parseJson(request);
  const orderId = typeof payload.razorpay_order_id === "string" ? payload.razorpay_order_id.trim() : "";
  const paymentId = typeof payload.razorpay_payment_id === "string" ? payload.razorpay_payment_id.trim() : "";
  const signature = typeof payload.razorpay_signature === "string" ? payload.razorpay_signature.trim() : "";

  if (!orderId || !paymentId || !signature || orderId.includes("/") || paymentId.includes("/")) {
    throw Object.assign(new Error("Incomplete payment verification data."), { status: 400 });
  }

  const paymentRef = db.collection("payments").doc(orderId);
  const paymentSnap = await paymentRef.get();
  if (!paymentSnap.exists) {
    throw Object.assign(new Error("Payment order record not found."), { status: 404 });
  }

  const paymentData = paymentSnap.data();
  if (paymentData.userId !== user.uid) {
    throw Object.assign(new Error("Payment does not belong to this account."), { status: 403 });
  }

  const { keyId, keySecret } = getRazorpayCredentials();
  const signatureValid = verifyHmacSignature(`${orderId}|${paymentId}`, signature, keySecret);
  if (!signatureValid) {
    if (paymentData.status !== "paid") {
      await paymentRef.update({
        status: "failed",
        paymentStatus: "failed",
        failureReason: "invalid_signature",
        razorpayPaymentId: paymentId,
        timestamp: FieldValue.serverTimestamp(),
      });
    }
    throw Object.assign(new Error("Payment signature verification failed."), { status: 400 });
  }

  // Confirm authoritative payment amount, order ID, currency, and status directly with Razorpay
  const expectedAmountPaise =
    typeof paymentData.amountPaise === "number"
      ? paymentData.amountPaise
      : getExpectedAmountPaise(paymentData.amount);
  const expectedCurrency = String(paymentData.currency || "INR").toUpperCase();

  const remotePayment = await fetchRazorpayPayment(paymentId, keyId, keySecret);
  if (remotePayment.order_id !== orderId) {
    throw Object.assign(new Error("Payment order ID mismatch."), { status: 400 });
  }
  if (Number(remotePayment.amount) !== expectedAmountPaise) {
    throw Object.assign(new Error("Payment amount mismatch."), { status: 400 });
  }
  if (String(remotePayment.currency || "").toUpperCase() !== expectedCurrency) {
    throw Object.assign(new Error("Payment currency mismatch."), { status: 400 });
  }
  if (!["captured", "authorized"].includes(remotePayment.status)) {
    throw Object.assign(
      new Error(`Payment is not completed (status: ${remotePayment.status || "unknown"}).`),
      { status: 400 }
    );
  }

  const result = await grantPurchaseTransaction({
    db,
    orderId,
    paymentId,
    userId: paymentData.userId,
    bookId: paymentData.bookId,
    amount: Number(paymentData.amount),
    amountPaise: expectedAmountPaise,
    currency: expectedCurrency,
    remoteStatus: remotePayment.status,
    source: "client_verify",
  });

  return json({
    success: true,
    unlocked: true,
    alreadyVerified: Boolean(result.alreadyVerified),
  });
}

async function handleWebhook(request, db) {
  const webhookSecret = getWebhookSecret();
  const signature = request.headers.get("x-razorpay-signature") || "";
  // Always read the RAW body bytes/text before JSON parsing for signature verification
  const rawBody = await request.text();

  if (!verifyHmacSignature(rawBody, signature, webhookSecret)) {
    throw Object.assign(new Error("Invalid webhook signature."), { status: 400 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw Object.assign(new Error("Invalid webhook JSON payload."), { status: 400 });
  }

  const eventType = String(event?.event || "");
  const headerEventId = request.headers.get("x-razorpay-event-id") || "";
  const eventId =
    headerEventId.trim() ||
    `wh_${createHash("sha256").update(rawBody).digest("hex").slice(0, 32)}`;

  const paymentEntity = event?.payload?.payment?.entity;
  const orderEntity = event?.payload?.order?.entity;
  const orderId = String(paymentEntity?.order_id || orderEntity?.id || "").trim();
  const paymentId = String(paymentEntity?.id || "").trim();

  if (!orderId) {
    return json({ received: true, ignored: "no_order_id" });
  }

  if (eventType === "payment.captured" || eventType === "order.paid") {
    if (!paymentId) return json({ received: true, ignored: "no_payment_id" });

    const paymentSnap = await db.collection("payments").doc(orderId).get();
    if (!paymentSnap.exists) {
      return json({ received: true, ignored: "unknown_order" });
    }
    const paymentData = paymentSnap.data();
    const expectedAmountPaise =
      typeof paymentData.amountPaise === "number"
        ? paymentData.amountPaise
        : getExpectedAmountPaise(paymentData.amount);
    const expectedCurrency = String(paymentData.currency || "INR").toUpperCase();

    if (
      paymentEntity &&
      (Number(paymentEntity.amount) !== expectedAmountPaise ||
        String(paymentEntity.currency || "").toUpperCase() !== expectedCurrency)
    ) {
      console.error("Webhook payment amount/currency mismatch for order:", orderId);
      throw Object.assign(new Error("Webhook payment amount or currency mismatch."), { status: 400 });
    }

    const result = await grantPurchaseTransaction({
      db,
      orderId,
      paymentId,
      userId: paymentData.userId,
      bookId: paymentData.bookId,
      amount: Number(paymentData.amount),
      amountPaise: expectedAmountPaise,
      currency: expectedCurrency,
      remoteStatus: paymentEntity?.status || "captured",
      source: `webhook:${eventType}`,
      eventId,
    });

    return json({ received: true, processed: !result.duplicateEvent });
  }

  if (eventType === "payment.failed") {
    const paymentRef = db.collection("payments").doc(orderId);
    const webhookRef = db.collection("webhookEvents").doc(eventId);
    await db.runTransaction(async (transaction) => {
      const seen = await transaction.get(webhookRef);
      if (seen.exists) return;
      const snap = await transaction.get(paymentRef);
      if (snap.exists && snap.data()?.status !== "paid") {
        transaction.update(paymentRef, {
          status: "failed",
          paymentStatus: "failed",
          razorpayPaymentId: paymentId || null,
          failureReason: String(paymentEntity?.error_code || "payment_failed"),
          timestamp: FieldValue.serverTimestamp(),
        });
      }
      transaction.set(webhookRef, {
        eventId,
        orderId,
        paymentId: paymentId || null,
        outcome: "failed",
        processedAt: FieldValue.serverTimestamp(),
      });
    });
    return json({ received: true, status: "failed_recorded" });
  }

  return json({ received: true, ignored: eventType });
}

export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const url = new URL(request.url);
    const { db } = getAdminServices();

    // Webhook endpoint uses X-Razorpay-Signature over raw body (not Firebase Bearer token)
    if (url.pathname.endsWith("/webhook")) {
      return await handleWebhook(request, db);
    }

    const user = await authenticatedUser(request);
    if (url.pathname.endsWith("/create-order")) {
      return await createOrder(request, user, db);
    }
    if (url.pathname.endsWith("/verify")) {
      return await verifyPayment(request, user, db);
    }
    return json({ error: "Endpoint not found." }, 404);
  } catch (error) {
    console.error("Razorpay request failed:", error);
    return json(
      { error: error instanceof Error ? error.message : "Payment request failed." },
      error?.status || 500
    );
  }
};
