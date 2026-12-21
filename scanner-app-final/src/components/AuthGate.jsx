import { useEffect, useState } from "react";
import LoginScreen from "./LoginScreen";
import { getAccessToken } from "../services/authStorage";

export default function AuthGate({ children }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const token = await getAccessToken();

        console.log("[AUTH] SecureStorage token exists:", !!token);

        if (token) {
          setAuthenticated(true);
        } else {
          setAuthenticated(false);
        }
      } catch (error) {
        console.error("[AUTH] Session check failed:", error);
        setAuthenticated(false);
      } finally {
        setChecking(false);
      }
    };

    checkSession();
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Checking session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <LoginScreen
        onLogin={() => setAuthenticated(true)}
      />
    );
  }

  return children;
}