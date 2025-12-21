import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import apiClient from '../services/apiClient';
import { Profile } from '../types/profile';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  loadProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const initializedRef = useRef(false);
  const mountedRef = useRef(true);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      console.log('Loading profile for user:', userId);
      
      // Try to fetch profile from backend API
      const response = await apiClient.get('/api/auth/profile');
      
      if (!mountedRef.current) return;
      
      if (response.data?.profile) {
        console.log('Profile loaded successfully');
        if (mountedRef.current) {
          setProfile(response.data.profile);
        }
        return;
      }
      
      throw new Error('No profile in response');
    } catch (error: any) {
      if (!mountedRef.current) return;
      
      console.error('Error loading profile from backend:', error);
      
      // If 401, session is invalid - sign out
      if (error.response?.status === 401) {
        console.warn('Unauthorized (401) when loading profile, signing out...');
        try {
          await supabase.auth.signOut();
        } catch (signOutError) {
          console.error('Error signing out:', signOutError);
        }
        if (mountedRef.current) {
          setUser(null);
          setProfile(null);
        }
        return;
      }
      
      // If profile doesn't exist (404), try to bootstrap it
      if (error.response?.status === 404) {
        console.log('Profile not found (404), attempting bootstrap...');
        try {
          const bootstrapResponse = await apiClient.post('/api/auth/bootstrap');
          
          if (!mountedRef.current) return;
          
          if (bootstrapResponse.data?.profile) {
            console.log('Profile bootstrapped successfully');
            if (mountedRef.current) {
              setProfile(bootstrapResponse.data.profile);
            }
            return;
          }
        } catch (bootstrapError: any) {
          if (!mountedRef.current) return;
          
          console.error('Error bootstrapping profile:', bootstrapError);
          // If bootstrap also fails with 401, session is invalid
          if (bootstrapError.response?.status === 401) {
            try {
              await supabase.auth.signOut();
            } catch (signOutError) {
              console.error('Error signing out:', signOutError);
            }
            if (mountedRef.current) {
              setUser(null);
              setProfile(null);
            }
            return;
          }
        }
      }
      
      // If backend is not available or any other error, try Supabase fallback
      if (
        error.code === 'ECONNREFUSED' || 
        error.code === 'ERR_NETWORK' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('timeout') ||
        !error.response
      ) {
        console.warn('Backend API not available, trying Supabase fallback...');
        try {
          const { data, error: supabaseError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
          
          if (!mountedRef.current) return;
          
          if (!supabaseError && data) {
            console.log('Profile loaded from Supabase fallback');
            if (mountedRef.current) {
              setProfile(data);
            }
            return;
          } else if (supabaseError && supabaseError.code === 'PGRST116') {
            // Profile doesn't exist in Supabase either - that's okay, user can still use the app
            console.log('Profile does not exist yet, but user is authenticated');
            return;
          } else {
            console.error('Supabase fallback error:', supabaseError);
          }
        } catch (supabaseFallbackError) {
          if (!mountedRef.current) return;
          console.error('Supabase fallback failed:', supabaseFallbackError);
        }
      }
    }
    // Note: We don't set loading to false here anymore - it's set immediately when user is set
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let loadingTimeout: NodeJS.Timeout | null = null;

    // Safety timeout - ensure loading never stays true forever (reduced to 2 seconds for faster UX)
    if (loadingTimeout) clearTimeout(loadingTimeout);
    loadingTimeout = setTimeout(() => {
      if (mountedRef.current) {
        console.warn('Loading timeout reached, forcing loading to false');
        setLoading(false);
      }
    }, 2000); // 2 second timeout - fast UX

    // Get initial session explicitly - FAST PATH
    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (!mountedRef.current) return;
        
        if (error) {
          console.error('Error getting initial session:', error);
          if (mountedRef.current) {
            setUser(null);
            setProfile(null);
            setLoading(false);
          }
          return;
        }

        if (session?.user) {
          initializedRef.current = true;
          // Set user immediately - don't wait for profile
          if (mountedRef.current) {
            setUser(session.user);
            setLoading(false); // Allow app to render immediately
          }
          // Load profile in background (non-blocking)
          loadProfile(session.user.id).catch(err => {
            console.error('Background profile load failed:', err);
          });
        } else {
          if (mountedRef.current) {
            setUser(null);
            setProfile(null);
            setLoading(false);
          }
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
        if (mountedRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
      }
    };

    // Initialize immediately
    initializeAuth();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mountedRef.current) return;
      
      console.log('Auth state change:', event, session?.user?.email || 'no user');
      
      // Handle different auth events
      if (event === 'SIGNED_IN' && session?.user) {
        if (mountedRef.current) {
          setUser(session.user);
          setLoading(false); // Don't block on profile load
        }
        // Load profile in background
        loadProfile(session.user.id).catch(err => {
          console.error('Background profile load failed:', err);
        });
      } else if (event === 'SIGNED_OUT') {
        if (loadingTimeout) clearTimeout(loadingTimeout);
        if (mountedRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        // Token was refreshed - just update user, don't reload profile
        console.log('Token refreshed for user:', session.user.email);
        if (mountedRef.current) {
          setUser(session.user);
        }
        // Don't change loading state on token refresh
      } else if (event === 'USER_UPDATED' && session?.user) {
        // User metadata was updated
        if (mountedRef.current) {
          setUser(session.user);
        }
      } else if (event === 'INITIAL_SESSION') {
        // This might fire after we've already initialized, so only handle if we haven't initialized yet
        if (session?.user && !initializedRef.current) {
          initializedRef.current = true;
          if (mountedRef.current) {
            setUser(session.user);
            setLoading(false); // Don't block on profile load
          }
          // Load profile in background
          loadProfile(session.user.id).catch(err => {
            console.error('Background profile load failed:', err);
          });
        } else if (!session?.user) {
          if (mountedRef.current) {
            setUser(null);
            setProfile(null);
            setLoading(false);
          }
        }
      } else if (session?.user) {
        // Handle any other events with a valid session
        if (mountedRef.current) {
          setUser(session.user);
        }
        if (event !== 'TOKEN_REFRESHED') {
          // Only load profile if it's not a token refresh - do it in background
          loadProfile(session.user.id).catch(err => {
            console.error('Background profile load failed:', err);
          });
        }
      } else {
        // No session - user is logged out
        if (loadingTimeout) clearTimeout(loadingTimeout);
        if (mountedRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
      }
    });

    return () => {
      mountedRef.current = false;
      if (loadingTimeout) clearTimeout(loadingTimeout);
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    if (data.user) {
      // Bootstrap profile if it doesn't exist, then load it
      try {
        await apiClient.post('/api/auth/bootstrap');
      } catch (bootstrapError) {
        // Bootstrap might fail if profile already exists, that's okay
        console.log('Bootstrap result:', bootstrapError);
      }
      await loadProfile(data.user.id);
    }
  };

  const signOut = async () => {
    try {
      // Clear user state first
      setUser(null);
      setProfile(null);
      
      // Clear any localStorage items related to the session
      localStorage.removeItem('current-user-id');
      
      // Small delay to ensure state updates are processed
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Sign out from Supabase
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error during sign out:', error);
      // Even if signOut fails, clear local state
      setUser(null);
      setProfile(null);
    }
  };

  const reloadProfile = async () => {
    if (user?.id) {
      await loadProfile(user.id);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signOut, loadProfile: reloadProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

