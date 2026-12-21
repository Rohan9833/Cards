import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { App } from "@capacitor/app";
import { Device } from "@capacitor/device";
import { Keyboard } from "@capacitor/keyboard";

import {
  Mail,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
  ScanFace,
} from "lucide-react";

import "../style/Login.css";

import { saveTokens } from "../services/authStorage";

import { sendOtp } from "../services/authApi";

import logo from "../../assets/logo.png";

const API_URL = import.meta.env.VITE_API_URL;

// ============================================================
// CONSTANTS / HELPERS (frontend only)
// ============================================================
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const OTP_LENGTH = 6;

// Used to decide slide direction between screens
const SCREEN_ORDER = {
  login: 0,
  forgotPassword: 1,
  resetPassword: 2,
  register: 3,
  registerOtp: 4,
  verified: 5,
};

// Redirect delay after the "Email verified" success state
const VERIFIED_REDIRECT_MS = 1600;

// Keyboard is considered open when the visual viewport is this much
// shorter than the window (ignores the iPad shortcut bar / toolbars).
const KEYBOARD_THRESHOLD_PX = 120;

const getPasswordStrength = (password) => {
  let score = 0;

  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (!password) {
    return {
      label: "",
      score: 0,
      color: "#e5e7eb",
      text: "text-slate-400",
    };
  }

  if (score <= 2) {
    return { label: "Weak", score, color: "#ef4444", text: "text-red-600" };
  }

  if (score <= 4) {
    return { label: "Good", score, color: "#f59e0b", text: "text-amber-600" };
  }

  return {
    label: "Strong",
    score,
    color: "#10b981",
    text: "text-emerald-600",
  };
};

const getPasswordRequirements = (password) => [
  { label: "8+ characters", met: password.length >= 8 },
  { label: "Uppercase letter", met: /[A-Z]/.test(password) },
  { label: "Lowercase letter", met: /[a-z]/.test(password) },
  { label: "Number", met: /[0-9]/.test(password) },
  { label: "Special character", met: /[^A-Za-z0-9]/.test(password) },
];

const maskEmail = (value) => {
  const [user, domain] = (value || "").split("@");

  if (!user || !domain) return value;

  return `${user.slice(0, 1)}${"*".repeat(Math.max(user.length - 1, 3))}@${domain}`;
};

const formatTimer = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// ============================================================
// BASE CSS (shell, animations, verified screen).
// Login / register / OTP styling lives in ../style/Login.css
//
// NOTE: CSS rules for `.auth-transition-shell` and
// `.auth-transition-layer` are still present from the previous
// round. They will be revised in the next step (CSS pass).
// ============================================================
const authCss = `
@keyframes authFade {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes authPop {
  0%   { opacity: 0; transform: scale(0.6); }
  60%  { opacity: 1; transform: scale(1.08); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes authBar {
  from { width: 0%; }
  to   { width: 100%; }
}
.auth-fade    { animation: authFade 320ms ease-out backwards; }
.auth-pop     { animation: authPop 450ms cubic-bezier(0.34, 1.56, 0.64, 1) backwards; }
.auth-bar     { animation: authBar ${VERIFIED_REDIRECT_MS}ms linear forwards; }
@keyframes authShake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}
@keyframes authCaret {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}
.auth-shake { animation: authShake 380ms ease-in-out; }
.auth-caret {
  width: 2px;
  height: 1.4em;
  border-radius: 1px;
  background: #5b21d6;
  animation: authCaret 1s steps(1) infinite;
}

/* ---------- Scroll container (fixed, owns all scrolling) ---------- */
.auth-root {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 0;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  background: #f8fafc;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
.auth-root button,
.auth-root input {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

/* ---------- Inner wrapper: safe areas + safe vertical centering ---------- */
.auth-inner {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  min-height: 100%;
  padding-top: max(1rem, env(safe-area-inset-top));
  padding-right: max(1rem, env(safe-area-inset-right));
  padding-bottom: max(1rem, env(safe-area-inset-bottom));
  padding-left: max(1rem, env(safe-area-inset-left));
}
.auth-root[data-kb="1"] .auth-inner {
  padding-bottom: 1rem;
}
.auth-center {
  display: flex;
  justify-content: center;
  width: 100%;
  margin: auto 0;
}
.auth-wrap {
  width: 100%;
  max-width: 420px;
}
.auth-card {
  padding: 2rem 1.5rem;
}
.auth-logo {
  height: 5.75rem;
  width: 8.05rem;
}
.auth-otp-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.5rem;
}

/* ---------- Shared layer for the animated screens ---------- */
.auth-transition-shell {
  display: grid;
  width: 100%;
  position: relative;
  overflow: hidden;
}
.auth-transition-layer {
  grid-area: 1 / 1;
  width: 100%;
  min-width: 0;
}

@media (max-width: 359px) {
  .auth-card { padding: 1.5rem 1rem; }
  .auth-otp-grid { gap: 0.375rem; }
}

@media (min-width: 640px) {
  .auth-inner {
    padding-top: max(1.5rem, env(safe-area-inset-top));
    padding-bottom: max(1.5rem, env(safe-area-inset-bottom));
  }
  .auth-root[data-kb="1"] .auth-inner { padding-bottom: 1.5rem; }
  .auth-card { padding: 2.25rem 2rem; }
}

@media (min-width: 768px) {
  .auth-wrap { max-width: 480px; }
  .auth-card { padding: 2.5rem 2.5rem; }
  .auth-otp-grid { gap: 0.75rem; }
  .auth-logo { height: 6.9rem; width: 9.2rem; }
}

@media (min-width: 1024px) {
  .auth-wrap { max-width: 520px; }
}

@media (max-height: 520px) {
  .auth-logo { height: 4.025rem; width: 5.75rem; }
  .auth-card { padding-top: 1.25rem; padding-bottom: 1.25rem; }
}

@media (prefers-reduced-motion: reduce) {
  .auth-fade, .auth-pop, .auth-shake, .auth-caret { animation: none; }
  .auth-bar { animation: none; width: 100%; }
}
`;

