import { auth } from "../config/firebase";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void };
  }
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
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
  if (!user) throw new Error("புத்தகத்தை வாங்க உள்நுழையவும்.");
  const idToken = await user.getIdToken();
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const result = await response.json() as { error?: string };
  if (!response.ok) throw new Error(result.error || "Payment request failed.");
  return result;
}

export async function purchaseBook(bookId: string, bookName: string) {
  await loadRazorpay();
  const order = await authenticatedPost("/api/payments/create-order", { bookId }) as {
    alreadyPurchased?: boolean;
    keyId?: string;
    orderId?: string;
    amount?: number;
    currency?: string;
  };
  if (order.alreadyPurchased) return true;
  if (!order.keyId || !order.orderId || !order.amount || !order.currency) {
    throw new Error("Invalid payment order.");
  }

  return new Promise<boolean>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Kaviyam Reading",
      description: bookName,
      order_id: order.orderId,
      handler: async (response: Record<string, string>) => {
        try {
          await authenticatedPost("/api/payments/verify", response);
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
      theme: { color: "#5C121E" },
    });
    checkout.open();
  });
}
