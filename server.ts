import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { MercadoPagoConfig, Preference, Payment } from "mercadopago";
import admin from "firebase-admin";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log("Firebase Admin initialized successfully");
  } catch (error) {
    console.error("Error parsing FIREBASE_SERVICE_ACCOUNT_KEY:", error);
  }
} else {
  console.warn("FIREBASE_SERVICE_ACCOUNT_KEY not found. Webhooks will not work.");
}

const db = admin.apps.length ? admin.firestore() : null;

// Initialize Mercado Pago
const mpClient = new MercadoPagoConfig({
  accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN || "",
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Create Mercado Pago Preference
  app.post("/api/create-preference", async (req, res) => {
    const { userId, email } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "User ID is required" });
    }

    try {
      const preference = new Preference(mpClient);
      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;

      const result = await preference.create({
        body: {
          items: [
            {
              id: "vorix-premium",
              title: "Vorix Premium - Acesso Vitalício",
              quantity: 1,
              unit_price: 49.90,
              currency_id: "BRL",
            },
          ],
          payer: {
            email: email || "",
          },
          back_urls: {
            success: `${appUrl}/?payment=success`,
            failure: `${appUrl}/?payment=failure`,
            pending: `${appUrl}/?payment=pending`,
          },
          auto_return: "approved",
          notification_url: `${appUrl}/api/webhooks/mercadopago`,
          external_reference: userId,
        },
      });

      res.json({ id: result.id, init_point: result.init_point });
    } catch (error) {
      console.error("Error creating MP preference:", error);
      res.status(500).json({ error: "Failed to create payment preference" });
    }
  });

  // Mercado Pago Webhook
  app.post("/api/webhooks/mercadopago", async (req, res) => {
    const { query } = req;
    const topic = query.topic || query.type;

    console.log("MP Webhook received:", { topic, query });

    if (topic === "payment") {
      const paymentId = query.id || query["data.id"];
      
      try {
        const payment = new Payment(mpClient);
        const paymentData = await payment.get({ id: paymentId });

        if (paymentData.status === "approved") {
          const userId = paymentData.external_reference;
          console.log(`Payment approved for user: ${userId}`);

          if (db && userId) {
            await db.collection("users").doc(userId).update({
              isPaid: true,
              paymentId: paymentId,
              paidAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            console.log(`User ${userId} updated to paid status`);
          }
        }
      } catch (error) {
        console.error("Error processing MP webhook:", error);
      }
    }

    res.sendStatus(200);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
