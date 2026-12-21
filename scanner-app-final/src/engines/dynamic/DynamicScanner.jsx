import { useState } from "react";
import DynamicRenderer from "./DynamicRenderer";

function resolveState(value, state) {
  if (typeof value === "string") {
    const exactMatch = value.match(/^{{([^{}]+)}}$/);

    if (exactMatch) {
      return state[exactMatch[1]];
    }

    return value.replace(
      /{{([^{}]+)}}/g,
      (_, key) => state[key] ?? ""
    );
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      resolveState(item, state)
    );
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        resolveState(item, state), ])
    );
  }

  return value;
}

export default function DynamicScanner({ scanner, webrtc }) {
  const screens = scanner?.config?.screens || [];

  const [currentScreen, setCurrentScreen] = useState(0);

  const [state, setState] = useState({
    selectedOptions: [],
  });

  if (!screens.length) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
        }}
      >
        No dynamic scanner configuration found.
      </div>
    );
  }

  const screen = screens[currentScreen];

  if (!screen) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
        }}
      >
        Invalid dynamic screen.
      </div>
    );
  }

  const executeAction = (action, currentState) => {
    if (!action) {
      return currentState;
    }

    switch (action.type) {
      case "set": {
        const nextState = {
          ...currentState,
          [action.key]: action.value,
        };

        setState(nextState);

        return nextState;
      }

      case "toggle": {
        const currentValues = Array.isArray(
          currentState[action.key]
        )
          ? currentState[action.key]
          : [];

        const exists = currentValues.includes(
          action.value
        );

        const nextValues = exists
          ? currentValues.filter(
              (value) => value !== action.value
            )
          : [...currentValues, action.value];

        const nextState = {
          ...currentState,
          [action.key]: nextValues,
        };

        setState(nextState);

        return nextState;
      }

      case "send": {
        if (!action.message) {
          return currentState;
        }

        const message = resolveState(
          action.message,
          currentState
        );

        webrtc?.send(message);

        return currentState;
      }

      case "sendSelected": {
        const selectedOptions = Array.isArray(
          currentState.selectedOptions
        )
          ? currentState.selectedOptions
          : [];

        if (!selectedOptions.length) {
          console.log(
            "[DynamicScanner] No options selected"
          );

          return currentState;
        }

        const message = {
          type: "QUESTION_ANSWER",
          answers: selectedOptions,
        };

        console.log(
          "[DynamicScanner] Sending selected options:",
          message
        );

        webrtc?.send(message);

        return currentState;
      }

      case "next": {
        setCurrentScreen((previous) =>
          Math.min(
            previous + 1,
            screens.length - 1
          )
        );

        return currentState;
      }

      case "back": {
        setCurrentScreen((previous) =>
          Math.max(previous - 1, 0)
        );

        return currentState;
      }

      case "reset": {
        const resetState = {
          selectedOptions: [],
        };

        console.log(
          "[DynamicScanner] Resetting questionnaire"
        );

        setState(resetState);
        setCurrentScreen(0);

        return resetState;
      }

      default:
        console.warn(
          `[DynamicScanner] Unknown action: ${action.type}`
        );

        return currentState;
    }
  };

  const executeActions = (actions = []) => {
    let currentState = state;

    for (const action of actions) {
      currentState =
        executeAction(action, currentState) ??
        currentState;
    }
  };

  const hasSelectedOptions =
    Array.isArray(state.selectedOptions) &&
    state.selectedOptions.length > 0;

  const handleReset = () => {
    executeActions([
      {
        type: "reset",
      },
    ]);
  };

  const handleShowOnDisplay = () => {
    if (!hasSelectedOptions) {
      return;
    }

    executeActions([
      {
        type: "sendSelected",
      },
    ]);
  };

  return (
    <div
      style={{
        position: "relative",

        width: "100%",
        height: "100%",
        minHeight: 0,

        overflow: "hidden",

        boxSizing: "border-box",
      }}
    >
      <DynamicRenderer
        component={screen}
        onActions={executeActions}
        state={state}
      />

      {/* RESET BUTTON - TOP RIGHT */}

      <button
        type="button"
        onClick={handleReset}
        style={{
          position: "absolute",

          top: "max(16px, env(safe-area-inset-top))",
          right: "16px",

          zIndex: 100,

          appearance: "none",
          WebkitAppearance: "none",

          border: "none",
          borderRadius: "999px",

          background: "#F3F4F6",
          color: "#374151",

          padding: "10px 18px",

          fontSize: "15px",
          fontWeight: 600,

          cursor: "pointer",

          fontFamily: "inherit",

          boxShadow:
            "0 4px 12px rgba(0, 0, 0, 0.08)",

          touchAction: "manipulation",

          WebkitTapHighlightColor:
            "transparent",
        }}
      >
        Reset
      </button>

      {/* ENTER / SHOW ON DISPLAY BUTTON - BOTTOM CENTER */}

      <button
        type="button"
        disabled={!hasSelectedOptions}
        onClick={handleShowOnDisplay}
        style={{
          position: "absolute",

          left: "50%",
          bottom:
            "max(20px, env(safe-area-inset-bottom))",

          transform: "translateX(-50%)",

          zIndex: 100,

          minWidth: "180px",
          minHeight: "52px",

          padding: "12px 24px",

          border: "none",
          borderRadius: "999px",

          background: hasSelectedOptions
            ? "#111827"
            : "#E5E7EB",

          color: hasSelectedOptions
            ? "#FFFFFF"
            : "#9CA3AF",

          fontSize: "16px",
          fontWeight: 600,

          cursor: hasSelectedOptions
            ? "pointer"
            : "default",

          fontFamily: "inherit",

          boxShadow: hasSelectedOptions
            ? "0 8px 24px rgba(0, 0, 0, 0.18)"
            : "none",

          touchAction: "manipulation",

          WebkitTapHighlightColor:
            "transparent",

          transition:
            "background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease",
        }}
      >
        {hasSelectedOptions
          ? "Show on Display"
          : "Enter"}
      </button>
    </div>
  );
}