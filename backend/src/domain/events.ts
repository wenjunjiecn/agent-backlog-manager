// ============================================================
// Event Bus — domain events for SSE & webhooks (Epic 4)
// ============================================================
import { EventEmitter } from 'events';

export interface StoryEvent {
  type: 'story.created' | 'story.status_changed' | 'story.reviewed' | 'execution.logged' | 'story.updated';
  storyId: number;
  payload: any;
  timestamp: string;
}

class EventBus extends EventEmitter {
  emitStory(event: StoryEvent) {
    this.emit('story:event', event);
    this.emit(`story:event:${event.type}`, event);
  }

  subscribe(listener: (event: StoryEvent) => void): () => void {
    this.on('story:event', listener);
    return () => this.off('story:event', listener);
  }
}

export const eventBus = new EventBus();
// Increase max listeners for many SSE clients
eventBus.setMaxListeners(1000);
