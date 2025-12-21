import axios, { AxiosInstance, AxiosError } from 'axios';
import { supabase } from './supabase';

// Create axios instance with base configuration
const apiClient: AxiosInstance = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3001',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout
});

// Cache for the current session token to avoid async calls in interceptor
let cachedToken: string | null = null;
let tokenExpiry: number = 0;

// Initialize token cache from localStorage on module load
const initializeTokenCache = () => {
  try {
    // Supabase stores session in localStorage with key pattern: sb-<project-ref>-auth-token
    const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
    const projectRef = supabaseUrl.split('//')[1]?.split('.')[0] || '';
    const storageKey = `sb-${projectRef}-auth-token`;
    const sessionStr = localStorage.getItem(storageKey);
    
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      if (session?.access_token) {
        cachedToken = session.access_token;
        // Use expires_at from session (in seconds, convert to milliseconds)
        // If expires_at is not available, calculate from expires_in or default to 1 hour
        if (session?.expires_at) {
          tokenExpiry = session.expires_at * 1000;
        } else if (session?.expires_in) {
          tokenExpiry = Date.now() + (session.expires_in * 1000);
        } else {
          // Default to 1 hour if no expiry info
          tokenExpiry = Date.now() + 3600000;
        }
      }
    }
  } catch (e) {
    // If we can't parse, that's okay - cache will be updated on auth state change
    console.warn('Failed to initialize token cache from localStorage:', e);
  }
};

// Initialize cache on module load
initializeTokenCache();

// Update token cache when session changes
supabase.auth.onAuthStateChange((event, session) => {
  if (session?.access_token) {
    cachedToken = session.access_token;
    // Use expires_at from session, or default to 1 hour
    tokenExpiry = (session.expires_at || Math.floor(Date.now() / 1000) + 3600) * 1000;
  } else {
    cachedToken = null;
    tokenExpiry = 0;
  }
});

// Request interceptor to add auth token
// IMPORTANT: This interceptor MUST be synchronous (no async/await)
// Axios request interceptors execute immediately and do not wait for async operations.
// Using async here would cause requests to be sent without the Authorization header.
// We use a cached token that is updated via onAuthStateChange to avoid async operations.
apiClient.interceptors.request.use(
  (config) => {
    try {
      // Use cached token synchronously - this is critical for proper auth header attachment
      // If token is expired or missing, we'll get a 401 and handle it in response interceptor
      if (cachedToken && Date.now() < tokenExpiry) {
        config.headers.Authorization = `Bearer ${cachedToken}`;
      } else {
        // Token expired or missing - try to refresh from localStorage synchronously
        initializeTokenCache();
        if (cachedToken && Date.now() < tokenExpiry) {
          config.headers.Authorization = `Bearer ${cachedToken}`;
        }
        // If still no token, request will proceed without auth header
        // Backend will return 401 if auth is required, and response interceptor will handle it
      }
      
      return config;
    } catch (error) {
      console.error('Error in request interceptor:', error);
      // If we can't get a token, still let the request proceed
      // The backend will return 401 if auth is required
      return config;
    }
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => {
    // Update token cache if we got a new token in response headers (unlikely but possible)
    return response;
  },
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - clear cache and sign out
      cachedToken = null;
      tokenExpiry = 0;
      await supabase.auth.signOut();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

