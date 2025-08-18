// import React, { useEffect, useCallback, useState } from "react";
// import { NavigationContainer } from "@react-navigation/native";
// import { createStackNavigator } from "@react-navigation/stack";
// import { webSocketManager } from "./WebSocketManager";
// import { TokenManager } from "./TokenManager";
// import { AppState, View, Text } from "react-native";
// import AsyncStorage from "@react-native-async-storage/async-storage";

// // Import screens
// import LoginScreen from "./LoginScreen";
// import SignUpScreen from "./SignUpScreen";
// import HomePage from "./HomePage";
// import SettingsScreen from "./SettingsScreen";
// import ChatBox from "./ChatBox";
// import ChatPage from "./ChatPage";
// import ConfidantChatBox from "./ConfidantChatBox";
// import ConfidantChatPage from "./ConfidantChatPage";
// import ForgotPassword from "./ForgotPassword";
// import VideoRecording from "./VideoRecording";
// // import webSocketService from './WebSocketService';

// const Stack = createStackNavigator();

// const App = () => {
//   const [isLoading, setIsLoading] = useState(true);
//   const [isAuthenticated, setIsAuthenticated] = useState(false);
//   const [userType, setUserType] = useState(null);
//   const [userId, setUserId] = useState(null);

//   useEffect(() => {
//     checkAuthStatus();
//   }, []);

//   const checkAuthStatus = async () => {
//     try {
//       console.log("🔍 Checking authentication status...");

//       // Check if token exists
//       const token = await TokenManager.getToken();
//       console.log("🔍 Token exists:", token ? "YES" : "NO");

//       if (token) {
//         // Get user data
//         const userDataString = await AsyncStorage.getItem("userData");
//         console.log("🔍 User data exists:", userDataString ? "YES" : "NO");

//         if (userDataString) {
//           try {
//             const userData = JSON.parse(userDataString);
//             console.log("🔍 User data parsed successfully:", {
//               id: userData.id,
//               userType: userData.userType,
//               email: userData.email,
//             });

//             if (userData.id && userData.userType) {
//               setIsAuthenticated(true);
//               setUserType(userData.userType);
//               setUserId(userData.id);
//               console.log("✅ User is authenticated");
//             } else {
//               console.log("⚠️ Invalid user data, clearing storage");
//               await clearAuthData();
//             }
//           } catch (parseError) {
//             console.error("❌ Error parsing user data:", parseError);
//             await clearAuthData();
//           }
//         } else {
//           console.log("⚠️ No user data found, clearing token");
//           await clearAuthData();
//         }
//       } else {
//         console.log("ℹ️ No token found, user needs to login");
//       }
//     } catch (error) {
//       console.error("❌ Error checking auth status:", error);
//       await clearAuthData();
//     } finally {
//       setIsLoading(false);
//       console.log("🏁 Auth check completed");
//     }
//   };

//   const clearAuthData = async () => {
//     try {
//       await TokenManager.removeToken();
//       await AsyncStorage.removeItem("userData");
//       setIsAuthenticated(false);
//       setUserType(null);
//       setUserId(null);
//       console.log("🧹 Auth data cleared");
//     } catch (error) {
//       console.error("❌ Error clearing auth data:", error);
//     }
//   };

//   const getInitialRoute = () => {
//     if (!isAuthenticated) {
//       return "Login";
//     }

//     // Determine route based on user type
//     if (userType === "confidant") {
//       return "ConfidantChatBox";
//     } else {
//       return "Home";
//     }
//   };

//   const initialRoute = getInitialRoute();
//   console.log("🚀 App starting with initial route:", initialRoute);

//   return (
//     <NavigationContainer>
//       <Stack.Navigator
//         initialRouteName={initialRoute}
//         screenOptions={{
//           headerShown: false,
//         }}
//       >
//         <Stack.Screen name="Login" component={LoginScreen} />
//         <Stack.Screen name="SignUp" component={SignUpScreen} />
//         <Stack.Screen
//           name="Home"
//           component={HomePage}
//           initialParams={{ userId: userId }}
//         />
//         <Stack.Screen name="Settings" component={SettingsScreen} />
//         <Stack.Screen name="ChatBox" component={ChatBox} />
//         <Stack.Screen name="ChatPage" component={ChatPage} />
//         <Stack.Screen name="ConfidantChatBox" component={ConfidantChatBox} />
//         <Stack.Screen name="ConfidantChatPage" component={ConfidantChatPage} />
//         <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
//       </Stack.Navigator>
//     </NavigationContainer>
//   );
// };

// export default App;
// import React from "react";
// import { AuthProvider } from "./AuthProvider";
// import AppNavigator from "./AppNavigator";

// export default function App() {
//   return (
//     <AuthProvider>
//       <AppNavigator />
//     </AuthProvider>
//   );
// }
import React from "react";
import { AuthProvider } from "./AuthProvider";
import AppNavigator from "./AppNavigator";

export default function App() {
  console.log("[App] App component rendering...");
  return (
<<<<<<< HEAD
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
=======
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen
          name="Home"
          component={HomePage}
          initialParams={{ userId: userId }}
        />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChatBox" component={ChatBox} />
        <Stack.Screen name="ChatPage" component={ChatPage} />
        <Stack.Screen name="ConfidantChatBox" component={ConfidantChatBox} />
        <Stack.Screen name="ConfidantChatPage" component={ConfidantChatPage} />
        <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
        <Stack.Screen name="VideoRecording" component={VideoRecording} />
      </Stack.Navigator>
    </NavigationContainer>
>>>>>>> db6d290 (added video navigation stack in App.js)
  );
}
