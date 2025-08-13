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
      await AsyncStorage.setItem("jwtToken", token);
      console.log("✅ Token stored successfully");
    } catch (error) {
      console.error("❌ Error storing token:", error);
    }
  },

  // Remove token (for logout)
  removeToken: async () => {
    try {
      await AsyncStorage.removeItem("jwtToken");
      //await AsyncStorage.removeItem("userData");
      console.log("✅ Token and user data removed successfully");
    } catch (error) {
      console.error("❌ Error removing token:", error);
    }
  },

  // Check if token exists
  hasToken: async () => {
    const token = await TokenManager.getToken();
    return token !== null;
  },
};