// ============================================================
// SMALL PRESENTATIONAL COMPONENTS
// (defined outside LoginScreen so inputs never lose focus)
// ============================================================
function FieldError({ children }) {
  return (
    <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
      <AlertCircle size={13} className="shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function FieldSuccess({ children }) {
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600">
      <CheckCircle2 size={13} className="shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function StepIndicator({ step, className = "mt-6" }) {
  const circle = (n) => {
    const done = step > n;
    const current = step === n;

    return (
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300 ${
          done
            ? "bg-blue-600 text-white"
            : current
            ? "border-2 border-blue-600 bg-white text-blue-600 ring-4 ring-blue-500/10"
            : "border-2 border-slate-200 bg-white text-slate-400"
        }`}
      >
        {done ? <Check size={14} strokeWidth={3} /> : n}
      </span>
    );
  };

  return (
    <ol className={`${className} flex items-start`} aria-label={`Step ${step} of 2`}>
      <li className="flex w-20 flex-col items-center gap-1.5">
        {circle(1)}
        <span className={`text-xs font-medium ${step >= 1 ? "text-slate-800" : "text-slate-400"}`}>
          Details
        </span>
      </li>

      <li
        aria-hidden="true"
        className="mt-[13px] h-0.5 flex-1 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-500"
          style={{ width: step > 1 ? "100%" : "0%" }}
        />
      </li>

      <li className="flex w-20 flex-col items-center gap-1.5">
        {circle(2)}
        <span className={`text-xs font-medium ${step >= 2 ? "text-slate-800" : "text-slate-400"}`}>
          Verify email
        </span>
      </li>
    </ol>
  );
}

function RegField({
  icon: Icon,
  invalid,
  show,
  onToggle,
  className = "",
  ...inputProps
}) {
  const isPassword = typeof onToggle === "function";

  return (
    <div className={`reg-field ${invalid ? "reg-field-invalid" : ""} ${className}`}>
      {Icon && (
        <>
          <Icon className="reg-field-icon" size={22} strokeWidth={1.7} />
          <span className="reg-field-divider" />
        </>
      )}

      <input
        {...inputProps}
        type={isPassword ? (show ? "text" : "password") : inputProps.type}
        aria-invalid={invalid}
        autoCorrect="off"
        spellCheck={false}
      />

      {isPassword && (
        <button
          type="button"
          className="reg-password-toggle"
          onClick={onToggle}
          onMouseDown={(e) => e.preventDefault()}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? (
            <Eye size={22} strokeWidth={1.7} />
          ) : (
            <EyeOff size={22} strokeWidth={1.7} />
          )}
        </button>
      )}
    </div>
  );
}

// ============================================================
// ANIMATED SCREEN WRAPPER
// Slides the full width of the shell (±100%). Opacity is kept
// at 1 throughout so the two screens overlap cleanly without
// any fade — the outgoing screen slides off as the incoming
// one slides in.
// ============================================================
function AuthTransition({ children, direction }) {
  return (
    <motion.div
      custom={direction}
      variants={{
        enter: (dir) => ({
          x: dir === "forward" ? "100%" : "-100%",
        }),

        center: {
          x: 0,
        },

        exit: (dir) => ({
          x: dir === "forward" ? "-100%" : "100%",
        }),
      }}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{
        duration: 0.42,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="auth-transition-layer"
    >
      {children}
    </motion.div>
  );
}

export default function LoginScreen({ onLogin }) {
  // ============================================================
  // AUTH SCREEN
  // ============================================================
  const [screen, setScreen] = useState("login");
  // login | register | registerOtp | verified


    // Device type
  const [deviceType, setDeviceType] = useState("");

  const [dir, setDir] = useState("forward");

  const [resetToken, setResetToken] = useState("");


  const [newPassword, setNewPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");

const [forgotEmail, setForgotEmail] = useState("");

  // ============================================================
  // OLD MR LOGIN
  // ============================================================
  const [mrId, setMrId] = useState("");
  const [companyCode, setCompanyCode] = useState("");

  // ============================================================
  // NORMAL USER LOGIN
  // ============================================================
  const [email, setEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginEmailTouched, setLoginEmailTouched] = useState(false);

  // ============================================================
  // REGISTRATION
  // ============================================================
  const [registerForm, setRegisterForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [touched, setTouched] = useState({});





  // ============================================================
  // PASSWORD VISIBILITY
  // ============================================================
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [showResetPassword, setShowResetPassword] = useState(false);
const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  // ============================================================
  // REGISTRATION OTP
  // One hidden input holds the code (native autofill, paste and backspace);
  // the six boxes only display it.
  // ============================================================
  const [otp, setOtp] = useState("");
  const [otpFocused, setOtpFocused] = useState(false);
  const [otpError, setOtpError] = useState(false);
  const clearOtp = () => {
    setOtp("");
    setOtpError(false);
  };

  const [registrationEmail, setRegistrationEmail] = useState("");

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [resendTimer, setResendTimer] = useState(0);



  const rootRef = useRef(null);
  const messageRef = useRef(null);
  const otpInputRef = useRef(null);
  const verifyingRef = useRef(false);
  const redirectTimerRef = useRef(null);


  useEffect(() => {
  let listener;

  const setupDeepLink = async () => {
    // App opened from a completely closed state
    const launchUrl = await App.getLaunchUrl();

    if (launchUrl?.url) {
      handleDeepLink(launchUrl.url);
    }

    // App opened while already running/backgrounded
    listener = await App.addListener("appUrlOpen", ({ url }) => {
      handleDeepLink(url);
    });
  };

  setupDeepLink();

  return () => {
    listener?.remove();
  };
}, []);


const handleForgotPassword = async () => {
  const cleanEmail = forgotEmail.trim().toLowerCase();

  clearMessages();

  if (!cleanEmail) {
    setError("Please enter your email.");
    return;
  }

  if (!EMAIL_REGEX.test(cleanEmail)) {
    setError("Please enter a valid email address.");
    return;
  }

  try {
    setLoading(true);

    const response = await fetch(
      `${API_URL}/api/mr/forgot-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message ||
          "Unable to process password reset request."
      );
    }

    setSuccessMessage(
      "If an account exists with this email, a password reset link has been sent."
    );
  } catch (err) {
    console.error("[FORGOT PASSWORD] Error:", err);

    setError(
      err.message ||
        "Unable to process password reset request."
    );
  } finally {
    setLoading(false);
  }
};


