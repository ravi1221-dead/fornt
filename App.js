import React, { useEffect, useCallback, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TokenManager } from "./TokenManager";
import { webSocketManager } from "./WebSocketManager";
import { AppState, View, Text } from "react-native";
//import * as SplashScreen from "expo-splash-screen";
// Import screens
import LoginScreen from "./LoginScreen";
import SignUpScreen from "./SignUpScreen";
import HomePage from "./HomePage";
import SettingsScreen from "./SettingsScreen";
import ChatBox from "./ChatBox";
import ChatPage from "./ChatPage";
import ConfidantChatBox from "./ConfidantChatBox";
import ConfidantChatPage from "./ConfidantChatPage";
import ForgotPassword from "./ForgotPassword";
import VideoRecording from "./VideoRecording";
import AudioDebugger from "./AudioDebugger";
const Stack = createStackNavigator();

const App = () => {
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [isUserLoggedIn, setIsUserLoggedIn] = useState(false);
  const [userType, setUserType] = useState(null);
  const [userId, setUserId] = useState(null);

  // Check authentication status when app loads
  const checkAuthStatus = useCallback(async () => {
    try {
      console.log("🔍 Checking authentication status...");

      // Add a small delay to ensure AsyncStorage is ready
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Check if user data and token exist with error handling
      let userData = null;
      let token = null;

      try {
        userData = await AsyncStorage.getItem("userData");
        token = await TokenManager.getToken();
      } catch (storageError) {
        console.error("❌ Error accessing storage:", storageError);
        // If storage access fails, default to not logged in
        setIsUserLoggedIn(false);
        setIsAuthChecked(true);
        return;
      }

      if (userData && token) {
        try {
          const parsedUserData = JSON.parse(userData);
          console.log("✅ Found existing user session:", {
            userId: parsedUserData.id,
            username: parsedUserData.username,
            userType: parsedUserData.userType,
          });

          // Set user as logged in
          setIsUserLoggedIn(true);
          setUserType(parsedUserData.userType);
          setUserId(parsedUserData.id);

          // Reconnect WebSocket for existing session (don't block app startup)
          setTimeout(() => {
            try {
              console.log("🔌 Reconnecting WebSocket...");
              webSocketManager
                .connect()
                .then((wsConnected) => {
                  if (wsConnected) {
                    console.log("✅ WebSocket reconnected successfully");
                  } else {
                    console.warn("⚠️ WebSocket reconnection failed");
                  }
                })
                .catch((wsError) => {
                  console.error("❌ WebSocket reconnection error:", wsError);
                });
            } catch (wsError) {
              console.error("❌ WebSocket reconnection error:", wsError);
            }
          }, 1000); // Delay WebSocket connection to not block UI
        } catch (parseError) {
          console.error("❌ Error parsing user data:", parseError);
          // If user data is corrupted, clear it and set as not logged in
          try {
            await AsyncStorage.removeItem("userData");
            await TokenManager.removeToken();
          } catch (clearError) {
            console.error("Error clearing corrupted data:", clearError);
          }
          setIsUserLoggedIn(false);
        }
      } else {
        console.log("❌ No existing session found, user not logged in");
        setIsUserLoggedIn(false);
      }
    } catch (error) {
      console.error("❌ Critical error in auth check:", error);
      setIsUserLoggedIn(false);
    } finally {
      setIsAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    const initializeAuth = async () => {
      // Only run auth check once when app loads
      if (!isAuthChecked) {
        await checkAuthStatus();
      }
    };
    initializeAuth();
  }, [checkAuthStatus, isAuthChecked]);

  // Show simple loading until auth check is complete
  if (!isAuthChecked) {
    return <View style={{ flex: 1, backgroundColor: "#F8F8F8" }} />;
  }

  // Determine initial route based on auth status
  const getInitialRoute = () => {
    if (isUserLoggedIn) {
      if (userType === "confidant") {
        return "ConfidantChatBox";
      } else {
        return "Home";
      }
    }
    return "Login";
  };
  // const [isLoading, setIsLoading] = useState(true);
  // const [isLoggedIn, setIsLoggedIn] = useState(false);
  // const [userType, setUserType] = useState(null);

  // useEffect(() => {
  //   checkAuth();
  // }, []);

  // const checkAuth = async () => {
  //   try {
  //     const userData = await AsyncStorage.getItem("userData");
  //     if (userData) {
  //       const user = JSON.parse(userData);
  //       setIsLoggedIn(true);
  //       setUserType(user.userType);
  //     }
  //   } catch (error) {
  //     // Do nothing - just stay logged out
  //   }
  //   setIsLoading(false);
  // };

  // // if (isLoading) {
  // //   return <View style={{ flex: 1, backgroundColor: "#F8F8F8" }} />;
  // // }

  // const initialRoute = isLoggedIn
  //   ? userType === "confidant"
  //     ? "ConfidantChatBox"
  //     : "Home"
  //   : "Login";

  return (
    <NavigationContainer>
      <Stack.Navigator
        //initialRouteName={initialRoute}
        initialRouteName={getInitialRoute()}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Home" component={HomePage} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChatBox" component={ChatBox} />
        <Stack.Screen name="ChatPage" component={ChatPage} />
        <Stack.Screen name="ConfidantChatBox" component={ConfidantChatBox} />
        <Stack.Screen name="ConfidantChatPage" component={ConfidantChatPage} />
        <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
        <Stack.Screen name="VideoRecording" component={VideoRecording} />
        <Stack.Screen name="AudioDebugger" component={AudioDebugger} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
