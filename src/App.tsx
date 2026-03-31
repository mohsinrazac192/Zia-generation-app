/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import { MessageSquare, Settings, Database, Key, Activity, QrCode, Bot, ChevronRight, Plus, Trash2, CheckCircle2, XCircle, Loader2, Menu, X, Globe, Image as ImageIcon, Video as VideoIcon, Mic, Save, Sparkles, Star, Eye, EyeOff, Check, Send } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { io } from "socket.io-client";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Toaster, toast } from 'sonner';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const socket = io();

type Screen = "dashboard" | "whatsapp" | "training" | "chat" | "settings" | "apikeys";

export default function App() {
  const [activeScreen, setActiveScreen] = useState<Screen>("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [qr, setQr] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [trainingData, setTrainingData] = useState<string[]>([]);
  const [autoReply, setAutoReply] = useState(true);

  useEffect(() => {
    socket.on("status", (data) => setStatus(data.status));
    socket.on("qr", (data) => setQr(data.qr));
    socket.on("message", (data) => {
      setMessages(prev => [data, ...prev].slice(0, 200));
    });

    fetch("/api/status", { headers: { "x-user-id": "user_1" } }).then(res => res.json()).then(data => {
      setStatus(data.status);
      setQr(data.qr);
    });

    fetch("/api/training", { headers: { "x-user-id": "user_1" } }).then(res => res.json()).then(data => {
      setTrainingData(data.trainingData);
    });

    fetch("/api/chat/history", { headers: { "x-user-id": "user_1" } }).then(res => res.json()).then(data => {
      if (data.messages) {
        setMessages(data.messages);
      }
    });

    socket.on("clearMessages", () => {
      setMessages([]);
    });

    return () => {
      socket.off("status");
      socket.off("qr");
      socket.off("message");
    };
  }, []);

  const toggleAutoReply = async () => {
    const newState = !autoReply;
    setAutoReply(newState);
    await fetch("/api/settings/auto-reply", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-id": "user_1" },
      body: JSON.stringify({ enabled: newState })
    });
  };

  const addTraining = async (text: string) => {
    if (!text) return;
    await fetch("/api/training/add", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-id": "user_1" },
      body: JSON.stringify({ text })
    });
    setTrainingData(prev => [...prev, text]);
  };

  const connectWhatsApp = () => {
    fetch("/api/connect", { method: "POST", headers: { "x-user-id": "user_1" } });
  };

  const disconnectWhatsApp = () => {
    fetch("/api/disconnect", { method: "POST", headers: { "x-user-id": "user_1" } });
  };

  const renderScreen = () => {
    switch (activeScreen) {
      case "dashboard": return <Dashboard status={status} messages={messages} autoReply={autoReply} toggleAutoReply={toggleAutoReply} />;
      case "whatsapp": return <WhatsAppConnection status={status} qr={qr} onConnect={connectWhatsApp} onDisconnect={disconnectWhatsApp} />;
      case "training": return <TrainingCenter trainingData={trainingData} onAdd={addTraining} />;
      case "chat": return <ChatScreen messages={messages} />;
      case "settings": return <SettingsScreen />;
      case "apikeys": return <APIKeysManager />;
      default: return <Dashboard status={status} messages={messages} autoReply={autoReply} toggleAutoReply={toggleAutoReply} />;
    }
  };

  return (
    <div className="flex h-screen bg-[#0F172A] text-white font-sans overflow-hidden">
      <Toaster theme="dark" position="top-right" />
      {/* Sidebar / Navigation */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            className="fixed inset-y-0 left-0 w-64 bg-[#1E293B] z-50 shadow-2xl border-r border-slate-700"
          >
            <div className="p-6 flex flex-col h-full">
              <div className="flex items-center gap-3 mb-10">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <Bot className="text-white" size={24} />
                </div>
                <h1 className="text-xl font-bold tracking-tight">Zia's Assistant</h1>
              </div>

              <nav className="space-y-2 flex-1">
                <NavItem icon={<Activity size={20} />} label="Dashboard" active={activeScreen === "dashboard"} onClick={() => { setActiveScreen("dashboard"); setIsSidebarOpen(false); }} />
                <NavItem icon={<QrCode size={20} />} label="WhatsApp" active={activeScreen === "whatsapp"} onClick={() => { setActiveScreen("whatsapp"); setIsSidebarOpen(false); }} />
                <NavItem icon={<Database size={20} />} label="Training Center" active={activeScreen === "training"} onClick={() => { setActiveScreen("training"); setIsSidebarOpen(false); }} />
                <NavItem icon={<MessageSquare size={20} />} label="Chat" active={activeScreen === "chat"} onClick={() => { setActiveScreen("chat"); setIsSidebarOpen(false); }} />
                <NavItem icon={<Key size={20} />} label="API Keys" active={activeScreen === "apikeys"} onClick={() => { setActiveScreen("apikeys"); setIsSidebarOpen(false); }} />
                <NavItem icon={<Settings size={20} />} label="Settings" active={activeScreen === "settings"} onClick={() => { setActiveScreen("settings"); setIsSidebarOpen(false); }} />
              </nav>

              <div className="mt-auto pt-6 border-t border-slate-700">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/50">
                  <div className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-xs font-bold">ZA</div>
                  <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-medium truncate">Zia AI Pro</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-[#0F172A]/80 backdrop-blur-md sticky top-0 z-40">
          <button onClick={() => setIsSidebarOpen(true)} className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
            <Menu size={24} />
          </button>
          <div className="flex items-center gap-4">
            <div className={cn(
              "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border",
              status === "connected" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                status === "connecting" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                  "bg-rose-500/10 text-rose-400 border-rose-500/20"
            )}>
              <div className={cn("w-2 h-2 rounded-full",
                status === "connected" ? "bg-emerald-500" :
                  status === "connecting" ? "bg-amber-500 animate-pulse" :
                    "bg-rose-500"
              )} />
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full">
          {renderScreen()}
        </main>
      </div>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
        active ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-slate-400 hover:bg-slate-800 hover:text-white"
      )}
    >
      <span className={cn("transition-transform duration-200", active ? "scale-110" : "group-hover:scale-110")}>{icon}</span>
      <span className="font-medium">{label}</span>
      {active && <ChevronRight size={16} className="ml-auto" />}
    </button>
  );
}

