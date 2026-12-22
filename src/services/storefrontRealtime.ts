import * as signalR from '@microsoft/signalr';
import { API_BASE_URL } from './apiClient';

export interface StorefrontRealtimeEvent {
  domain: string;
  action?: string;
  entityId?: number | null;
  orderId?: number;
  orderCode?: string;
  status?: string;
  paymentStatus?: string;
  timestamp?: string;
}

type Listener = (event: StorefrontRealtimeEvent) => void;

function resolveStorefrontHubUrl(): string {
  try {
    const parsed = new URL(API_BASE_URL, window.location.origin);
    return `${parsed.origin}/hubs/storefront`;
  } catch {
    return '/hubs/storefront';
  }
}

class StorefrontRealtimeClient {
  private connection: signalR.HubConnection | null = null;
  private listeners = new Set<Listener>();
  private startPromise: Promise<void> | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.ensureConnected();
    return () => {
      this.listeners.delete(listener);
    };
  }

  restart(): void {
    if (!this.connection) return;
    const prev = this.connection;
    this.connection = null;
    this.startPromise = null;
    void prev.stop().catch(() => {}).finally(() => {
      if (this.listeners.size > 0) {
        this.ensureConnected();
      }
    });
  }

  private emit(event: StorefrontRealtimeEvent): void {
    this.listeners.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // Bỏ qua lỗi từ subscriber đơn lẻ để không ảnh hưởng luồng realtime chung.
      }
    });
  }

  private ensureConnected(): void {
    if (typeof window === 'undefined') return;
    if (this.connection && this.connection.state !== signalR.HubConnectionState.Disconnected) {
      return;
    }

    const conn = new signalR.HubConnectionBuilder()
      .withUrl(resolveStorefrontHubUrl(), {
        accessTokenFactory: () => localStorage.getItem('access_token') || '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
      .configureLogging(signalR.LogLevel.Error)
      .build();

    conn.on('StorefrontUpdated', (evt: StorefrontRealtimeEvent) => {
      if (evt?.domain) {
        this.emit(evt);
      }
    });

    conn.on('OrderUpdated', (evt: StorefrontRealtimeEvent) => {
      this.emit({ ...evt, domain: evt?.domain || 'ORDERS' });
    });

    this.connection = conn;
    this.startPromise = conn.start().catch(() => {
      // Nếu mất kết nối lúc đầu thì giữ nguyên fallback focus/polling của useStorefrontRevalidate.
    });
  }
}

export const storefrontRealtime = new StorefrontRealtimeClient();
