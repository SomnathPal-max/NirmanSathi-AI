import type { SharePacket } from '../contract/types';

/**
 * Ephemeral in-memory SharePacket fallback used strictly in local dev/test mode
 * when Cloud Firestore config is absent from the server. Never writes to server disk.
 */
export class InMemoryLocalShareStore {
  private readonly store = new Map<string, SharePacket>();

  upsert(packet: SharePacket): SharePacket {
    this.store.set(packet.token, packet);
    return packet;
  }

  getActive(token: string): SharePacket | null {
    const p = this.store.get(token);
    if (!p || !p.active) return null;
    return p;
  }

  setActive(token: string, active: boolean): SharePacket | null {
    const existing = this.store.get(token);
    if (!existing) return null;
    const updated = { ...existing, active, updatedAt: new Date().toISOString() };
    this.store.set(token, updated);
    return updated;
  }

  deleteBySession(sessionId: string): number {
    let removed = 0;
    for (const [token, p] of this.store.entries()) {
      if (p.sessionId === sessionId) {
        this.store.delete(token);
        removed += 1;
      }
    }
    return removed;
  }

  countAll(): number {
    return this.store.size;
  }
}
