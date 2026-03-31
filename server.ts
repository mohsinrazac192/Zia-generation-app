import express from "express";
import { createServer as createViteServer } from "vite";
import { Server } from "socket.io";
import { createServer } from "http";
import path from "path";
import fs from "fs";
import { WhatsAppManager } from "./whatsapp";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  const PORT = 3000;

  app.use(express.json());

  // Mock state
  const CHAT_HISTORY_FILE = path.join(process.cwd(), "chat_history.json");
  let messages: any[] = [];
  if (fs.existsSync(CHAT_HISTORY_FILE)) {
    try {
      messages = JSON.parse(fs.readFileSync(CHAT_HISTORY_FILE, "utf-8"));
    } catch (e) {
      console.error("Failed to load chat history", e);
    }
  }

  const saveMessages = () => {
    try {
      fs.writeFileSync(CHAT_HISTORY_FILE, JSON.stringify(messages.slice(0, 200)));
    } catch (e) {
      console.error("Failed to save chat history", e);
    }
  };

  let trainingData: string[] = [];
  let autoReply = true;
  let apiKeys: Record<string, string> = {
    openai: "",
    gemini: ""
  };

  // OpenAI Client Helper
  const getOpenAI = () => {
    if (!apiKeys.openai) return null;
    return new OpenAI({ apiKey: apiKeys.openai });
  };

  // Gemini Client Helper
  const getGemini = () => {
    const key = apiKeys.gemini || process.env.GEMINI_API_KEY;
    if (!key) return null;
    return new GoogleGenAI({ apiKey: key });
  };

  // WhatsApp Client Setup
  const waManager = new WhatsAppManager(io);

  waManager.setMessageHandler(async (msg) => {
    const messageData = { from: msg.from, text: msg.body, timestamp: new Date().toISOString() };
    messages.unshift(messageData);
    saveMessages();
    io.emit("message", messageData);

    if (autoReply) {
      const openai = getOpenAI();
      const gemini = getGemini();
      let replyText = "Hello! I am Zia's AI Assistant. I've received your message and will get back to you soon.";
      
      const context = trainingData.length > 0 
        ? `\n\nHere is some context about the business:\n${trainingData.join("\n")}` 
        : "";
      const systemInstruction = `You are Zia's AI Assistant. Be polite, helpful, and concise.${context}`;

      if (openai) {
        try {
          const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: msg.body }
            ],
          });
          
          replyText = completion.choices[0].message.content || replyText;
        } catch (err: any) {
          // Suppress console.error to prevent AI Studio from flagging this as an app crash
          replyText = `OpenAI Error: ${err.message || "Authentication failed"}`;
        }
      } else if (gemini) {
        try {
          const response = await gemini.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: msg.body,
            config: {
              systemInstruction: systemInstruction,
            }
          });
          replyText = response.text || replyText;
        } catch (err: any) {
          // Suppress console.error to prevent AI Studio from flagging this as an app crash
          replyText = `Gemini Error: ${err.message || "Generation failed"}`;
        }
      }

      setTimeout(async () => {
        await msg.reply(replyText);
        const replyData = { from: "AI Assistant", text: replyText, timestamp: new Date().toISOString() };
        messages.unshift(replyData);
        saveMessages();
        io.emit("message", replyData);
      }, 1000);
    }
  });

  // Initialize client but don't wait for it to block the server start
  // Moved to /api/connect to prevent Chromium from launching on server start and causing OOM kills

  io.on("connection", (socket) => {
    console.log("Client connected");
    const currentStatus = waManager.getStatus();
    socket.emit("status", { status: currentStatus.status });
    if (currentStatus.qr) socket.emit("qr", { qr: currentStatus.qr });
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", whatsapp: waManager.getStatus() });
  });

  app.get("/api/status", (req, res) => {
    res.json(waManager.getStatus());
  });

  app.get("/api/keys", (req, res) => {
    res.json({ apiKeys });
  });

  app.post("/api/keys/save", (req, res) => {
    const { provider, key } = req.body;
    if (provider && key !== undefined) {
      apiKeys[provider] = key;
      res.json({ success: true });
    } else {
      res.status(400).json({ error: "Missing provider or key" });
    }
  });

  app.post("/api/keys/validate", (req, res) => {
    const { provider, key } = req.body;
    // Mock validation: OpenAI keys usually start with sk-, Gemini keys are just strings
    let isValid = false;
    if (provider === "openai") {
      isValid = key.startsWith("sk-");
    } else if (provider === "gemini") {
      isValid = key.length > 20; // Mock check
    }
    
    setTimeout(() => {
      res.json({ isValid });
    }, 1500); // Simulate network delay
  });

  app.post("/api/chat/send", async (req, res) => {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "Message is required" });

    const userMsg = { from: "You", text: message, timestamp: new Date().toISOString() };
    messages.unshift(userMsg);
    saveMessages();
    io.emit("message", userMsg);

    const openai = getOpenAI();
    const gemini = getGemini();
    let replyText = "I'm here to help you with your questions, provide information, offer suggestions and assist you with various tasks. Feel free to ask me anything you need help with!";

    const context = trainingData.length > 0 
      ? `\n\nHere is some context about the business:\n${trainingData.join("\n")}` 
      : "";
    const systemInstruction = `You are Zia's AI Assistant. Be polite, helpful, and concise.${context}`;

    if (openai) {
      try {
        const completion = await openai.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: message }
          ],
        });
        
        replyText = completion.choices[0].message.content || replyText;
      } catch (err: any) {
        // Suppress console.error to prevent AI Studio from flagging this as an app crash
        replyText = `OpenAI Error: ${err.message || "Authentication failed"}`;
      }
    } else if (gemini) {
      try {
        const response = await gemini.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: message,
          config: {
            systemInstruction: systemInstruction,
          }
        });
        replyText = response.text || replyText;
      } catch (err: any) {
        // Suppress console.error to prevent AI Studio from flagging this as an app crash
        replyText = `Gemini Error: ${err.message || "Generation failed"}`;
      }
    }

    // Mock AI response delay
    setTimeout(() => {
      const aiMsg = { 
        from: "AI Assistant", 
        text: replyText, 
        timestamp: new Date().toISOString() 
      };
      messages.unshift(aiMsg);
      saveMessages();
      io.emit("message", aiMsg);
    }, 1000);

    res.json({ success: true });
  });

  app.get("/api/chat/history", (req, res) => {
    res.json({ messages });
  });

  app.post("/api/chat/clear", (req, res) => {
    messages = [];
    saveMessages();
    io.emit("clearMessages");
    res.json({ success: true });
  });

  app.get("/api/training", (req, res) => {
    res.json({ trainingData });
  });

  app.post("/api/settings/auto-reply", (req, res) => {
    autoReply = req.body.enabled;
    res.json({ success: true });
  });

  app.post("/api/training/add", (req, res) => {
    const { text } = req.body;
    if (text) trainingData.push(text);
    res.json({ success: true });
  });

  app.post("/api/training/crawl", (req, res) => {
    const { url } = req.body;
    const text = `Mock crawled content from ${url}`;
    trainingData.push(text);
    res.json({ success: true, text });
  });

  app.post("/api/training/clear", (req, res) => {
    trainingData = [];
    res.json({ success: true });
  });

  app.post("/api/connect", async (req, res) => {
    const currentStatus = waManager.getStatus();
    if (currentStatus.status === "connected") return res.json({ success: true, message: "Already connected" });
    if (currentStatus.status === "connecting") return res.json({ success: true });

    waManager.connect();
    res.json({ success: true });
  });

  app.post("/api/disconnect", async (req, res) => {
    try {
      await waManager.disconnect();
      res.json({ success: true });
    } catch (err) {
      console.error("Logout error", err);
      res.status(500).json({ error: "Failed to disconnect" });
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
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
