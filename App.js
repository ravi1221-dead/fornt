import React, { useEffect, useCallback, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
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
//SplashScreen.preventAutoHideAsync();

const App = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Login"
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
        <Stack.Screen name="AudioDebugger" component={AudioDebugger} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
