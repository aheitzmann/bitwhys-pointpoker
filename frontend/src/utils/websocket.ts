type MessageHandler = (message: any) => void;

class WebSocketClient {
  public onInactivityTimeout: (() => void) | null = null;
  private ws: WebSocket | null = null;
  private url: string;
  private handlers: Set<MessageHandler> = new Set();
  private isConnecting: boolean = false;
  private reconnectInterval = 1000;
  private messageQueue: any[] = [];
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private currentSessionPayload: any = null;
  private readonly INACTIVITY_LIMIT = 20 * 60 * 1000; // 20 minutes

  constructor(url: string) {
    this.url = url;
  }

  private resetInactivityTimer() {
    if (this.inactivityTimer) clearTimeout(this.inactivityTimer);
    this.inactivityTimer = setTimeout(() => {
      if (this.onInactivityTimeout) {
        this.onInactivityTimeout();
      }
    }, this.INACTIVITY_LIMIT);
  }

  public connect() {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) return;
    this.isConnecting = true;
    
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.isConnecting = false;
      console.log('Connected to WebSocket');
      this.reconnectInterval = 1000;
      this.resetInactivityTimer();
      
      this.pingInterval = setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 15000);

      if (this.currentSessionPayload && !this.messageQueue.some(m => m.type === 'join_session')) {
        this.ws?.send(JSON.stringify({ type: 'join_session', payload: this.currentSessionPayload }));
      }
      
      while (this.messageQueue.length > 0) {
        const msg = this.messageQueue.shift();
        this.ws?.send(JSON.stringify(msg));
      }
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'pong') return; // Ignore pong responses internally
        
        this.resetInactivityTimer();
        this.handlers.forEach(handler => handler(message));
      } catch (e) {
        console.error('Failed to parse websocket message', e);
      }
    };

    this.ws.onclose = (event) => {
      this.isConnecting = false;
      this.ws = null;
      if (this.pingInterval) clearInterval(this.pingInterval);
      
      if (event.code === 4000) {
        console.log('Server closed connection due to inactivity.');
        this.disconnect();
        if (this.onInactivityTimeout) this.onInactivityTimeout();
        return;
      }

      console.log('WebSocket closed. Reconnecting in', this.reconnectInterval, 'ms');
      setTimeout(() => this.connect(), this.reconnectInterval);
      this.reconnectInterval = Math.min(this.reconnectInterval * 2, 5000);
    };

    this.ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      this.ws?.close();
    };
  }

  public send(message: any) {
    if (message.type !== 'ping') {
      this.resetInactivityTimer();
    }

    if (message.type === 'join_session') {
      this.currentSessionPayload = message.payload;
    }

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('Queueing message, WebSocket is not open yet:', message);
      this.messageQueue.push(message);
      this.connect(); // Ensure we are trying to connect
    }
  }

  public subscribe(handler: MessageHandler) {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }
  
  public disconnect() {
    if (this.pingInterval) clearInterval(this.pingInterval);
    if (this.inactivityTimer) clearTimeout(this.inactivityTimer);
    if (this.ws) {
      this.ws.onclose = null; // Prevent reconnect
      this.ws.close();
      this.ws = null;
    }
    this.isConnecting = false;
    this.messageQueue = [];
    this.currentSessionPayload = null;
  }
}

const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const wsHost = import.meta.env.VITE_WS_URL || (import.meta.env.PROD ? `${wsProtocol}//${window.location.host}/ws` : `${wsProtocol}//localhost:3001/ws`);
export const wsClient = new WebSocketClient(wsHost);
