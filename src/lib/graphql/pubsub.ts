export class PubSub {
  private events = new Map<string, Set<(data: any) => void>>();

  subscribe(event: string, callback: (data: any) => void) {
    if (!this.events.has(event)) {
      this.events.set(event, new Set());
    }
    this.events.get(event)!.add(callback);
    return () => {
      this.events.get(event)?.delete(callback);
    };
  }

  publish(event: string, data: any) {
    this.events.get(event)?.forEach(cb => cb(data));
  }

  asyncIterator(event: string): AsyncIterator<any> {
    const queue: any[] = [];
    const resolvers: any[] = [];
    
    const unsubscribe = this.subscribe(event, (data) => {
      if (resolvers.length > 0) {
        const resolve = resolvers.shift();
        resolve({ value: data, done: false });
      } else {
        queue.push(data);
      }
    });

    return {
      async next() {
        if (queue.length > 0) {
          return { value: queue.shift(), done: false };
        }
        return new Promise((resolve) => {
          resolvers.push(resolve);
        });
      },
      async return() {
        unsubscribe();
        return { value: undefined, done: true };
      },
      async throw(err: any) {
        unsubscribe();
        throw err;
      },
      [Symbol.asyncIterator]() {
        return this;
      }
    } as any;
  }
}

export const pubsub = new PubSub();
export const EVENTS = {
  NEW_MESSAGE: 'NEW_MESSAGE',
  NEW_NOTIFICATION: 'NEW_NOTIFICATION',
};
