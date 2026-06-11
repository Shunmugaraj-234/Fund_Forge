import { create } from 'zustand';

export interface UserProfile {
  id: string;
  email: string;
  role: 'STARTUP' | 'INVESTOR' | 'ADMIN';
  startup?: any;
  investor?: any;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
}

interface AppState {
  user: UserProfile | null;
  token: string | null;
  sidebarOpen: boolean;
  toasts: ToastMessage[];
  notifications: any[];
  activeChatRoomId: string | null;
  
  // Actions
  loginUser: (user: UserProfile, token: string) => void;
  logoutUser: () => void;
  toggleSidebar: () => void;
  setSidebar: (open: boolean) => void;
  addToast: (title: string, message: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;
  setNotifications: (notifications: any[]) => void;
  markNotificationRead: (id: string) => void;
  setActiveChatRoom: (roomId: string | null) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  token: null,
  sidebarOpen: true,
  toasts: [],
  notifications: [],
  activeChatRoomId: null,

  loginUser: (user, token) => {
    set({ user, token });
    // Write credentials to localStorage for hydration
    if (typeof window !== 'undefined') {
      localStorage.setItem('ff_user', JSON.stringify(user));
      localStorage.setItem('ff_token', token);
      document.cookie = `token=${token}; path=/; max-age=604800; SameSite=Strict`;
    }
  },

  logoutUser: () => {
    set({ user: null, token: null, activeChatRoomId: null });
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ff_user');
      localStorage.removeItem('ff_token');
      document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      window.location.href = '/';
    }
  },

  toggleSidebar: () => set(state => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebar: (open) => set({ sidebarOpen: open }),

  addToast: (title, message, type = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    set(state => ({
      toasts: [...state.toasts, { id, title, message, type }]
    }));
    
    // Automatically prune toast after 4s
    setTimeout(() => {
      get().removeToast(id);
    }, 4000);
  },

  removeToast: (id) => set(state => ({
    toasts: state.toasts.filter(t => t.id !== id)
  })),

  setNotifications: (notifications) => set({ notifications }),
  
  markNotificationRead: (id) => set(state => ({
    notifications: state.notifications.map(n => n.id === id ? { ...n, read: true } : n)
  })),

  setActiveChatRoom: (roomId) => set({ activeChatRoomId: roomId })
}));

// Hydration helper to read token on load
export const hydrateStore = () => {
  if (typeof window === 'undefined') return;
  const userStr = localStorage.getItem('ff_user');
  const token = localStorage.getItem('ff_token');
  if (userStr && token) {
    try {
      const user = JSON.parse(userStr);
      useAppStore.setState({ user, token });
    } catch {
      localStorage.removeItem('ff_user');
      localStorage.removeItem('ff_token');
    }
  }
};
