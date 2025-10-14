import React, { useState, useEffect,useRef, fontsLoaded } from "react";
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
  Animated,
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
  const slideAnim = useRef(new Animated.Value(500)).current; // Start from bottom
  const scaleAnim = useRef(new Animated.Value(0.3)).current; // Start small
  const opacityAnim = useRef(new Animated.Value(0)).current; // Start transparent
  const rotateAnim = useRef(new Animated.Value(0)).current; // Rotation effect
  const pulseAnim = useRef(new Animated.Value(1)).current; // Pulse effect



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

   useEffect(() => {
   if (showPrivacyMessage) {
    // Main entrance animation
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 20,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 20,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(rotateAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Continuous pulse animation for text
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }
}, [showPrivacyMessage]);
 const spin = rotateAnim.interpolate({
  inputRange: [0, 1],
  outputRange: ['0deg', '360deg'],
});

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
 
  
// if (showPrivacyMessage) {
//   return (
//     <View style={styles.privacyContainer}>
//       <Animated.View 
//         style={[
//           styles.privacyCard,
//           { transform: [{ translateY: slideAnim }] }
//         ]}
//       >
//         <View style={styles.iconContainer}>
//           <View style={styles.lockIcon}>
//             <Text style={styles.lockText}>🔒</Text>
//           </View>
//         </View>
//         <Text style={styles.privacyTitle}>Privacy First</Text>
//         <View style={styles.highlightTextContainer}>
//           <Text style={styles.privacyText}>
//             No personal data shared.{'\n'}No tracking. Ever.
//           </Text>
//         </View>
//         <View style={styles.loadingContainer}>
//           <View style={styles.loadingDots}>
//             <View style={styles.dot} />
//             <View style={styles.dot} />
//             <View style={styles.dot} />
//           </View>
//         </View>
//       </Animated.View>
//     </View>
//   );
// }
  // Privacy message screen
  if (showPrivacyMessage) {
  return (
    <View style={styles.privacyContainer}>
      <Animated.View 
        style={[
          styles.privacyCard,
          { 
            transform: [
              { translateY: slideAnim },
              { scale: scaleAnim }
            ],
            opacity: opacityAnim
          }
        ]}
      >
        <Animated.View 
          style={[
            styles.iconContainer,
            { transform: [{ rotate: spin }] }
          ]}
        >
          <View style={styles.lockIcon}>
            <Text style={styles.lockText}>🔒</Text>
          </View>
        </Animated.View>
        <Text style={styles.privacyTitle}>Privacy First</Text>
        <Animated.View 
          style={[
            styles.highlightTextContainer,
            { transform: [{ scale: pulseAnim }] }
          ]}
        >
          <Text style={styles.privacyText}>
            No personal data shared.{'\n'}No tracking. Ever.
          </Text>
        </Animated.View>
      </Animated.View>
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
    paddingTop: RFValue(16), // 25 × 0.65
    paddingBottom: 0,
  },
  title: {
    fontSize: RFValue(26), // 40 × 0.65
    color: "#333",
    fontFamily: "FredokaOne_400Regular",
    textAlign: "center",
    fontWeight: "500",
  },
  illustrationContainer: {
    backgroundColor: "transparent",
    borderRadius: RFValue(13), // 20 × 0.65
    marginHorizontal: RFValue(39), // 60 × 0.65
    marginVertical: RFValue(7), // 10 × 0.65
    padding: RFValue(10), // 15 × 0.65
    alignItems: "center",
  },
  illustration: {
    width: RFValue(228), // 350 × 0.65
    height: RFValue(91), // 140 × 0.65
  },
  formContainer: {
    paddingHorizontal: RFValue(26), // 40 × 0.65
    paddingTop: 0,
    paddingBottom: 0
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6ECE9",
    borderRadius: RFValue(5), // 8 × 0.65
    marginBottom: RFValue(10), // 15 × 0.65
    height: RFValue(33), // 50 × 0.65
    paddingHorizontal: RFValue(13), // 20 × 0.65
  },
  inputIcon: {
    marginRight: RFValue(7), // 10 × 0.65
    color: "#4D6A61",
  },
  input: {
    flex: 1,
    height: RFValue(33), // 50 × 0.65
    color: "#2F3E46",
  },
  errorText: {
    color: "#D9534F",
    marginBottom: RFValue(7), // 10 × 0.65
    marginLeft: RFValue(13), // 20 × 0.65
  },
  forgotPassword: {
    textAlign: "right",
    color: "#333",
    marginBottom: RFValue(13), // 20 × 0.65
    textDecorationLine: "underline",
  },
  loginButton: {
    backgroundColor: "#4D6A61",
    borderRadius: RFValue(5), // 8 × 0.65
    height: RFValue(26), // 40 × 0.65
    width: "40%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: RFValue(23), // 35 × 0.65
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: RFValue(17), // 26 × 0.65
    fontWeight: "bold",
  },
  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    paddingBottom: RFValue(7) // 10 × 0.65
  },
  orText: {
    fontSize: RFValue(12), // 18 × 0.65
    fontWeight: "400",
    marginRight: RFValue(7), // 10 × 0.65
    color: "#333",
  },
  usingText: {
    fontSize: RFValue(17), // 26 × 0.65
    marginRight: RFValue(7), // 10 × 0.65
    color: "#333",
  },
  socialContainer: {
    flexDirection: "row",
  },
  socialButton: {
    marginHorizontal: RFValue(3), // 5 × 0.65
  },
  socialIcon: {
    width: RFValue(16), // 24 × 0.65
    height: RFValue(16), // 24 × 0.65
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
  },
  noAccountText: {
    fontSize: RFValue(10), // 16 × 0.65
    color: "#444",
  },
  signupText: {
    fontSize: RFValue(12), // 18 × 0.65
    color: "#4D6A61",
    fontWeight: "bold",
  },
  microphoneContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    paddingBottom: RFValue(7), // 10 × 0.65
  },
  microphoneIcon: {
    backgroundColor: "transparent",
    width: RFValue(91), // 140 × 0.65
    height: RFValue(91), // 140 × 0.65
    marginVertical: RFValue(7), // 10 × 0.65
  },
  privacyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    padding: RFValue(20),
  },
  privacyCard: {
    backgroundColor: "#fff",
    borderRadius: RFValue(24),
    padding: RFValue(45),
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: RFValue(8),
    },
    shadowOpacity: 0.2,
    shadowRadius: RFValue(16),
    elevation: 12,
    width: "90%",
    maxWidth: RFValue(350),
    borderWidth: RFValue(1),
    borderColor: "#e0e0e0",
  },
  iconContainer: {
    marginBottom: RFValue(24),
  },
  lockIcon: {
    width: RFValue(90),
    height: RFValue(90),
    borderRadius: RFValue(45),
    backgroundColor: "#fff3cd",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: RFValue(4),
    borderColor: "#ffc107",
    shadowColor: "#ffc107",
    shadowOffset: {
      width: 0,
      height: RFValue(4),
    },
    shadowOpacity: 0.3,
    shadowRadius: RFValue(8),
    elevation: 5,
  },
  lockText: {
    fontSize: RFValue(45),
  },
  privacyTitle: {
    fontSize: RFValue(28),
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: RFValue(20),
    textAlign: "center",
    letterSpacing: 0.5,
  },
  highlightTextContainer: {
    backgroundColor: "#e8f5e8",
    borderRadius: RFValue(18),
    paddingVertical: RFValue(24),
    paddingHorizontal: RFValue(28),
    marginBottom: RFValue(10),
    borderWidth: RFValue(3),
    borderColor: "#28a745",
    shadowColor: "#28a745",
    shadowOffset: {
      width: 0,
      height: RFValue(4),
    },
    shadowOpacity: 0.5,
    shadowRadius: RFValue(12),
    elevation: 8,
  },
  privacyText: {
    fontSize: RFValue(20),
    textAlign: "center",
    color: "#1e5631",
    lineHeight: RFValue(28),
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});

export default LoginScreen;
