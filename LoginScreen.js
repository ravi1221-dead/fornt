import React, { useState, useEffect, fontsLoaded } from "react";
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
import { RFValue } from "react-native-responsive-fontsize";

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
  const [showPrivacyMessage, setShowPrivacyMessage] = useState(false);


  // Component mount logging
  useEffect(() => {
    Logger.info(COMPONENT, "Component mounted");
    return () => {
      Logger.info(COMPONENT, "Component unmounting");
    };
  }, []);

  // Load fonts with proper error handling
  let [fontsLoaded, fontError] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular,
    FredokaOne_400Regular,
  });

  // Handle font loading completion
  useEffect(() => {
    async function hideSplashScreen() {
      if (fontsLoaded || fontError) {
        Logger.info(COMPONENT, "Fonts loaded, hiding splash screen", {
          fontsLoaded,
          fontError: !!fontError
        });
        await SplashScreen.hideAsync();
      }
    }
    
    hideSplashScreen();
  }, [fontsLoaded, fontError]);

  // Don't render the component until fonts are loaded
  if (!fontsLoaded && !fontError) {
    Logger.debug(COMPONENT, "Fonts not loaded yet, returning null");
    return null; // Keep showing splash screen
  }

  // If there's a font error, log it but continue with fallback fonts
  if (fontError) {
    Logger.error(COMPONENT, "Font loading error", fontError);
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
        // ✅ Instead of navigating immediately → show privacy message first
        setShowPrivacyMessage(true);

        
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
        setTimeout(() => {
        if (redirectPath === "/confidant-chat") {
          Logger.info(
            COMPONENT,
            "Navigating to ConfidantChatBox (confidant user)"
          );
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
          // ✅ CORRECT - Use reset to prevent back navigation
          navigation.reset({
            index: 0,
            routes: [{ name: "Home", params: { userId: id } }],
          });
        }
        }, 5000);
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
  if (showPrivacyMessage) {
    return (
    <View style={styles.privacyContainer}>
      <View style={styles.privacyCard}>
        <View style={styles.iconContainer}>
          <View style={styles.lockIcon}>
            <Text style={styles.lockText}>🔒</Text>
          </View>
        </View>
        <Text style={styles.privacyTitle}>Privacy First</Text>
        <View style={styles.highlightTextContainer}>
          <Text style={styles.privacyText}>
            No Personal Data Shared.{'\n'}No Tracking Ever.
          </Text>
        </View>
        <View style={styles.loadingContainer}>
          <View style={styles.loadingBar}>
            <View style={styles.loadingProgress} />
          </View>
        </View>
      </View>
    </View>
    );
  }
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
                <Text style={styles.title}>SAY  IT  HERE!</Text>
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
    backgroundColor: "#F8F8F8",
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  header: {
    paddingTop: 25,
    paddingBottom: 0,
  },
  title: {
    fontSize: RFValue(40),
    color: "#333",
    // Use the exact font name from the loaded fonts
    fontFamily: "FredokaOne_400Regular",// Fallback to system font
    textAlign: "center",
    fontWeight: "500",
  },
  illustrationContainer: {
    backgroundColor: "transparent",
    borderRadius: 20,
    marginHorizontal: 60,
    marginVertical: 10,
    padding: 15,
    alignItems: "center",
  },
  illustration: {
    width: 350,
    height: 140,
  },
  formContainer: {
    paddingHorizontal: 40,
    paddingTop: 0,
    paddingBottom: 0
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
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
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "bold",
  },
  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    paddingBottom: 10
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
  },
  noAccountText: {
    fontSize: 16,
    color: "#444",
  },
  signupText: {
    fontSize: 18,
    color: "#4D6A61",
    fontWeight: "bold",
  },
  microphoneContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    paddingBottom: 10,
  },
  microphoneIcon: {
    backgroundColor: "transparent",
    width: 140,
    height: 140,
    marginVertical: 10,
  },
  privacyContainer: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: "#f8f9fa",
  padding: 20,
},
privacyCard: {
  backgroundColor: "#fff",
  borderRadius: 20,
  padding: 40,
  alignItems: "center",
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 4,
  },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 8,
  width: "90%",
  maxWidth: 350,
},
iconContainer: {
  marginBottom: 20,
},
lockIcon: {
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: "#fff3cd",
  justifyContent: "center",
  alignItems: "center",
  borderWidth: 3,
  borderColor: "#ffc107",
},
lockText: {
  fontSize: 40,
},
privacyTitle: {
  fontSize: RFValue(26),
  fontWeight: "bold",
  color: "#2c3e50",
  marginBottom: 16,
  textAlign: "center",
},
highlightTextContainer: {
  backgroundColor: "#e8f5e8",
  borderRadius: 15,
  paddingVertical: 16,
  paddingHorizontal: 20,
  marginBottom: 30,
  borderWidth: 2,
  borderColor: "#28a745",
  // Add subtle pulse animation effect
  shadowColor: "#28a745",
  shadowOffset: {
    width: 0,
    height: 0,
  },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 5,
},
privacyText: {
  fontSize: RFValue(18),
  textAlign: "center",
  color: "#1e5631",
  lineHeight: RFValue(24),
  fontWeight: "600",
},
loadingContainer: {
  width: "100%",
  alignItems: "center",
},
loadingBar: {
  width: "80%",
  height: 4,
  backgroundColor: "#e9ecef",
  borderRadius: 2,
  overflow: "hidden",
},
loadingProgress: {
  height: "100%",
  backgroundColor: "#28a745",
  borderRadius: 2,
  width: "100%",
  // Add animation here if needed
},
});

export default LoginScreen;
