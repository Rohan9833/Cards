import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

import App from "./App.jsx";
import { initOTA } from "./updater.js";
import AuthGate from "./components/AuthGate";

initOTA(); // OTA updater: no-op in browser dev

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>
);