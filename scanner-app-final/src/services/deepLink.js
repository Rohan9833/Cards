import { App } from "@capacitor/app";

let initialized = false;

export const initializeDeepLinks = (onResetPassword) => {
  if (initialized) return;

  initialized = true;

  const handleUrl = (url) => {
    if (!url) return;

    console.log("🔗 Deep link received:", url);

    try {
      const parsedUrl = new URL(url);

      if (parsedUrl.pathname === "/reset-password") {
        const token = parsedUrl.searchParams.get("token");

        if (!token) {
          console.warn("⚠️ Reset password link has no token");
          return;
        }

        console.log("🔐 Reset token received");

        onResetPassword(token);
      }
    } catch (error) {
      console.error("❌ Failed to process deep link:", error);
    }
  };

  // App opened from a completely closed state
  App.getLaunchUrl().then((result) => {
    if (result?.url) {
      handleUrl(result.url);
    }
  });

  // App already running/backgrounded
  App.addListener("appUrlOpen", (event) => {
    handleUrl(event.url);
  });
};