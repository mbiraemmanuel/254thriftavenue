"use client";

import {useState, useEffect} from "react";
import {useRouter, useSearchParams} from "next/navigation";
import {getSupabaseBrowserClient} from "@/lib/supabaseClient";

export default function CompleteInvitePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const token = searchParams.get("token");
  const type = searchParams.get("type");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    setMounted(true);
    initializeSession();
  }, []);

  const initializeSession = async () => {
    try {
      const supabase = getSupabaseBrowserClient();

      //Check if we have hash fragments (Supabase redirects with #access_token=...)
      const hash = window.location.hash;
      if (hash) {
        //Parse hash fragments manually if needed
        const hashParams = new URLSearchParams(hash.substring(1));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (accessToken && refreshToken) {
          //Set session from hash tokens
          const {error: sessionError} = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            setError(sessionError.message || "Failed to create session");
            return;
          }

          setSessionReady(true);
          //Clear the hash from URL
          window.history.replaceState(null, "", window.location.pathname);
          return;
        }

        //If hash exists but no tokens, wait a bit for client to process
        await new Promise((resolve) => setTimeout(resolve, 1000));

        //Check if session is now set
        const {
          data: {session},
        } = await supabase.auth.getSession();

        if (session) {
          setSessionReady(true);
          window.history.replaceState(null, "", window.location.pathname);
          return;
        }
      }

      //If we have a code, exchange it for a session
      if (code) {
        const {error: exchangeError} = await supabase.auth.exchangeCodeForSession(code);

        if (exchangeError) {
          setError(exchangeError.message || "Failed to verify invite");
          return;
        }

        setSessionReady(true);
        return;
      }

      //If we have a token, verify it
      if (token && type === "invite") {
        const {error: verifyError} = await supabase.auth.verifyOtp({
          token_hash: token,
          type: "invite",
        });

        if (verifyError) {
          setError(verifyError.message || "Invalid or expired invite token");
          return;
        }

        setSessionReady(true);
        return;
      }

      //If we get here, check if there's already a session (might have been set by hash)
      const {
        data: {session},
      } = await supabase.auth.getSession();

      if (session) {
        setSessionReady(true);
      } else {
        setError("Invalid invite link");
      }
    } catch (err) {
      console.error("Initialize session error:", err);
      setError("Failed to initialize session");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    //Validation
    if (!firstName.trim()) {
      setError("First name is required");
      return;
    }

    if (!lastName.trim()) {
      setError("Last name is required");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (!sessionReady) {
      setError("Session not ready. Please wait...");
      return;
    }

    setLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();

      //Update user metadata (first name, last name) and password
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const {error: updateError} = await supabase.auth.updateUser({
        password: password,
        data: {
          full_name: fullName,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
        },
      });

      if (updateError) {
        setError(updateError.message || "Failed to set up account");
        setLoading(false);
        return;
      }

      //Success! Redirect to dashboard
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      console.error("Setup account error:", err);
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow-md">
          <div>
            <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
              254 Thrift Avenue
            </h2>
            <p className="mt-2 text-center text-sm text-gray-600">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error && !sessionReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow-md">
          <div>
            <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
              254 Thrift Avenue
            </h2>
            <div className="mt-4 rounded-md bg-red-50 p-4">
              <p className="text-sm text-red-800">{error}</p>
            </div>
            <div className="mt-4 text-center">
              <a href="/login" className="text-indigo-600 hover:text-indigo-500">
                Go to login
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow-md">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            254 Thrift Avenue
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">Complete your account setup</p>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="rounded-md bg-red-50 p-4">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
          <div className="space-y-4">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">
                First Name
              </label>
              <input
                id="firstName"
                name="firstName"
                type="text"
                autoComplete="given-name"
                required
                className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Enter your first name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                disabled={!sessionReady || loading}
              />
            </div>
            <div>
              <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">
                Last Name
              </label>
              <input
                id="lastName"
                name="lastName"
                type="text"
                autoComplete="family-name"
                required
                className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Enter your last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                disabled={!sessionReady || loading}
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Enter your password (min. 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={!sessionReady || loading}
              />
            </div>
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={!sessionReady || loading}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={!sessionReady || loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Setting up..." : !sessionReady ? "Verifying invite..." : "Complete Setup"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

