import { SecureStorage } from "@aparajita/capacitor-secure-storage";

const ACCESS_TOKEN = "accessToken";
const REFRESH_TOKEN = "refreshToken";

export const saveTokens = async (accessToken, refreshToken = null) => {
  await SecureStorage.set(ACCESS_TOKEN, accessToken);

  if (refreshToken) {
    await SecureStorage.set(REFRESH_TOKEN, refreshToken);
  }
};

export const getAccessToken = async () => {
  return await SecureStorage.get(ACCESS_TOKEN);
};

export const getRefreshToken = async () => {
  return await SecureStorage.get(REFRESH_TOKEN);
};

export const clearTokens = async () => {
  await SecureStorage.remove(ACCESS_TOKEN);
  await SecureStorage.remove(REFRESH_TOKEN);

  localStorage.removeItem("companyCode");
};