"use client";

import React, {createContext, useContext, useState, useEffect, ReactNode} from "react";
import {getSupabaseBrowserClient} from "@/lib/supabaseClient";
import {User} from "@supabase/supabase-js";

type Profile = {
  id: string;
  full_name: string | null;
  role: "admin" | "manager" | "warehouse_staff" | "accountant" | "viewer";
  default_warehouse_id: string | null;
  preferred_supply_currency: "USD" | "KES" | "CNY";
  preferred_sales_currency: "USD" | "KES" | "CNY";
  preferred_reporting_currency: "USD" | "KES" | "CNY";
  test_mode_enabled: boolean;
  created_at: string;
  updated_at: string;
};

type AuthContextType = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({children}: {children: ReactNode}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const supabase = getSupabaseBrowserClient();

  //Load user profile from database
  const loadUserProfile = async (authUser: User) => {
    try {
      const {data, error} = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .single();

      if (error || !data) {
        console.error("Error loading profile:", error);
        //Bootstrap profile if it doesn't exist
        const {data: newProfile, error: bootstrapError} = await supabase
          .from("profiles")
          .insert({
            id: authUser.id,
            role: "viewer",
            preferred_supply_currency: "USD",
            preferred_sales_currency: "KES",
            preferred_reporting_currency: "USD",
            test_mode_enabled: false,
          })
          .select()
          .single();

        if (bootstrapError || !newProfile) {
          throw new Error("Failed to bootstrap profile");
        }

        setProfile(newProfile as Profile);
        return;
      }

      setProfile(data as Profile);
    } catch (error) {
      console.error("Error in loadUserProfile:", error);
      setProfile(null);
    }
  };

  //Initialize auth state on mount
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const {
          data: {session},
          error,
        } = await supabase.auth.getSession();

        if (error) {
          console.error("Error getting session:", error);
        } else if (session?.user && mounted) {
          setUser(session.user);
          await loadUserProfile(session.user);
        }
      } catch (error) {
        console.error("Error initializing auth:", error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    //Listen for auth state changes
    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      if (event === "SIGNED_IN" && session?.user) {
        setLoading(true);
        setUser(session.user);
        await loadUserProfile(session.user);
        setLoading(false);
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setProfile(null);
        setLoading(false);
      } else if (event === "TOKEN_REFRESHED" && session?.user) {
        setUser(session.user);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const {data, error} = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user) {
      throw new Error("Authentication failed");
    }

    //Auth state change listener will handle setting user and loading profile
  };

  const signOut = async () => {
    setUser(null);
    setProfile(null);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{user, profile, loading, signIn, signOut}}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

