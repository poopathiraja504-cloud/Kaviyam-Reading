import { auth } from "../config/firebase";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void };
  }
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Razorpay Checkout could not be loaded.")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
    document.head.appendChild(script);
  });
}

async function authenticatedPost(path: string, body: object) {
  const user = auth.currentUser;
  if (!user) throw new Error("புத்தகத்தை வாங்க தயவுசெய்து கணக்கில் உள்நுழையவும் (Please sign in to buy this book).");
  const idToken = await user.getIdToken();
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
  let result: { error?: string } = {};
  try {
    result = (await response.json()) as { error?: string };
  } catch {
    throw new Error("Payment server returned an unexpected response.");
  }
  if (!response.ok) throw new Error(result.error || "Payment request failed.");
  return result;
}

/**
 * Initiates a secure server-authoritative Razorpay purchase flow:
 * 1. Creates Razorpay order on Netlify Function (validating price strictly on server).
 * 2. Opens Razorpay Checkout.
 * 3. Sends signature + payment/order IDs to server for HMAC + Razorpay API verification.
 * 4. Returns `true` ONLY after server-side verification succeeds.
 */
export async function purchaseBook(bookId: string, bookName: string): Promise<boolean> {
  if (!auth.currentUser) {
    throw new Error("புத்தகத்தை வாங்க தயவுசெய்து கணக்கில் உள்நுழையவும் (Please sign in to purchase).");
  }

  await loadRazorpay();
  const order = (await authenticatedPost("/api/payments/create-order", { bookId })) as {
    alreadyPurchased?: boolean;
    keyId?: string;
    orderId?: string;
    amount?: number;
    currency?: string;
    bookName?: string;
  };

  if (order.alreadyPurchased) return true;
  if (!order.keyId || !order.orderId || !order.amount || !order.currency) {
    throw new Error("Invalid payment order received from server.");
  }

  if (!window.Razorpay) {
    throw new Error("Razorpay Checkout SDK is unavailable.");
  }

  return new Promise<boolean>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Tamil Digital World · Kaviyam",
      description: order.bookName || bookName,
      order_id: order.orderId,
      prefill: {
        email: auth.currentUser?.email || undefined,
        name: auth.currentUser?.displayName || undefined,
      },
      handler: async (response: Record<string, string>) => {
        try {
          const verified = (await authenticatedPost("/api/payments/verify", response)) as {
            success?: boolean;
            unlocked?: boolean;
          };
          if (!verified.success || !verified.unlocked) {
            throw new Error("Server payment verification did not confirm access.");
          }
          resolve(true);
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error("Payment cancelled. You can retry anytime.")),
      },
      payment: {
        failed: (response: Record<string, unknown>) => {
          const reason = (response.error as { description?: string } | undefined)?.description;
          reject(new Error(reason || "Payment failed. Please retry."));
        },
      },
      theme: { color: "#6366f1" },
    });
    checkout.open();
  });
}
