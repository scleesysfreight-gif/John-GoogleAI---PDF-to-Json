import express from "express";
import { createServer as createViteServer } from "vite";
import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for sending email
  app.post("/api/send-email", async (req, res) => {
    const { email, jsonData, fileName } = req.body;

    if (!email || !jsonData) {
      return res.status(400).json({ error: "Email and JSON data are required" });
    }

    if (!resend) {
      return res.status(500).json({ 
        error: "Email service not configured. Please add RESEND_API_KEY to environment variables." 
      });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: "PDF Extractor <onboarding@resend.dev>",
        to: email,
        subject: `Extracted JSON: ${fileName || "document.json"}`,
        text: "Please find the extracted JSON data attached.",
        attachments: [
          {
            filename: fileName || "extracted_data.json",
            content: jsonData,
          },
        ],
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
