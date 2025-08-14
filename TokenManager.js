import AsyncStorage from "@react-native-async-storage/async-storage";

export const TokenManager = {
  // Get token from AsyncStorage
  getToken: async () => {
    try {
      const token = await AsyncStorage.getItem("jwtToken");
      console.log("🔍 Retrieved token:", token ? "***TOKEN_EXISTS***" : "null");
      return token;
    } catch (error) {
      console.error("❌ Error getting token:", error);
      return null;
    }
  },

  // Store token
  setToken: async (token) => {
    try {
      if (!token) {
        console.warn("⚠️ Attempting to store empty token");
        return false;
      }
      await AsyncStorage.setItem("jwtToken", token);
      console.log("✅ Token stored successfully");
      return true;
    } catch (error) {
      console.error("❌ Error storing token:", error);
      return false;
    }
  },

  // Remove token (for logout)
  removeToken: async () => {
    try {
      await AsyncStorage.removeItem("jwtToken");
      //await AsyncStorage.removeItem("userData");
      console.log("✅ Token and user data removed successfully");
      return true;
    } catch (error) {
      console.error("❌ Error removing token:", error);
      return false;
    }
  },

  // Check if token exists
  hasToken: async () => {
    try {
      const token = await TokenManager.getToken();
      return token !== null && token !== undefined && token.trim() !== "";
    } catch (error) {
      console.error("❌ Error checking token existence:", error);
      return false;
    }
  },
  // Validate token format (basic check)
  isValidToken: (token) => {
    if (!token || typeof token !== "string") {
      return false;
    }

    // Basic JWT format check (header.payload.signature)
    const parts = token.split(".");
    return parts.length === 3;
  },

  // Clear all auth-related data
  clearAllAuthData: async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem("jwtToken"),
        AsyncStorage.removeItem("userData"),
      ]);
      console.log("✅ All auth data cleared successfully");
      return true;
    } catch (error) {
      console.error("❌ Error clearing all auth data:", error);
      return false;
    }
  },

  // Get user data from storage
  getUserData: async () => {
    try {
      const userDataString = await AsyncStorage.getItem("userData");
      if (userDataString) {
        const userData = JSON.parse(userDataString);
        console.log("✅ User data retrieved successfully");
        return userData;
      }
      console.log("ℹ️ No user data found");
      return null;
    } catch (error) {
      console.error("❌ Error getting user data:", error);
      return null;
    }
  },

  // Store user data
  setUserData: async (userData) => {
    try {
      if (!userData || typeof userData !== "object") {
        console.warn("⚠️ Invalid user data provided");
        return false;
      }

      await AsyncStorage.setItem("userData", JSON.stringify(userData));
      console.log("✅ User data stored successfully");
      return true;
    } catch (error) {
      console.error("❌ Error storing user data:", error);
      return false;
    }
  },

  // Check if user is fully authenticated (has both token and valid user data)
  isAuthenticated: async () => {
    try {
      const [token, userData] = await Promise.all([
        TokenManager.getToken(),
        TokenManager.getUserData(),
      ]);

      if (!token || !TokenManager.isValidToken(token)) {
        console.log("❌ Invalid or missing token");
        return false;
      }

      if (!userData || !userData.id || !userData.userType) {
        console.log("❌ Invalid or missing user data");
        return false;
      }

      console.log("✅ User is fully authenticated");
      return true;
    } catch (error) {
      console.error("❌ Error checking authentication:", error);
      return false;
    }
  },
};
