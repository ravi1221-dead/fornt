import React, { useEffect, useCallback, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { webSocketManager } from "./WebSocketManager";
import { TokenManager } from "./TokenManager";
import { AppState, View, Text } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
// import webSocketService from './WebSocketService';

const Stack = createStackNavigator();

const App = () => {
  // ADD THESE MISSING STATE VARIABLES
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [isUserLoggedIn, setIsUserLoggedIn] = useState(false);
  const [userType, setUserType] = useState(null);
  const [userId, setUserId] = useState(null);
  // Check authentication status when app loads
  const checkAuthStatus = useCallback(async () => {
    try {
      console.log("🔍 Checking authentication status...");

      // Check if user data and token exist
      const userData = await AsyncStorage.getItem("userData");
      const token = await TokenManager.getToken();

      console.log(
        "🔍 Auth Check - userData exists:",
        !!userData,
        "token exists:",
        !!token
      );

      if (userData && token) {
        try {
          const parsedUserData = JSON.parse(userData);
          console.log("✅ Found valid session:", {
            userId: parsedUserData.id,
            username: parsedUserData.username,
            userType: parsedUserData.userType,
          });

          // Set user as logged in
          setIsUserLoggedIn(true);
          setUserType(parsedUserData.userType);
          setUserId(parsedUserData.id);

          // Reconnect WebSocket (don't block app startup)
          setTimeout(() => {
            console.log("🔌 Reconnecting WebSocket...");
            webSocketManager
              .connect()
              .then((wsConnected) => {
                console.log(
                  wsConnected
                    ? "✅ WebSocket reconnected"
                    : "⚠️ WebSocket failed"
                );
              })
              .catch((wsError) => {
                console.error("❌ WebSocket reconnection error:", wsError);
              });
          }, 500);
        } catch (parseError) {
          console.error("❌ Error parsing user data:", parseError);
          // Clear corrupted data
          await AsyncStorage.removeItem("userData");
          await TokenManager.removeToken();
          setIsUserLoggedIn(false);
        }
      } else {
        console.log("❌ No valid session found");
        setIsUserLoggedIn(false);
      }
    } catch (error) {
      console.error("❌ Auth check error:", error);
      setIsUserLoggedIn(false);
    } finally {
      setIsAuthChecked(true);
    }
  }, []);

  // Run auth check when app starts
  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  // Handle app state changes (when app comes to foreground)
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (nextAppState === "active" && isAuthChecked) {
        console.log("🔄 App became active, rechecking auth...");
        checkAuthStatus();
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );
    return () => subscription?.remove();
  }, [isAuthChecked, checkAuthStatus]);

  // Show loading until auth check is complete
  if (!isAuthChecked) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#F8F8F8",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text>Loading...</Text>
      </View>
    );
  }

  // Determine initial route
  const getInitialRoute = () => {
    console.log(
      "🎯 Determining route - isLoggedIn:",
      isUserLoggedIn,
      "userType:",
      userType
    );
    if (isUserLoggedIn) {
      return userType === "confidant" ? "ConfidantChatBox" : "Home";
    }
    return "Login";
  };

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={getInitialRoute()}
        screenOptions={{
          headerShown: false,
        }}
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
        {/* <Stack.Screen name="WebSocketService" component={webSocketService} /> */}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
