import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  SafeAreaView,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import { FredokaOne_400Regular } from "@expo-google-fonts/fredoka-one";
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as SplashScreen from "expo-splash-screen";
import { webSocketManager } from "./WebSocketManager";
import { TokenManager } from "./TokenManager";

// Prevent splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

// Logger utility for consistent and informative logging
const Logger = {
  info: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔵 INFO:`;

    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },

  warn: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟠 WARNING:`;

    if (data) {
      console.warn(`${prefix} ${message}`, data);
    } else {
      console.warn(`${prefix} ${message}`);
    }
  },

  error: (component, message, error) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔴 ERROR:`;

    if (error && error.response) {
      console.error(`${prefix} ${message} - Status: ${error.response.status}`);
      console.error(`Response data:`, error.response.data);
    } else if (error) {
      console.error(`${prefix} ${message}`, error);
    } else {
      console.error(`${prefix} ${message}`);
    }
  },

  debug: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟢 DEBUG:`;

    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },

  api: (method, url, data, status) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][API] 🌐 ${method}:`;

    console.log(`${prefix} ${url} - Status: ${status || "pending"}`);
    if (data) {
      console.log(`Request/Response data:`, data);
    }
  },
};

// Define your API base URL based on platform
const BASE_URL = "https://sayit-here.com/";
//'http://3.108.227.59:8081'; // Your EC2 public IP and port

Logger.info(
  "CONFIG",
  `API Base URL configured as: ${BASE_URL} for ${Platform.OS} (${
    Constants.isDevice ? "physical device" : "emulator/simulator"
  })`
);

const LoginScreen = ({ navigation }) => {
  const COMPONENT = "LoginScreen";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({
    email: "",
    password: "",
  });

  // Component mount logging
  useEffect(() => {
    Logger.info(COMPONENT, "Component mounted");
    return () => {
      Logger.info(COMPONENT, "Component unmounting");
    };
  }, []);

  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular,
    FredokaOne_400Regular,
  });
  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);
  if (!fontsLoaded) {
    Logger.debug(COMPONENT, "Fonts not loaded yet, returning null");
    return null;
  }
  // Dismiss keyboard function
  const dismissKeyboard = () => {
    Keyboard.dismiss();
  };

  const handleLogin = async () => {
    Logger.info(COMPONENT, "Login attempt initiated", { email });
    setErrors({ email: "", password: "" });
    const newErrors = {};

    if (!email) {
      newErrors.email = "Email is required";
      Logger.warn(COMPONENT, "Email validation failed: empty field");
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = "Enter a valid email";
      Logger.warn(COMPONENT, "Email validation failed: invalid format", {
        email,
      });
    }

    if (!password) {
      newErrors.password = "Password is required";
      Logger.warn(COMPONENT, "Password validation failed: empty field");
    }

    if (Object.keys(newErrors).length > 0) {
      Logger.warn(COMPONENT, "Form validation failed", newErrors);
      setErrors(newErrors);
      return;
    }

    try {
      Logger.info(COMPONENT, "Form validation passed, attempting API login");
      // Match the endpoint in AuthController which is "/api/users/login"
      const url = `${BASE_URL}/api/users/login`;
      console.log(url);
      const data = { email, password };

      Logger.api("POST", url, { email, password: "******" });

      const response = await axios.post(url, data, {
        timeout: 3000,
        headers: {
          "Content-Type": "application/json",
        },
      });
      // ADD THESE DEBUG LINES:
      console.log(
        "🔍 FULL SERVER RESPONSE:",
        JSON.stringify(response.data, null, 2)
      );
      console.log("🔍 RESPONSE STATUS:", response.status);
      console.log("🔍 RESPONSE HEADERS:", response.headers);

      const { token } = response.data;
      console.log("🔍 EXTRACTED TOKEN:", token);
      console.log("🔍 TOKEN TYPE:", typeof token);
      console.log("🔍 TOKEN LENGTH:", token ? token.length : 0);
      Logger.api(
        "POST",
        url,
        { success: response.data.success },
        response.status
      );
      if (response.data.success) {
        const { id, username, email, userType } = response.data.user;
        const { token } = response.data; //Extract JWT token
        Logger.info(COMPONENT, "Login successful", {
          userId: id,
          username,
          email,
          userType,
        });

        // Store user data in AsyncStorage
        const userData = {
          id,
          username,
          email,
          userType,
          profileImage: response.data.user.profileImage || null,
        };

        Logger.debug(COMPONENT, "Saving user data to AsyncStorage");
        await AsyncStorage.setItem("userData", JSON.stringify(userData));
        await TokenManager.setToken(token); // Store token separately for easy access
        Logger.debug(COMPONENT, "User data and token saved successfully");
        // ADD THE TESTING CODE HERE:
        console.log("🔍 TESTING: Just stored data, now reading it back...");
        const testData = await AsyncStorage.getItem("userData");
        const testToken = await TokenManager.getToken();
        console.log("🔍 TESTING: Retrieved userData immediately:", testData);
        console.log("🔍 TESTING: Retrieved token immediately:", testToken);

        // 🚀 CONNECT TO WEBSOCKET AFTER SUCCESSFUL LOGIN
        Logger.info(COMPONENT, "Attempting to connect to WebSocket...");
        try {
          webSocketManager
            .connect()
            .then((wsConnected) => {
              if (wsConnected) {
                console.log("✅ WebSocket connection established successfully");
              } else {
                console.warn(
                  "⚠️ WebSocket connection failed, but continuing with login"
                );
              }
            })
            .catch((wsError) => {
              console.error("❌ WebSocket connection error:", wsError);
              // Login continues even if WebSocket fails
            });
        } catch (wsError) {
          console.error("❌ WebSocket connection error:", wsError);
          // Log the error but don't prevent successful login
        }

        // Handle the redirectTo path from the backend
        const redirectPath = response.data.redirectTo;

        if (redirectPath === "/confidant-chat") {
          Logger.info(
            COMPONENT,
            "Navigating to ConfidantChatBox (confidant user)"
          );
          //navigation.navigate("ConfidantChatBox");
          // ✅ CORRECT - Use reset to prevent back navigation
          navigation.reset({
            index: 0,
            routes: [{ name: "ConfidantChatBox" }],
          });
        } else {
          // Default route for opinion seeker
          Logger.info(COMPONENT, "Navigating to Home (opinion seeker)", {
            userId: id,
          });
          //   navigation.navigate("Home", { userId: id });
          // }
          // ✅ CORRECT - Use reset to prevent back navigation
          navigation.reset({
            index: 0,
            routes: [{ name: "Home", params: { userId: id } }],
          });
        }
        // const redirectPath = response.data.redirectTo;
        // navigateAfterLogin(redirectPath, id);
      } else {
        Logger.error(
          COMPONENT,
          "Login failed: Server returned success=false",
          response.data
        );
        Alert.alert(
          "Login Failed",
          response.data.message ||
            "Invalid email or password. Please try again."
        );
      }
    } catch (error) {
      if (error.response) {
        if (error.response.status === 401) {
          Logger.error(COMPONENT, "Login failed: Invalid credentials", error);
          Alert.alert(
            "Login Failed",
            "Invalid email or password. Please try again."
          );
        } else if (error.response.status === 404) {
          Logger.error(COMPONENT, "Login failed: Email not registered", error);
          Alert.alert(
            "Login Failed",
            "Email not registered. Please sign up first."
          );
        } else {
          Logger.error(
            COMPONENT,
            "Login failed: Unexpected server error",
            error
          );
          Alert.alert(
            "Error",
            error.response.data.message ||
              "An unexpected error occurred. Please try again."
          );
        }
      } else if (error.request) {
        Logger.error(COMPONENT, "Login failed: Network error", error);
        Alert.alert(
          "Network Error",
          "Unable to connect to the server. Please check your internet connection."
        );
      } else {
        Logger.error(COMPONENT, "Login failed: Unexpected error", error);
        Alert.alert("Error", "An unexpected error occurred. Please try again.");
      }
    }
  };

  // Handle Forgot Password action
  const handleForgotPassword = () => {
    Logger.info(COMPONENT, "Forgot password requested", { email });

    // Validate email first
    if (!email) {
      Logger.warn(COMPONENT, "Forgot password validation failed: empty email");
      setErrors({
        ...errors,
        email: "Please enter your email before requesting password reset",
      });
      return;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      Logger.warn(
        COMPONENT,
        "Forgot password validation failed: invalid email format",
        { email }
      );
      setErrors({
        ...errors,
        email: "Enter a valid email",
      });
      return;
    }

    // Clear any existing error for email
    setErrors({
      ...errors,
      email: "",
    });

    // Navigate to the ForgotPassword screen and pass the email
    Logger.info(COMPONENT, "Navigating to ForgotPassword screen", { email });
    navigation.navigate("ForgotPassword", { email });
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
          <TouchableWithoutFeedback onPress={dismissKeyboard}>
            <ScrollView
              contentContainerStyle={styles.scrollContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.title}>SAY IT HERE!</Text>
                <View style={styles.illustrationContainer}>
                  <Image
                    source={require("./assets/image_clean.png")}
                    style={styles.illustration}
                    resizeMode="contain"
                  />
                </View>
              </View>
              
              {/* Microphone Icon Section */}
              <View style={styles.microphoneContainer}>
                  <Image
                    source={require("./assets/adaptive-icon.png")}
                    style={styles.microphoneIcon}
                    resizeMode="contain"
                  />
              </View>

              {/* Login Form */}
              <View style={styles.formContainer}>
                {/* Email Input */}
                <View
                  style={[
                    styles.inputContainer,
                    errors.email && { borderColor: "red", borderWidth: 2 },
                  ]}
                >
                  <Icon
                    name="person"
                    size={20}
                    color="#888"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Email"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={dismissKeyboard}
                  />
                </View>
                {errors.email && (
                  <Text style={styles.errorText}>{errors.email}</Text>
                )}

                {/* Password Input */}
                <View
                  style={[
                    styles.inputContainer,
                    errors.password && { borderColor: "red", borderWidth: 2 },
                  ]}
                >
                  <Icon
                    name="lock"
                    size={20}
                    color="#888"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                </View>
                {errors.password && (
                  <Text style={styles.errorText}>{errors.password}</Text>
                )}

                <TouchableOpacity onPress={handleForgotPassword}>
                  <Text style={styles.forgotPassword}>Forgot Password?</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.loginButton}
                  onPress={handleLogin}
                >
                  <Text style={styles.loginButtonText}>Login</Text>
                </TouchableOpacity>

                <View style={styles.orContainer}>
                  <Text style={styles.orText}>or Login</Text>
                  <Text style={styles.usingText}>Using</Text>
                  <View style={styles.socialContainer}>
                    <TouchableOpacity style={styles.socialButton}>
                      <Image
                        source={require("./assets/Google-icon.png")}
                        style={styles.socialIcon}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.signupContainer}>
                  <Text style={styles.noAccountText}>
                    Don't Have An Account?{" "}
                  </Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate("SignUp")}
                  >
                    <Text style={styles.signupText}>Sign Up</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8", // or choose another soft color
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  header: {
    paddingTop: 20,
    paddingBottom: 0,
  },
  title: {
    //fontSize: 70,
    fontSize: 50,
    fontWeight: "bold",
    fontFamily: "fredoka",
    //paddingLeft: 30,
    paddingTop: 10,
    //color: "#041E42",
    color: "#2F3E46",
    textAlign: "center"
  },
  illustrationContainer: {
    //backgroundColor: "#fbe7e7",
    backgroundColor: "#E6ECE9",
    borderRadius: 20,
    marginHorizontal: 60,
    marginVertical: 15,
    padding: 15,
    alignItems: "center",
  },
  illustration: {
    width: 350,
    height: 100,
  },
  formContainer: {
    paddingHorizontal: 40,
    // paddingTop: 60,
    // paddingTop: 40,
    paddingTop: 5,
    paddingBottom: 20,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    //backgroundColor: "#D3D3D3",
    backgroundColor: "#E6ECE9",
    borderRadius: 8,
    marginBottom: 15,
    height: 50,
    paddingHorizontal: 20,
  },
  inputIcon: {
    marginRight: 10,
    color: "#4D6A61",
  },
  input: {
    flex: 1,
    height: 50,
    color: "#2F3E46",
  },
  errorText: {
    //color: "red",
    color: "#D9534F",
    marginBottom: 10,
    marginLeft: 20,
  },
  forgotPassword: {
    textAlign: "right",
    color: "#333",
    marginBottom: 20,
    textDecorationLine: "underline",
  },
  loginButton: {
    //backgroundColor: "#00BFFF",
    backgroundColor: "#4D6A61",
    borderRadius: 8,
    height: 40,
    width: "40%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 35,
  },
  loginButtonText: {
    //color: "#F8F8FF",
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "bold",
  },
  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  orText: {
    fontSize: 18,
    fontWeight: "400",
    marginRight: 10,
    color: "#333",
  },
  usingText: {
    fontSize: 26,
    marginRight: 10,
    color: "#333",
  },
  socialContainer: {
    flexDirection: "row",
  },
  socialButton: {
    marginHorizontal: 5,
  },
  socialIcon: {
    width: 24,
    height: 24,
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 15,
  },
  noAccountText: {
    fontSize: 16,
    //color: "#333",
    color: "#444",
  },
  signupText: {
    fontSize: 16,
    color: "#4D6A61",
    //color: "#d8366f",
    fontWeight: "bold",
  },
  // New styles for microphone icon
  microphoneContainer: {
    alignItems: "center",
    justifyContent: "center",
    //marginVertical: 25,
    marginBottom: 20,
  },
  microphoneIcon: {
    //alignItems: "center",
    //justifyContent: "center",
    backgroundColor: "transparent",
    width: 240,   // slightly bigger than 100 for clarity
  height: 240,
  //marginVertical: 20, // adds breathing space top & bottom
  marginVertical: 5,
    //zIndex: 1,
    //position: "absolute",
    //paddingBottom: 100,
    // width: 100,
    // height: 100,
    // backgroundColor: 'transparent',
    //tintColor: "#4D6A61", // This will tint the icon to match your color scheme
  },


});

export default LoginScreen;
