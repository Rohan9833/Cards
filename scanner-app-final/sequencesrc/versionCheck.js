const CHECK_INTERVAL = 10 * 1000; // 10 seconds

let currentVersion = null;

export function startVersionCheck() {
  const checkVersion = async () => {
    try {
      const response = await fetch(`/version.json?t=${Date.now()}`, {
        cache: "no-store",
      });

      if (!response.ok) return;

      const data = await response.json();

      const serverVersion = data.version;

      if (!serverVersion) return;

      // First check: remember current version
      if (currentVersion === null) {
        currentVersion = serverVersion;
        return;
      }

      // New deployment detected
      if (serverVersion !== currentVersion) {
        window.location.reload();
      }
    } catch (error) {
      // Ignore temporary network errors
      console.log("Version check failed");
    }
  };

  // Check immediately
  checkVersion();

  // Check every 10 seconds
  const interval = setInterval(
    checkVersion,
    CHECK_INTERVAL
  );

  return () => clearInterval(interval);
}