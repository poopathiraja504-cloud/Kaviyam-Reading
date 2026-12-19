import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildFirestoreBookDocument } from "./add-book.mjs";
import {
  getExpectedAmountPaise,
  isBookPurchasable,
  verifyHmacSignature,
} from "../netlify/functions/razorpay.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

test("buildFirestoreBookDocument enforces exact Firestore types and automatic serverTimestamp()", () => {
  const sentinel = { __type: "SERVER_TIMESTAMP" };
  const doc = buildFirestoreBookDocument(
    {
      title: "திருக்குறள் - உரைப் பதிப்பு",
      author: "திருவள்ளுவர்",
      category: "tamil-literature",
      description: "Verified public domain edition metadata.",
      coverUrl: "/covers/thirukkural.svg",
      pdfUrl: "",
      price: 0,
      isFree: true,
      isPublished: true,
    },
    () => sentinel
  );

  assert.equal(typeof doc.title, "string");
  assert.equal(typeof doc.author, "string");
  assert.equal(typeof doc.category, "string");
  assert.equal(typeof doc.description, "string");
  assert.equal(typeof doc.coverUrl, "string");
  assert.equal(typeof doc.pdfUrl, "string");
  assert.equal(typeof doc.price, "number");
  assert.equal(doc.price, 0);
  assert.equal(typeof doc.isFree, "boolean");
  assert.equal(doc.isFree, true);
  assert.equal(typeof doc.isPublished, "boolean");
  assert.equal(doc.isPublished, true);
  assert.deepEqual(doc.createdAt, sentinel);
  assert.equal(doc.published, true);
  assert.equal(doc.isPaid, false);
  assert.equal(doc.bookType, "free");
});

test("buildFirestoreBookDocument rejects paid books with zero price or invalid types", () => {
  assert.throws(() =>
    buildFirestoreBookDocument({
      title: "Paid Book",
      author: "Author",
      category: "tamil-novels",
      description: "Desc",
      coverUrl: "/covers/ponniyin_selvan.svg",
      pdfUrl: "",
      price: 0,
      isFree: false,
      isPublished: true,
    })
  );

  assert.throws(() =>
    buildFirestoreBookDocument({
      title: "Bad Price",
      author: "Author",
      category: "tamil-novels",
      description: "Desc",
      coverUrl: "",
      pdfUrl: "",
      price: "199",
      isFree: false,
      isPublished: true,
    })
  );
});

test("buildFirestoreBookDocument accepts authorized paid books with positive numeric price", () => {
  const sentinel = { __type: "SERVER_TIMESTAMP" };
  const doc = buildFirestoreBookDocument(
    {
      title: "Authorized Edition",
      author: "Verified Author",
      category: "tamil-novels",
      description: "Authorized commercial release.",
      coverUrl: "/covers/ponniyin_selvan.svg",
      pdfUrl: "",
      pdfStoragePath: "books/auth-1/document.pdf",
      price: 149,
      isFree: false,
      isPublished: true,
      licenseType: "licensed",
    },
    () => sentinel
  );

  assert.equal(doc.price, 149);
  assert.equal(doc.isFree, false);
  assert.equal(doc.isPaid, true);
  assert.equal(doc.bookType, "premium");
  assert.deepEqual(doc.createdAt, sentinel);
  assert.equal(doc.allowDownload, false);
});

test("Razorpay HMAC signature verification validates genuine payloads and rejects tampering", () => {
  const secret = "test_secret_only_not_real";
  const payload = "order_ABC123|pay_XYZ789";
  const validSig = createHmac("sha256", secret).update(payload).digest("hex");

  assert.equal(verifyHmacSignature(payload, validSig, secret), true);
  assert.equal(verifyHmacSignature("order_ABC123|pay_TAMPERED", validSig, secret), false);
  assert.equal(verifyHmacSignature(payload, "not-hex!!!", secret), false);
  assert.equal(verifyHmacSignature(payload, validSig, "wrong_secret"), false);
});

test("Razorpay webhook raw-body HMAC verification works on exact bytes", () => {
  const webhookSecret = "whsec_unit_test_only";
  const rawBody = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 9900, currency: "INR" } } } });
  const sig = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

  assert.equal(verifyHmacSignature(rawBody, sig, webhookSecret), true);
  assert.equal(verifyHmacSignature(rawBody + " ", sig, webhookSecret), false);
});

test("Razorpay isBookPurchasable supports both canonical and legacy fields safely", () => {
  assert.equal(
    isBookPurchasable({ isPublished: true, isFree: false, price: 149, currency: "INR" }),
    true
  );
  assert.equal(
    isBookPurchasable({ published: true, isPaid: true, price: 50 }),
    true
  );
  assert.equal(
    isBookPurchasable({ isPublished: true, isFree: true, price: 0 }),
    false
  );
  assert.equal(
    isBookPurchasable({ isPublished: false, isFree: false, price: 100 }),
    false
  );
  assert.equal(getExpectedAmountPaise(149.5), 14950);
});

test("All generated SVG covers and bundled local PDFs physically exist in public/", () => {
  const expectedCovers = [
    "thirukkural.svg",
    "aathichudi.svg",
    "konrai_vendhan.svg",
    "naladiyar.svg",
    "purananuru.svg",
    "akananuru.svg",
    "silappatikaram.svg",
    "manimekalai.svg",
    "pazhamozhi_nanuru.svg",
    "thiruvacakam.svg",
    "ponniyin_selvan.svg",
    "sivagamiyin_sabatham.svg",
    "bharathiyar_kavithaigal.svg",
    "pudhumaipithan_stories.svg",
    "moodurai.svg",
    "en_charithiram.svg",
    "mutram_july_2026.svg",
    "mutram_august_2026.svg",
    "solvayal_september_2026.svg",
  ];

  for (const name of expectedCovers) {
    const file = path.join(projectRoot, "public", "covers", name);
    assert.equal(fs.existsSync(file), true, `Missing cover SVG: ${name}`);
  }

  const bundledPdfs = [
    "mutram_vol28_no3_july2026.pdf",
    "mutram_vol28_no4_august2026.pdf",
    "solvayal_vol7_no76_september2026.pdf",
  ];
  for (const pdf of bundledPdfs) {
    const file = path.join(projectRoot, "public", "books", pdf);
    assert.equal(fs.existsSync(file), true, `Missing bundled PDF: ${pdf}`);
    assert.ok(fs.statSync(file).size > 1000, `PDF looks empty: ${pdf}`);
  }
});
