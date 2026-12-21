const API_URL = import.meta.env.VITE_API_URL;

export const sendOtp = async (mrId, companyCode) => {
  console.log("========== SEND OTP ==========");
  console.log("[AUTH] API URL:", API_URL);
  console.log("[AUTH] Endpoint:", `${API_URL}/api/mr/send-otp`);
  console.log("[AUTH] MR ID:", mrId);
  console.log("[AUTH] Company Code:", companyCode);

  try {
    const response = await fetch(`${API_URL}/api/mr/send-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        mrId,
        companyCode,
      }),
    });

    console.log("[AUTH] Send OTP status:", response.status);
    console.log("[AUTH] Send OTP OK:", response.ok);

    const data = await response.json();

    console.log("[AUTH] Send OTP response:", data);

    if (!response.ok) {
  console.error("[AUTH] Send OTP failed:", data.message);
  throw new Error(data.message || "Failed to send OTP");
}

    console.log("[AUTH] OTP sent successfully");

    return data;
  } catch (error) {
    console.error("[AUTH] Send OTP error:", error);
    throw error;
  }
};

export const verifyOtp = async (mrId, otp, companyCode) => {
  console.log("========== VERIFY OTP ==========");
  console.log("[AUTH] API URL:", API_URL);
  console.log("[AUTH] Endpoint:", `${API_URL}/api/mr/verify-otp`);
  console.log("[AUTH] MR ID:", mrId);
  console.log("[AUTH] Company Code:", companyCode);
  console.log("[AUTH] OTP length:", otp?.length);

  try {
    const response = await fetch(`${API_URL}/api/mr/verify-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        mrId,
        otp,
        companyCode,
      }),
    });

    console.log("[AUTH] Verify OTP status:", response.status);
    console.log("[AUTH] Verify OTP OK:", response.ok);

    const data = await response.json();

    console.log("[AUTH] Verify OTP response:", data);

  if (!response.ok) {
  console.error("[AUTH] Verify OTP failed:", data.message);
  throw new Error(data.message || "OTP verification failed");
}

    console.log("[AUTH] OTP verified successfully");

    return data;
  } catch (error) {
    console.error("[AUTH] Verify OTP error:", error);
    throw error;
  }
};