function Dashboard({ status, messages, autoReply, toggleAutoReply }: any) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Welcome back, Zia</h2>
          <p className="text-slate-400">Your AI Assistant is ready to help.</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-800/50 p-2 rounded-2xl border border-slate-700">
          <span className="text-sm font-medium px-2">Auto Reply</span>
          <button
            onClick={toggleAutoReply}
            className={cn(
              "relative w-12 h-6 rounded-full transition-colors duration-200",
              autoReply ? "bg-blue-600" : "bg-slate-600"
            )}
          >
            <div className={cn(
              "absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200",
              autoReply ? "translate-x-6" : "translate-x-0"
            )} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Total Messages" value={messages.length} icon={<MessageSquare className="text-blue-400" />} />
        <StatCard label="AI Responses" value={messages.filter((m: any) => m.from === "AI Assistant").length} icon={<Bot className="text-purple-400" />} />
        <StatCard label="Active Status" value={status === "connected" ? "Online" : "Offline"} icon={<Activity className="text-emerald-400" />} />
      </div>

      <div className="bg-[#1E293B] rounded-3xl p-6 border border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold">Recent Activity</h3>
          <button className="text-blue-400 text-sm font-medium hover:underline">View all</button>
        </div>
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="text-slate-600" size={32} />
              </div>
              <p className="text-slate-500">No messages yet. Connect WhatsApp to start.</p>
            </div>
          ) : (
            messages.slice(0, 5).map((msg: any, i: number) => (
              <div key={i} className="flex items-start gap-4 p-4 rounded-2xl bg-slate-800/30 border border-slate-800/50">
                <div className={cn("w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0", msg.from === "AI Assistant" ? "bg-purple-500/20 text-purple-400" : "bg-blue-500/20 text-blue-400")}>
                  {msg.from === "AI Assistant" ? <Bot size={20} /> : <MessageSquare size={20} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-bold truncate">{msg.from}</p>
                    <p className="text-xs text-slate-500">Just now</p>
                  </div>
                  <p className="text-sm text-slate-300 line-clamp-2">{msg.text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: any) {
  return (
    <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800 shadow-sm hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className="p-3 rounded-2xl bg-slate-800">{icon}</div>
      </div>
      <p className="text-slate-400 text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}

function WhatsAppConnection({ status, qr, onConnect, onDisconnect }: any) {
  return (
    <div className="max-w-md mx-auto space-y-8 py-10">
      <div className="text-center">
        <div className="w-20 h-20 bg-emerald-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-emerald-500/20">
          <QrCode className="text-emerald-500" size={40} />
        </div>
        <h2 className="text-2xl font-bold">WhatsApp Connection</h2>
        <p className="text-slate-400 mt-2">Link your WhatsApp account to start the AI Assistant.</p>
      </div>

      <div className="bg-[#1E293B] p-8 rounded-[2rem] border border-slate-800 shadow-xl text-center">
        {status === "connected" ? (
          <div className="space-y-6">
            <div className="w-24 h-24 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto border-4 border-emerald-500/30">
              <CheckCircle2 className="text-emerald-500" size={48} />
            </div>
            <div>
              <p className="text-xl font-bold">Connected Successfully</p>
              <p className="text-slate-400 text-sm mt-1">Your WhatsApp is now active with Zia AI.</p>
            </div>
            <button
              onClick={onDisconnect}
              className="w-full py-4 bg-rose-600 hover:bg-rose-700 rounded-2xl font-bold transition-all shadow-lg shadow-rose-500/20"
            >
              Disconnect Account
            </button>
          </div>
        ) : status === "connecting" ? (
          <div className="space-y-8 py-6">
            {qr ? (
              <div className="space-y-6">
                <div className="bg-white p-4 rounded-3xl inline-block shadow-2xl">
                  <img src={qr} alt="WhatsApp QR Code" className="w-64 h-64" />
                </div>
                <div className="space-y-2">
                  <p className="font-bold text-lg">Scan QR Code</p>
                  <p className="text-sm text-slate-400 px-4">Open WhatsApp on your phone, tap Menu or Settings and select Linked Devices.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6 py-10">
                <Loader2 className="animate-spin mx-auto text-blue-500" size={48} />
                <p className="text-slate-400">Generating secure QR code...</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-8 py-6">
            <div className="w-24 h-24 bg-slate-800 rounded-full flex items-center justify-center mx-auto">
              <QrCode className="text-slate-600" size={48} />
            </div>
            <div className="space-y-2">
              <p className="font-bold text-lg">Not Connected</p>
              <p className="text-sm text-slate-400">Scan the QR code to link your device.</p>
            </div>
            <button
              onClick={onConnect}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 rounded-2xl font-bold transition-all shadow-lg shadow-blue-500/20"
            >
              Generate QR Code
            </button>
          </div>
        )}
      </div>

      <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl flex gap-3">
        <Activity className="text-blue-400 flex-shrink-0" size={20} />
        <p className="text-xs text-blue-300 leading-relaxed">
          Zia's Assistant uses the official WhatsApp Web Multi-Device protocol. Your messages are encrypted and never stored on our servers.
        </p>
      </div>
    </div>
  );
}

function TrainingSourceIcon({ icon, label }: any) {
  return (
    <div className="flex flex-col items-center justify-center p-4 bg-slate-800/50 rounded-2xl border border-slate-700 hover:bg-slate-800 transition-colors cursor-pointer">
      <div className="text-slate-400 mb-2">{icon}</div>
      <span className="text-xs font-medium text-slate-300">{label}</span>
    </div>
  );
}

function TrainingCenter({ trainingData, onAdd }: any) {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [isCrawling, setIsCrawling] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const handleCrawl = async () => {
    if (!url) return;
    setIsCrawling(true);
    try {
      const res = await fetch("/api/training/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": "user_1" },
        body: JSON.stringify({ url })
      });
      if (res.ok) {
        const data = await res.json();
        onAdd(`Content from ${url}: ${data.text.slice(0, 100)}...`);
        setUrl("");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsCrawling(false);
    }
  };

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await fetch("/api/training/clear", { method: "POST", headers: { "x-user-id": "user_1" } });
      window.location.reload(); // Simple way to refresh state
    } catch (error) {
      console.error(error);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Training Center</h2>
          <p className="text-slate-400">Teach your AI Assistant about your business or personality.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleClear}
            disabled={isClearing}
            className="p-3 bg-rose-600/10 text-rose-500 rounded-2xl border border-rose-600/20 hover:bg-rose-600/20 transition-colors"
          >
            <Trash2 size={24} />
          </button>
          <div className="p-3 bg-blue-600/10 rounded-2xl border border-blue-600/20">
            <Database className="text-blue-400" size={24} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Plus size={20} className="text-blue-400" />
              Add Knowledge
            </h3>
            <div className="space-y-4">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter information, FAQ, or instructions for the AI..."
                className="w-full h-40 bg-slate-900 border border-slate-700 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
              />
              <button
                onClick={() => {
                  onAdd(text);
                  setText("");
                }}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all"
              >
                Save Knowledge
              </button>
            </div>
          </div>

          <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Globe size={20} className="text-emerald-400" />
              Crawl Website
            </h3>
            <div className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
              <button
                onClick={handleCrawl}
                disabled={isCrawling}
                className="px-6 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 rounded-xl font-bold transition-all flex items-center gap-2"
              >
                {isCrawling ? <Loader2 className="animate-spin" size={18} /> : "Crawl"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <TrainingSourceIcon icon={<ImageIcon size={24} />} label="Images" />
            <TrainingSourceIcon icon={<VideoIcon size={24} />} label="Videos" />
            <TrainingSourceIcon icon={<Mic size={24} />} label="Audio" />
          </div>
        </div>

        <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800 flex flex-col h-full">
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Database size={20} className="text-purple-400" />
            Current Knowledge Base
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 min-h-[300px]">
            {trainingData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500">
                <Database size={48} className="mb-4 opacity-20" />
                <p>No training data yet.</p>
                <p className="text-sm">Add some knowledge to get started.</p>
              </div>
            ) : (
              trainingData.map((data: string, i: number) => (
                <div key={i} className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700 text-sm text-slate-300">
                  {data}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ChatScreen({ messages }: any) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isSending) return;
    setIsSending(true);
    try {
      await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: input })
      });
      setInput("");
    } catch (error) {
      toast.error("Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await fetch("/api/chat/clear", { method: "POST" });
      toast.success("Chat history cleared");
    } catch (error) {
      toast.error("Failed to clear chat");
    }
  };

  return (
    <div className="h-full flex flex-col max-w-2xl mx-auto">
      <div className="mb-8">
        <h2 className="text-3xl font-bold tracking-tight">Chat</h2>
        <p className="text-slate-400">Test your AI assistant</p>
      </div>

      <div className="flex-1 bg-[#1E293B]/50 rounded-[2.5rem] border border-slate-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Chat Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-[#1E293B]/80 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600/20 rounded-2xl flex items-center justify-center border border-blue-600/20">
              <Bot className="text-blue-400" size={24} />
            </div>
            <div>
              <h3 className="font-bold text-lg">Zia AI Chat</h3>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Online</span>
              </div>
            </div>
          </div>
          <button 
            onClick={handleClear}
            className="p-3 hover:bg-slate-800 rounded-2xl text-slate-500 hover:text-rose-400 transition-all"
          >
            <Trash2 size={20} />
          </button>
        </div>

        {/* Chat Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <div className="w-16 h-16 bg-slate-800 rounded-3xl flex items-center justify-center">
                <MessageSquare size={32} className="opacity-20" />
              </div>
              <p className="font-medium">No messages yet. Say hi!</p>
            </div>
          ) : (
            messages.slice().reverse().map((msg: any, i: number) => (
              <div key={i} className={cn("flex gap-4", msg.from === "You" ? "flex-row-reverse" : "")}>
                <div className={cn(
                  "p-4 rounded-[1.5rem] max-w-[80%] text-sm leading-relaxed",
                  msg.from === "You" 
                    ? "bg-blue-600 text-white rounded-tr-none shadow-lg shadow-blue-500/20" 
                    : "bg-slate-800/80 text-slate-200 rounded-tl-none border border-slate-700"
                )}>
                  <p>{msg.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Chat Input */}
        <div className="p-6 bg-[#1E293B]/80 backdrop-blur-sm border-t border-slate-800">
          <div className="relative flex items-center">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Type your message..."
              className="w-full bg-slate-900/80 border border-slate-700 rounded-[1.5rem] px-6 py-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all pr-16"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isSending}
              className={cn(
                "absolute right-2 w-12 h-12 rounded-full flex items-center justify-center transition-all",
                input.trim() ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700" : "bg-slate-800 text-slate-500"
              )}
            >
              {isSending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsScreen() {
  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-slate-400">Configure your AI Assistant preferences.</p>
      </div>

      <div className="space-y-6">
        <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800 space-y-6">
          <h3 className="text-lg font-bold">General Settings</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Assistant Name</label>
              <input type="text" defaultValue="Zia AI" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all" />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">System Prompt</label>
              <textarea 
                defaultValue="You are a helpful WhatsApp assistant for Zia's business. Be polite, concise, and helpful."
                className="w-full h-32 bg-slate-900 border border-slate-700 rounded-xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
              />
            </div>
          </div>
          
          <button className="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all flex items-center gap-2">
            <Save size={18} />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}

function APIKeysManager() {
  const [activeProvider, setActiveProvider] = useState<"openai" | "gemini">("openai");
  const [selectedModel, setSelectedModel] = useState("gpt-3.5-turbo");
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<"active" | "inactive">("inactive");

  useEffect(() => {
    fetch("/api/keys")
      .then(res => res.json())
      .then(data => {
        if (data.apiKeys && data.apiKeys[activeProvider]) {
          setApiKey(data.apiKeys[activeProvider]);
          setStatus("active");
        } else {
          setApiKey("");
          setStatus("inactive");
        }
      });
  }, [activeProvider]);

  const handleValidate = async () => {
    if (!apiKey) {
      toast.error("Please enter an API key first");
      return;
    }
    setIsValidating(true);
    try {
      const res = await fetch("/api/keys/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: activeProvider, key: apiKey })
      });
      const data = await res.json();
      if (data.isValid) {
        toast.success(`${activeProvider.toUpperCase()} API Key is valid!`);
      } else {
        toast.error(`Invalid ${activeProvider.toUpperCase()} API Key`);
      }
    } catch (error) {
      toast.error("Validation failed. Please try again.");
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    if (!apiKey) {
      toast.error("Please enter an API key first");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/keys/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: activeProvider, key: apiKey })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`${activeProvider.toUpperCase()} API Key saved successfully!`);
        setStatus("active");
      } else {
        toast.error("Failed to save API Key");
      }
    } catch (error) {
      toast.error("Save failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const models = [
    { id: "gpt-4o", name: "GPT-4o", description: "Most capable, best quality" },
    { id: "gpt-4o-mini", name: "GPT-4o Mini", description: "Fast and efficient" },
    { id: "gpt-3.5-turbo", name: "GPT-3.5 Turbo", description: "Cost effective" },
  ];

  return (
    <div className="space-y-8 max-w-2xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">API Keys</h2>
          <p className="text-slate-400">Configure your AI providers</p>
        </div>
        <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20">
          <Key size={24} className="text-amber-500" />
        </div>
      </div>

      {/* Provider Tabs */}
      <div className="bg-slate-900/50 p-1 rounded-2xl flex gap-1 border border-slate-800">
        <button
          onClick={() => setActiveProvider("openai")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all",
            activeProvider === "openai" ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-slate-400 hover:text-white"
          )}
        >
          <Sparkles size={18} />
          OpenAI
        </button>
        <button
          onClick={() => setActiveProvider("gemini")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all",
            activeProvider === "gemini" ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-slate-400 hover:text-white"
          )}
        >
          <Star size={18} />
          Gemini
        </button>
      </div>

      {/* Provider Card */}
      <div className="bg-[#1E293B] rounded-[2rem] p-8 border border-slate-800 shadow-xl space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20">
              {activeProvider === "openai" ? <Sparkles size={24} className="text-emerald-500" /> : <Star size={24} className="text-emerald-500" />}
            </div>
            <div>
              <h3 className="text-xl font-bold">{activeProvider === "openai" ? "OpenAI" : "Gemini"}</h3>
              <p className="text-sm text-slate-400">{activeProvider === "openai" ? "ChatGPT API" : "Google AI Studio API"}</p>
            </div>
          </div>
          <div className={cn(
            "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border",
            status === "active" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-slate-800 text-slate-400 border-slate-700"
          )}>
            <div className={cn("w-2 h-2 rounded-full", status === "active" ? "bg-emerald-500" : "bg-slate-500")} />
            {status === "active" ? "Active" : "Inactive"}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-slate-300">API Key</label>
          </div>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={activeProvider === "openai" ? "sk-proj-..." : "AIzaSy..."}
              className="w-full bg-slate-900/80 border border-slate-700 rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all pr-12 font-mono"
            />
            <button
              onClick={() => setShowKey(!showKey)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
            >
              {showKey ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Get your key at <a 
              href={activeProvider === "openai" ? "https://platform.openai.com/api-keys" : "https://aistudio.google.com/app/apikey"} 
              target="_blank" 
              rel="noreferrer" 
              className="text-blue-400 hover:underline"
            >
              {activeProvider === "openai" ? "platform.openai.com/api-keys" : "aistudio.google.com/app/apikey"}
            </a>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={handleValidate}
            disabled={isValidating}
            className="flex items-center justify-center gap-2 py-4 rounded-2xl border border-blue-500/30 text-blue-400 font-bold hover:bg-blue-500/5 transition-all disabled:opacity-50"
          >
            {isValidating ? <Loader2 size={20} className="animate-spin" /> : <Check size={20} />}
            Validate
          </button>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
            Save Key
          </button>
        </div>
      </div>

      {/* Model Selection */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold px-2">OpenAI Model</h3>
        <div className="space-y-3">
          {models.map((model) => (
            <button
              key={model.id}
              onClick={() => setSelectedModel(model.id)}
              className={cn(
                "w-full flex items-center justify-between p-5 rounded-3xl border transition-all text-left group",
                selectedModel === model.id
                  ? "bg-blue-600/5 border-blue-500 shadow-lg shadow-blue-500/5"
                  : "bg-[#1E293B] border-slate-800 hover:border-slate-700"
              )}
            >
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors",
                  selectedModel === model.id ? "border-blue-500" : "border-slate-600 group-hover:border-slate-500"
                )}>
                  {selectedModel === model.id && <div className="w-3 h-3 rounded-full bg-blue-500" />}
                </div>
                <div>
                  <p className="font-bold">{model.name}</p>
                  <p className="text-xs text-slate-400">{model.description}</p>
                </div>
              </div>
              {selectedModel === model.id && (
                <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center">
                  <Check size={14} className="text-white" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4">
        <h3 className="text-lg font-bold px-2 mb-4">Other Providers</h3>
        <div className="bg-[#1E293B] p-6 rounded-3xl border border-slate-800 opacity-50 grayscale">
          <p className="text-sm text-slate-400 text-center">More providers coming soon...</p>
        </div>
      </div>
    </div>
  );
}