const handleResetPassword = async () => {
  clearMessages();

  if (!resetToken) {
    setError("This password reset link is invalid or expired.");
    return;
  }

  if (!newPassword || !confirmPassword) {
    setError("Please enter both passwords.");
    return;
  }

  if (newPassword.length < 6) {
    setError("Password must be at least 6 characters.");
    return;
  }

  if (newPassword !== confirmPassword) {
    setError("Passwords do not match.");
    return;
  }

  try {
    setLoading(true);

    const response = await fetch(
      `${API_URL}/api/mr/reset-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token: resetToken,
          newPassword,
          confirmPassword,
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to reset password."
      );
    }

    setSuccessMessage(
      "Your password has been reset successfully. You can now sign in."
    );

    setNewPassword("");
    setConfirmPassword("");
    setResetToken("");

    setTimeout(() => {
      setScreen("login");
      setSuccessMessage("");
    }, 1600);
  } catch (error) {
    console.error("[RESET PASSWORD] Error:", error);

    setError(
      error.message || "Unable to reset password."
    );
  } finally {
    setLoading(false);
  }
};


useEffect(() => {
  const getDeviceType = async () => {
    try {
      const info = await Device.getInfo();

      if (info.platform === "ios") {
        const model = (info.model || "").toLowerCase();

        if (model.includes("ipad")) {
          setDeviceType("Display");
        } else {
          setDeviceType("Scanner");
        }
      }
    } catch (error) {
      console.error("[DEVICE] Failed to detect device:", error);
    }
  };

  getDeviceType();
}, []);

const handleDeepLink = (url) => {
  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.pathname !== "/reset-password") {
      return;
    }

    const token = parsedUrl.searchParams.get("token");

    if (!token) {
      console.warn("Reset password link has no token");
      return;
    }

    // Clear the Forgot Password success state
    // before opening the Reset Password screen.
    setError("");
    setSuccessMessage("");

    setResetToken(token);
    setScreen("resetPassword");
  } catch (error) {
    console.error("Deep link error:", error);
  }
};

  // ============================================================
  // RESEND TIMER
  // ============================================================
  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setInterval(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [resendTimer]);

  // Clear any pending redirect on unmount
  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    const showListener = Keyboard.addListener("keyboardWillShow", (info) => {
      console.log("[KEYBOARD] show", info.keyboardHeight);
      root.style.setProperty("--kb", `${info.keyboardHeight}px`);

      setTimeout(() => {
        const el = document.activeElement;
        if (el?.tagName === "INPUT") {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }, 300);
    });

    const hideListener = Keyboard.addListener("keyboardWillHide", () => {
      console.log("[KEYBOARD] hide");
      root.style.setProperty("--kb", "0px");
    });

    return () => {
      root.style.setProperty("--kb", "0px");
      showListener.then((l) => l.remove());
      hideListener.then((l) => l.remove());
    };
  }, []);





  // Make sure errors / success messages are actually visible
  useEffect(() => {
    if ((error || successMessage) && messageRef.current) {
      messageRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [error, successMessage]);

  // Keep a focused field visible when moving between inputs while the
  // keyboard is already open.
  const handleCardFocus = (e) => {
    const el = e.target;

    if (
      el?.tagName !== "INPUT" ||
      !window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }

    setTimeout(() => {
      if (document.activeElement === el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }, 350);
  };

  // ============================================================
  // DERIVED VALUES (frontend-only validation)
  // ============================================================
  const passwordStrength = getPasswordStrength(registerForm.password);

  const passwordRequirements = getPasswordRequirements(registerForm.password);

  const registerErrors = {
    firstName: !registerForm.firstName.trim() ? "Enter your first name" : "",
    lastName: !registerForm.lastName.trim() ? "Enter your last name" : "",
    email: !registerForm.email.trim()
      ? "Enter your email"
      : !EMAIL_REGEX.test(registerForm.email.trim())
      ? "Please enter a valid email"
      : "",
    password: !registerForm.password
      ? "Enter a password"
      : registerForm.password.length < 6
      ? "Use at least 6 characters"
      : "",
    confirmPassword: !registerForm.confirmPassword
      ? "Confirm your password"
      : registerForm.password !== registerForm.confirmPassword
      ? "Passwords don't match"
      : "",
  };

  const showErr = (name) => touched[name] && registerErrors[name];

  const nameError = showErr("firstName") || showErr("lastName");

  const passwordsMatch =
    !!registerForm.confirmPassword &&
    registerForm.password === registerForm.confirmPassword;

  const loginEmailInvalid =
    loginEmailTouched && !!email.trim() && !EMAIL_REGEX.test(email.trim());

  // ============================================================
  // COMMON HELPERS
  // ============================================================
  const clearMessages = () => {
    setError("");
    setSuccessMessage("");
  };

  const navigate = (next) => {
    setDir(SCREEN_ORDER[next] >= SCREEN_ORDER[screen] ? "forward" : "back");

    // Never keep passwords revealed across screens
    setShowLoginPassword(false);
    setShowRegisterPassword(false);
    setShowConfirmPassword(false);

    setScreen(next);
  };

  const goToLogin = () => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    navigate("login");

    clearOtp();
    setRegistrationEmail("");
    setResendTimer(0);

    clearMessages();
  };

  const goToRegister = () => {
    navigate("register");

    clearMessages();
  };

  // Back from the OTP screen to the register form
  const changeEmail = () => {
    navigate("register");
    clearOtp();
    clearMessages();
    setResendTimer(0);
  };

  // Called after the "Email verified" success state
  const finishVerification = (verifiedEmail) => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    setEmail(verifiedEmail);
    setLoginPassword("");
    setLoginEmailTouched(false);

    // Don't keep the registration password around
    setRegisterForm({
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
    setTouched({});

    setDir("forward");
    setScreen("login");

    setSuccessMessage("Email verified successfully. Please sign in.");
  };

  // Asks the backend to send a fresh registration OTP to an existing,
  // not-yet-verified account.
  const requestRegistrationOtp = async (targetEmail) => {
    const response = await fetch(`${API_URL}/api/mr/resend-registration-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: targetEmail }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Failed to send OTP.");
    }
  };

  // ============================================================
  // NORMAL USER LOGIN
  // ============================================================
  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();

    clearMessages();

    if (!cleanEmail) {
      setError("Please enter your email.");
      return;
    }

    if (!loginPassword) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/api/mr/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: loginPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        // Account exists but the email isn't verified yet:
        // go to the OTP screen and send a fresh code
        if (response.status === 403 && /verify/i.test(data.message || "")) {
          setRegistrationEmail(cleanEmail);
          clearOtp();
          clearMessages();
          navigate("registerOtp");

          try {
            await requestRegistrationOtp(cleanEmail);
            setResendTimer(60);
            setSuccessMessage("Please verify your email. We sent you a new OTP.");
            setTimeout(() => otpInputRef.current?.focus(), 350);
          } catch (otpErr) {
            setError(otpErr.message || "Failed to send OTP.");
          }

          return;
        }

        throw new Error(data.message || "Login failed.");
      }

      console.log("[LOGIN] Token received:", !!data.token);
      console.log("[LOGIN] User:", data.user);

      // ----------------------------------------------------------
      // KEEP YOUR EXISTING AUTH STORAGE CONVENTION
      // ----------------------------------------------------------
      await saveTokens(data.token);

      if (data.role) {
        localStorage.setItem("role", data.role);
      }

      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
      }

      // Existing app expects this.
      localStorage.setItem("isLoggedIn", "true");

      onLogin();
    } catch (err) {
      console.error("[LOGIN] Error:", err);

      setError(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // REGISTRATION FORM CHANGE
  // ============================================================
  const handleRegisterChange = (e) => {
    const { name, value } = e.target;

    setRegisterForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRegisterBlur = (e) => {
    const { name } = e.target;

    setTouched((prev) => ({
      ...prev,
      [name]: true,
    }));
  };

  // ============================================================
  // REGISTER
  // ============================================================
  const handleRegister = async () => {
    const firstName = registerForm.firstName.trim();
    const lastName = registerForm.lastName.trim();
    const cleanEmail = registerForm.email.trim().toLowerCase();

    clearMessages();

    // Reveal all inline errors at once
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (Object.values(registerErrors).some(Boolean)) {
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/api/mr/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email: cleanEmail,
          password: registerForm.password,
          confirmPassword: registerForm.confirmPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error("This email is already registered. Please log in.");
        }

        throw new Error(data.message || "Registration failed.");
      }

      console.log("[REGISTER] Registration successful:", data);

      // Backend has sent the OTP.
      setRegistrationEmail(cleanEmail);
      clearOtp();
      setResendTimer(60);

      clearMessages();

      setSuccessMessage("OTP sent to your email.");

      navigate("registerOtp");

      // Wait for the slide-in to finish before focusing
      setTimeout(() => {
        otpInputRef.current?.focus();
      }, 450);
    } catch (err) {
      console.error("[REGISTER] Error:", err);

      setError(err.message || "Failed to create account.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // VERIFY REGISTRATION OTP
  // ============================================================
  const handleVerifyRegistrationOtp = async (codeOverride) => {
    if (verifyingRef.current) return;

    const code = (codeOverride ?? otp).trim();

    clearMessages();

    if (code.length !== OTP_LENGTH) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    try {
      verifyingRef.current = true;
      setLoading(true);

      const response = await fetch(
        `${API_URL}/api/mr/verify-registration-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: registrationEmail,
            otp: code,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

      console.log("[REGISTER] Email verified successfully");

      clearOtp();
      clearMessages();

      // Show the dedicated success state, then go to login.
      navigate("verified");

      const verifiedEmail = registrationEmail;

      redirectTimerRef.current = setTimeout(() => {
        finishVerification(verifiedEmail);
      }, VERIFIED_REDIRECT_MS);
    } catch (err) {
      console.error("[REGISTER OTP] Error:", err);

      setError(err.message || "Invalid or expired OTP.");

      // Wrong code: shake, reset the boxes and let the user retype right away
      clearOtp();
      setOtpError(true);
      setTimeout(() => {
        otpInputRef.current?.focus();
      }, 50);
    } finally {
      setLoading(false);
      verifyingRef.current = false;
    }
  };

  // ============================================================
  // RESEND REGISTRATION OTP
  // ============================================================
  const handleResendRegistrationOtp = async () => {
    if (resendTimer > 0 || loading) return;

    clearMessages();

    try {
      setLoading(true);

      await requestRegistrationOtp(registrationEmail.trim().toLowerCase());

      setResendTimer(60);
      clearOtp();

      setSuccessMessage("A new OTP has been sent.");

      setTimeout(() => {
        otpInputRef.current?.focus();
      }, 100);
    } catch (err) {
      console.error("[REGISTER OTP] Resend error:", err);

      setError(err.message || "Failed to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // OLD MR LOGIN - KEEP FOR BACKWARD COMPATIBILITY
  // ============================================================
  const handleSendOtp = async () => {
    const cleanMrId = mrId.trim();
    const cleanCompanyCode = companyCode.trim();

    try {
      setLoading(true);
      clearMessages();

      if (!cleanMrId) {
        setError("Please enter your MR ID.");
        return;
      }

      if (!cleanCompanyCode) {
        setError("Please enter your company code.");
        return;
      }

      const data = await sendOtp(cleanMrId, cleanCompanyCode);

      console.log("[LEGACY MR LOGIN] OTP sent:", data);

      // This legacy flow is intentionally
      // not used by the new normal-user UI.
    } catch (err) {
      setError(err.message || "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // OTP INPUT
  // ============================================================
  const handleOtpInput = (e) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);

    setOtp(value);
    if (otpError) setOtpError(false);

    if (value.length === OTP_LENGTH) {
      handleVerifyRegistrationOtp(value);
    }
  };

  const handleOtpKeyDown = (e) => {
    if (e.key === "Enter" && otp.length === OTP_LENGTH) {
      handleVerifyRegistrationOtp();
    }
  };

  // The caret always sits after the last digit
  const keepOtpCaretAtEnd = (e) => {
    const input = e.target;

    requestAnimationFrame(() => {
      const end = input.value.length;
      input.setSelectionRange(end, end);
    });
  };

  // ============================================================
  // SHARED OTP UI
  // ============================================================
  const renderOtpBoxes = () => (
    <div className="relative" aria-busy={loading}>
      <div
        aria-hidden="true"
        className={`auth-otp-grid transition-opacity duration-200 ${
          otpError ? "auth-shake" : ""
        } ${loading ? "opacity-70" : ""}`}
      >
        {Array.from({ length: OTP_LENGTH }).map((_, index) => {
          const digit = otp[index] || "";

          // The box that will receive the next digit
          const active =
            otpFocused &&
            !loading &&
            !otpError &&
            index === Math.min(otp.length, OTP_LENGTH - 1);

          return (
            <div
              key={index}
              className={`otp-box ${
                otpError
                  ? "otp-box-error"
                  : active
                  ? "otp-box-active"
                  : digit
                  ? "otp-box-filled"
                  : ""
              }`}
            >
              {digit}
              {active && !digit && <span className="auth-caret" />}
            </div>
          );
        })}
      </div>

      <input
        ref={otpInputRef}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        aria-label="6-digit verification code"
        value={otp}
        // readOnly (not disabled) while verifying so the keyboard stays open
        readOnly={loading}
        onChange={handleOtpInput}
        onKeyDown={handleOtpKeyDown}
        onFocus={(e) => {
          setOtpFocused(true);
          keepOtpCaretAtEnd(e);
        }}
        onBlur={() => setOtpFocused(false)}
        onClick={keepOtpCaretAtEnd}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-[16px] text-transparent caret-transparent opacity-0 outline-none"
      />
    </div>
  );

  // ============================================================
  // MESSAGES (rendered inside each screen, above the main button,
  // because login / register / OTP are full-screen layers)
  // ============================================================
  const renderMessages = () => (
    <div ref={messageRef} className="scroll-mb-4">
      {error && (
        <div
          role="alert"
          className="mt-4 flex w-full items-start gap-2.5 rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-sm text-red-600"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" />

          <span className="min-w-0 break-words leading-5">{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mt-4 flex w-full items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-600"
        >
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" />

          <span className="min-w-0 break-words leading-5">{successMessage}</span>
        </div>
      )}
    </div>
  );

  // ============================================================
  // PAGE
  // ============================================================
  return (
    <div
  ref={rootRef}
  className="auth-root"
  data-screen={screen}
>
      <style>{authCss}</style>

      <div className="auth-inner">
        <div className="auth-center">
          <div className="auth-wrap">
            {/* Only the "verified" screen uses the card header logo.
                Login, register and OTP are full-screen layers. */}
            {/* EMAIL VERIFIED SCREEN */}
{screen === "verified" && (
  <AuthTransition key="verified" direction={dir}>
    <div className="verified-screen">
      <div className="verified-content" aria-live="polite">
        <img src={logo} alt="ActiVA" className="verified-logo" />

        <div className="auth-pop flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60 mt-8">
          <Check size={32} strokeWidth={2.5} />
        </div>

        <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-slate-900">
          Email verified
        </h1>

        <p className="mt-2 text-sm leading-5 text-slate-500">
          Your account is ready. Taking you to sign in...
        </p>

        <div className="mt-6 h-1 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="auth-bar h-full rounded-full bg-emerald-500" />
        </div>

        <button
          type="button"
          onClick={() => finishVerification(registrationEmail)}
          className="mt-2 min-h-11 px-3 text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700"
        >
          Sign in now
        </button>
      </div>
    </div>
  </AuthTransition>
)}

            {/* ================================================= */}
            {/* TRANSITION SHELL (now owns the card styling)      */}
            {/* ------------------------------------------------- */}
            {/* NOTE: The card padding / border / shadow were     */}
            {/* removed as instructed. CSS pass will restore them */}
            {/* via `.auth-transition-shell`.                     */}
            {/* ================================================= */}
            <div onFocus={handleCardFocus} className="auth-transition-shell">
              <AnimatePresence initial={false} mode="sync">
                {/* LOGIN SCREEN */}
                {screen === "login" && (
                  <AuthTransition key="login" direction={dir}>
                    <div aria-busy={loading}>
                      <div className="login-screen">
                        <div className="login-bg" aria-hidden="true" />

                        <div className="login-content">
                          <div className="login-brand">
  <img src={logo} alt="ActiVA" className="login-logo" />

  <div className="login-scanner">
    {deviceType === "Display" ? "Display" : "Scanner"}
  </div>
</div>

                          <div className="login-heading">


  <p className="login-info-pill">
    Sign in to continue with <strong>ActiVA</strong>
  </p>
</div>

                          <div className="login-form">
                            <div className="login-input-group">
                              <div
                                className={`login-field ${
                                  loginEmailInvalid ? "login-field-invalid" : ""
                                }`}
                              >
                                <Mail className="login-field-icon" size={22} strokeWidth={1.7} />
                                <span className="login-field-divider" />
                                <input
                                  id="login-email"
                                  type="email"
                                  autoComplete="email"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  enterKeyHint="next"
                                  placeholder="Email address"
                                  value={email}
                                  aria-invalid={loginEmailInvalid}
                                  onChange={(e) => setEmail(e.target.value)}
                                  onBlur={() => setLoginEmailTouched(true)}
                                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                                />
                              </div>
                              {loginEmailInvalid && (
                                <FieldError>Please enter a valid email address.</FieldError>
                              )}
                            </div>

                            <div className="login-input-group">
                              <div className="login-field">
                                <LockKeyhole className="login-field-icon" size={22} strokeWidth={1.7} />
                                <span className="login-field-divider" />
                                <input
                                  id="login-password"
                                  type={showLoginPassword ? "text" : "password"}
                                  autoComplete="current-password"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  enterKeyHint="done"
                                  placeholder="Password"
                                  value={loginPassword}
                                  onChange={(e) => setLoginPassword(e.target.value)}
                                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                                />
                                <button
                                  type="button"
                                  className="login-password-toggle"
                                  onClick={() => setShowLoginPassword((v) => !v)}
                                  onMouseDown={(e) => e.preventDefault()}
                                  aria-label={showLoginPassword ? "Hide password" : "Show password"}
                                >
                                  {showLoginPassword ? (
                                    <Eye size={22} strokeWidth={1.7} />
                                  ) : (
                                    <EyeOff size={22} strokeWidth={1.7} />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="login-forgot-wrapper">
  <button
    type="button"
    className="login-forgot"
    onClick={() => {
      clearMessages();
      setForgotEmail(email);
      navigate("forgotPassword");
    }}
  >
    Forgot Password?
  </button>
</div>

                            {renderMessages()}

                            <button
                              type="button"
                              className="login-button"
                              onClick={handleLogin}
                              disabled={loading}
                            >
                              {loading ? (
                                <>
                                  <span className="login-spinner" />
                                  Signing in...
                                </>
                              ) : (
                                <>
                                  <span>Login</span>
                                  <ArrowRight size={24} strokeWidth={1.8} />
                                </>
                              )}
                            </button>

                            <div className="login-create-account">
                              <span>Don’t have an account?</span>
                              <button type="button" onClick={goToRegister}>
                                Create Account
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </AuthTransition>
                )}

{screen === "forgotPassword" && (
  <AuthTransition key="forgotPassword" direction={dir}>
    <div
      className="forgot-password-screen"
      aria-busy={loading}
    >
      <div className="forgot-password-content">

        <button
          type="button"
          className="forgot-password-back"
          onClick={goToLogin}
          aria-label="Back to login"
        >
          <ArrowLeft size={20} strokeWidth={1.8} />
        </button>

        <div className="forgot-password-header">
          <h1>Forgot password?</h1>

          <p>
            Enter your email and we'll send you a secure
            link to reset your password.
          </p>
        </div>

        <div className="forgot-password-form">

          <RegField
            icon={Mail}
            name="forgotEmail"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            placeholder="Email address"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleForgotPassword();
              }
            }}
          />

          {renderMessages()}

          <button
            type="button"
            className="forgot-password-button"
            onClick={handleForgotPassword}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <>
                <span className="reg-spinner" />
                <span>Sending link...</span>
              </>
            ) : (
              <>
                <span>Send reset link</span>
                <ArrowRight size={20} strokeWidth={1.9} />
              </>
            )}
          </button>

        </div>

        <div className="forgot-password-footer">
          <span>Remember your password?</span>

          <button
            type="button"
            onClick={goToLogin}
          >
            Sign in
          </button>
        </div>

      </div>
    </div>
  </AuthTransition>
)}



{screen === "resetPassword" && (
  <AuthTransition key="resetPassword" direction={dir}>
    <div aria-busy={loading}>
      <div className="reg-screen">
        <div className="reg-content">

          {/* Back */}
          <button
            type="button"
            className="reg-back"
            onClick={goToLogin}
            aria-label="Back to login"
          >
            <ArrowLeft size={22} strokeWidth={1.8} />
          </button>

          {/* Header */}
          <h1 className="reg-title">
            Create new password
          </h1>

          <p className="reg-subtitle">
            Set a new password for your ActiVA account.
          </p>

          {/* Form */}
          <div className="reg-form reset-password-form">

            {/* New password */}
            <div className="reg-group reset-password-field-group">

              <RegField
                icon={LockKeyhole}
                name="newPassword"
                type="password"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                placeholder="New password"
                value={newPassword}
                show={showResetPassword}
                onToggle={() =>
                  setShowResetPassword((prev) => !prev)
                }
                onChange={(e) =>
                  setNewPassword(e.target.value)
                }
              />

              {newPassword && (
                <div className="reset-password-strength">

                  <div className="reset-password-strength-bars">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span
                        key={i}
                        className={
                          i <= getPasswordStrength(newPassword).score
                            ? "active"
                            : ""
                        }
                        style={
                          i <= getPasswordStrength(newPassword).score
                            ? {
                                backgroundColor:
                                  getPasswordStrength(newPassword).color,
                              }
                            : undefined
                        }
                      />
                    ))}
                  </div>

                  <span
                    className={`reset-password-strength-label ${
                      getPasswordStrength(newPassword).text
                    }`}
                  >
                    {getPasswordStrength(newPassword).label}
                  </span>

                </div>
              )}

            </div>

            {/* Confirm password */}
            <div className="reg-group reset-password-field-group">

              <RegField
                icon={LockKeyhole}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Confirm password"
                value={confirmPassword}
                show={showResetConfirmPassword}
                onToggle={() =>
                  setShowResetConfirmPassword((prev) => !prev)
                }
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleResetPassword();
                  }
                }}
              />

              {confirmPassword && (
                <div
                  className={
                    newPassword === confirmPassword
                      ? "reset-password-match success"
                      : "reset-password-match error"
                  }
                >
                  {newPassword === confirmPassword ? (
                    <>
                      <CheckCircle2
                        size={14}
                        strokeWidth={2.2}
                      />
                      <span>Passwords match</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle
                        size={14}
                        strokeWidth={2.2}
                      />
                      <span>Passwords don't match</span>
                    </>
                  )}
                </div>
              )}

            </div>

            {renderMessages()}

            {/* Reset button */}
            <button
              type="button"
              className="reg-button reset-password-button"
              onClick={handleResetPassword}
              disabled={
                loading ||
                !newPassword ||
                !confirmPassword ||
                newPassword !== confirmPassword
              }
              aria-busy={loading}
            >
              {loading ? (
                <>
                  <span className="reg-spinner" />
                  <span>Updating password...</span>
                </>
              ) : (
                <>
                  <span>Reset Password</span>
                  
                </>
              )}
            </button>

          </div>

        </div>
      </div>
    </div>
  </AuthTransition>
)}
                {/* REGISTER SCREEN */}
                {screen === "register" && (
                  <AuthTransition key="register" direction={dir}>
                    <div aria-busy={loading}>
                      <div className="reg-screen">
                        <div className="reg-content">
                          <button
                            type="button"
                            className="reg-back"
                            onClick={goToLogin}
                            aria-label="Back to login"
                          >
                            <ArrowLeft size={22} strokeWidth={1.8} />
                          </button>

                          <h1 className="reg-title">Create account</h1>
                          <p className="reg-subtitle">Fill in your details to get started</p>

                          <StepIndicator step={1} className="reg-steps" />

                          <div className="reg-form">
                            <div className="reg-name-grid">
                              <RegField
                                name="firstName"
                                type="text"
                                autoComplete="given-name"
                                autoCapitalize="words"
                                enterKeyHint="next"
                                placeholder="First name"
                                value={registerForm.firstName}
                                invalid={!!showErr("firstName")}
                                onChange={handleRegisterChange}
                                onBlur={handleRegisterBlur}
                              />
                              <RegField
                                name="lastName"
                                type="text"
                                autoComplete="family-name"
                                autoCapitalize="words"
                                enterKeyHint="next"
                                placeholder="Last name"
                                value={registerForm.lastName}
                                invalid={!!showErr("lastName")}
                                onChange={handleRegisterChange}
                                onBlur={handleRegisterBlur}
                              />
                            </div>
                            {nameError && <FieldError>{nameError}</FieldError>}

                            <div className="reg-group">
                              <RegField
                                name="email"
                                type="email"
                                autoComplete="email"
                                autoCapitalize="none"
                                enterKeyHint="next"
                                placeholder="Email address"
                                value={registerForm.email}
                                invalid={!!showErr("email")}
                                onChange={handleRegisterChange}
                                onBlur={handleRegisterBlur}
                              />
                              {showErr("email") && (
                                <FieldError>{registerErrors.email}</FieldError>
                              )}
                            </div>

                            <div className="reg-group">
                              <RegField
                                name="password"
                                autoComplete="new-password"
                                autoCapitalize="none"
                                enterKeyHint="next"
                                placeholder="Password"
                                value={registerForm.password}
                                invalid={!!showErr("password")}
                                show={showRegisterPassword}
                                onToggle={() => setShowRegisterPassword((p) => !p)}
                                onChange={handleRegisterChange}
                                onBlur={handleRegisterBlur}
                              />
                              {showErr("password") && (
                                <FieldError>{registerErrors.password}</FieldError>
                              )}

                              {registerForm.password && (
                                <div className="reg-strength">
                                  <div
                                    className="reg-strength-bars"
                                    role="progressbar"
                                    aria-label="Password strength"
                                    aria-valuemin={0}
                                    aria-valuemax={5}
                                    aria-valuenow={passwordStrength.score}
                                  >
                                    {[1, 2, 3, 4, 5].map((i) => (
                                      <span
                                        key={i}
                                        style={
                                          i <= passwordStrength.score
                                            ? { backgroundColor: passwordStrength.color }
                                            : undefined
                                        }
                                      />
                                    ))}
                                  </div>

                                  <p className="reg-strength-hint">
                                    <span className={passwordStrength.text}>
                                      {passwordStrength.label}
                                    </span>
                                    {(() => {
                                      const next = passwordRequirements.find((r) => !r.met);
                                      return next ? <> · Add {next.label.toLowerCase()}</> : null;
                                    })()}
                                  </p>
                                </div>
                              )}
                            </div>

                            <div className="reg-group">
                              <RegField
                                name="confirmPassword"
                                autoComplete="new-password"
                                autoCapitalize="none"
                                enterKeyHint="go"
                                placeholder="Confirm password"
                                value={registerForm.confirmPassword}
                                invalid={!!showErr("confirmPassword")}
                                show={showConfirmPassword}
                                onToggle={() => setShowConfirmPassword((p) => !p)}
                                onChange={handleRegisterChange}
                                onBlur={handleRegisterBlur}
                                onKeyDown={(e) => e.key === "Enter" && handleRegister()}
                              />
                              {showErr("confirmPassword") ? (
                                <FieldError>{registerErrors.confirmPassword}</FieldError>
                              ) : (
                                passwordsMatch && <FieldSuccess>Passwords match</FieldSuccess>
                              )}
                            </div>

                            {renderMessages()}

                            <button
                              type="button"
                              className="reg-button"
                              onClick={handleRegister}
                              disabled={
                                loading ||
                                !registerForm.firstName.trim() ||
                                !registerForm.lastName.trim() ||
                                !registerForm.email.trim() ||
                                !registerForm.password ||
                                !registerForm.confirmPassword
                              }
                              aria-busy={loading}
                            >
                              {loading ? (
                                <>
                                  <span className="reg-spinner" />
                                  <span>Creating account...</span>
                                </>
                              ) : (
                                <>
                                  <span>Create account</span>
                                  <ArrowRight size={20} strokeWidth={2} />
                                </>
                              )}
                            </button>

                            <div className="reg-signin">
                              <span>Already have an account?</span>
                              <button type="button" onClick={goToLogin}>
                                Sign in
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </AuthTransition>
                )}

                {/* REGISTRATION OTP SCREEN */}
                {screen === "registerOtp" && (
                  <AuthTransition key="registerOtp" direction={dir}>
                    <div aria-busy={loading}>
                      <div className="reg-screen">
                        <div className="reg-content">
                          <button
                            type="button"
                            className="reg-back"
                            onClick={changeEmail}
                            aria-label="Change email"
                          >
                            <ArrowLeft size={22} strokeWidth={1.8} />
                          </button>

                          <h1 className="reg-title">Verify your email</h1>
                          <p className="reg-subtitle">
                            We sent a 6-digit code to
                            <strong className="otp-email">
                              {maskEmail(registrationEmail)}
                            </strong>
                          </p>

                          <StepIndicator step={2} className="reg-steps" />

                          <div className="otp-wrap">{renderOtpBoxes()}</div>

                          <div className="otp-resend">
                            <span>Didn't receive it?</span>
                            <button
                              type="button"
                              disabled={resendTimer > 0 || loading}
                              onClick={handleResendRegistrationOtp}
                            >
                              {resendTimer > 0
                                ? `Resend in ${formatTimer(resendTimer)}`
                                : "Resend code"}
                            </button>
                          </div>

                          {renderMessages()}

                          <button
                            type="button"
                            className="reg-button"
                            onClick={() => handleVerifyRegistrationOtp()}
                            disabled={loading || otp.length !== OTP_LENGTH}
                            aria-busy={loading}
                          >
                            {loading ? (
                              <>
                                <span className="reg-spinner" />
                                <span>Verifying...</span>
                              </>
                            ) : (
                              <>
                                <span>Verify email</span>
                                <ArrowRight size={20} strokeWidth={2} />
                              </>
                            )}
                          </button>

                          <p className="otp-note">Never share your code with anyone.</p>

                          <div className="reg-signin">
                            <button type="button" onClick={changeEmail}>
                              Change email
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </AuthTransition>
                )}
              </AnimatePresence>
            </div>

            {/* ================================================= */}
            {/* EMAIL VERIFIED (SUCCESS STATE) - outside transition */}
            {/* ================================================= */}
            {/* EMAIL VERIFIED - full-screen overlay, independent of the slide layers */}
{screen === "verified" && (
  <div className="verified-overlay" aria-live="polite">
    <div className="verified-content">
      <img src={logo} alt="ActiVA" className="verified-logo" />

      <div className="auth-pop mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
        <Check size={32} strokeWidth={2.5} />
      </div>

      <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-slate-900">
        Email verified
      </h1>

      <p className="mt-2 text-sm leading-5 text-slate-500">
        Your account is ready. Taking you to sign in...
      </p>

      <div className="mt-6 h-1 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="auth-bar h-full rounded-full bg-emerald-500" />
      </div>

      <button
        type="button"
        onClick={() => finishVerification(registrationEmail)}
        className="mt-2 min-h-11 px-3 text-sm font-semibold text-blue-600"
      >
        Sign in now
      </button>
    </div>
  </div>
)}
          </div>
        </div>
      </div>
    </div>
  );
}