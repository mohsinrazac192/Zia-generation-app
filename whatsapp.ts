import { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode';
import fs from 'fs';
import path from 'path';

// Logger setup
const logger = pino({ level: 'silent' });

export class WhatsAppManager {
  private sock: any = null;
  private io: any;
  private status: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
  private qr: string | null = null;
  private sessionDir = path.join(process.cwd(), 'sessions');
  private reconnectAttempts = 0;
  private readonly MAX_RECONNECT_ATTEMPTS = 5;
  private messageHandler: ((msg: any) => void) | null = null;

  constructor(io: any) {
    this.io = io;
    
    // Ensure session directory exists
    if (!fs.existsSync(this.sessionDir)) {
      fs.mkdirSync(this.sessionDir, { recursive: true });
    }
  }

  public setMessageHandler(handler: (msg: any) => void) {
    this.messageHandler = handler;
  }

  private emitStatus() {
    this.io.emit('status', { status: this.status });
  }

  private emitQR() {
    this.io.emit('qr', { qr: this.qr });
  }

  public getStatus() {
    return { status: this.status, qr: this.qr };
  }

  public async connect() {
    if (this.status === 'connected' || this.status === 'connecting') {
      return;
    }

    this.status = 'connecting';
    this.emitStatus();

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);
      const { version, isLatest } = await fetchLatestBaileysVersion();
      
      console.log(`Using WA v${version.join('.')}, isLatest: ${isLatest}`);

      this.sock = makeWASocket({
        version,
        logger,
        printQRInTerminal: true,
        auth: state,
        browser: Browsers.macOS('Desktop'),
        syncFullHistory: false,
        generateHighQualityLinkPreview: true,
      });

      this.sock.ev.on('creds.update', saveCreds);

      this.sock.ev.on('connection.update', async (update: any) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          console.log('QR RECEIVED');
          try {
            this.qr = await qrcode.toDataURL(qr);
            this.emitQR();
          } catch (err) {
            console.error('Error generating QR code', err);
          }
        }

        if (connection === 'close') {
          const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
          console.log('Connection closed due to ', lastDisconnect?.error, ', reconnecting ', shouldReconnect);
          
          this.status = 'disconnected';
          this.qr = null;
          this.emitStatus();
          this.emitQR();

          if (shouldReconnect) {
            if (this.reconnectAttempts < this.MAX_RECONNECT_ATTEMPTS) {
              this.reconnectAttempts++;
              setTimeout(() => this.connect(), 5000); // Wait 5s before reconnecting
            } else {
              console.log('Max reconnect attempts reached. Please restart manually.');
            }
          } else {
            console.log('Logged out. Session deleted.');
            this.clearSession();
          }
        } else if (connection === 'open') {
          console.log('Opened connection');
          this.status = 'connected';
          this.qr = null;
          this.reconnectAttempts = 0; // Reset reconnect attempts
          this.emitStatus();
          this.emitQR();
        }
      });

      this.sock.ev.on('messages.upsert', async (m: any) => {
        if (m.type === 'notify') {
          for (const msg of m.messages) {
            if (!msg.key.fromMe && msg.message) {
              // Extract text from message
              const text = msg.message.conversation || 
                           msg.message.extendedTextMessage?.text || 
                           '';
              
              if (text && this.messageHandler) {
                this.messageHandler({
                  from: msg.key.remoteJid,
                  body: text,
                  reply: async (replyText: string) => {
                    await this.sock.sendMessage(msg.key.remoteJid, { text: replyText });
                  }
                });
              }
            }
          }
        }
      });

    } catch (error) {
      console.error('Error connecting to WhatsApp:', error);
      this.status = 'disconnected';
      this.emitStatus();
    }
  }

  public async disconnect() {
    if (this.sock) {
      this.sock.logout();
      this.sock = null;
    }
    this.status = 'disconnected';
    this.qr = null;
    this.emitStatus();
    this.emitQR();
    this.clearSession();
  }

  private clearSession() {
    try {
      if (fs.existsSync(this.sessionDir)) {
        fs.rmSync(this.sessionDir, { recursive: true, force: true });
        fs.mkdirSync(this.sessionDir, { recursive: true });
      }
    } catch (err) {
      console.error('Error clearing session:', err);
    }
  }
}
