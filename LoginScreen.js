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
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as SplashScreen from "expo-splash-screen";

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
  });
  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);
  //const onLayoutRootView = useCallback(async () => {
  //if (!fontsLoaded) {
  //await SplashScreen.hideAsync();
  //}
  //}, [fontsLoaded]);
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
        timeout: 5000,
        headers: {
          "Content-Type": "application/json",
        },
      });

      Logger.api(
        "POST",
        url,
        { success: response.data.success },
        response.status
      );

      if (response.data.success) {
        const { id, username, email, userType } = response.data.user;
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
        Logger.debug(COMPONENT, "User data saved successfully");

        // Handle the redirectTo path from the backend
        const redirectPath = response.data.redirectTo;

        if (redirectPath === "/confidant-chat") {
          Logger.info(
            COMPONENT,
            "Navigating to ConfidantChatBox (confidant user)"
          );
          navigation.navigate("ConfidantChatBox");
        } else {
          // Default route for opinion seeker
          Logger.info(COMPONENT, "Navigating to Home (opinion seeker)", {
            userId: id,
          });
          navigation.navigate("Home", { userId: id });
        }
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
    // <LinearGradient
    //   colors={[
    //     "#DA70D6",
    //     "#ADD8E6",
    //     "#FFFACD",
    //     "#F8F8FF",
    //     "#F8F8FF",
    //     "#FFFACD",
    //     "#ADD8E6",
    //     "#DA70D6",
    //   ]}
    //   style={styles.gradientContainer}
    //   start={{ x: 0, y: 0 }}
    //   end={{ x: 1, y: 1 }}
    // >
    //   <SafeAreaView style={styles.container}>
    //     <KeyboardAvoidingView
    //       style={styles.keyboardAvoidingView}
    //       behavior={Platform.OS === "ios" ? "padding" : "height"}
    //       keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    //     >
    //       <TouchableWithoutFeedback onPress={dismissKeyboard}>
    //         <ScrollView
    //           contentContainerStyle={styles.scrollContainer}
    //           keyboardShouldPersistTaps="handled"
    //           showsVerticalScrollIndicator={false}
    //         >
    //           {/* Header */}
    //           <View style={styles.header}>
    //             <Text style={styles.title}>Say It Here!</Text>
    //             <View style={styles.illustrationContainer}>
    //               <Image
    //                 source={require("./assets/image_clean.png")}
    //                 style={styles.illustration}
    //                 resizeMode="contain"
    //               />
    //             </View>
    //           </View>

    //           {/* Login Form */}
    //           <View style={styles.formContainer}>
    //             <View
    //               style={[
    //                 styles.inputContainer,
    //                 errors.email && { borderColor: "red", borderWidth: 2 },
    //               ]}
    //             >
    //               <Icon
    //                 name="person"
    //                 size={20}
    //                 color="#888"
    //                 style={styles.inputIcon}
    //               />
    //               <TextInput
    //                 style={styles.input}
    //                 placeholder="Email"
    //                 value={email}
    //                 onChangeText={setEmail}
    //                 autoCapitalize="none"
    //                 keyboardType="email-address"
    //                 returnKeyType="next"
    //                 onSubmitEditing={() => {
    //                   // Focus next input or dismiss keyboard
    //                   dismissKeyboard();
    //                 }}
    //               />
    //             </View>
    //             {errors.email && (
    //               <Text
    //                 style={{ color: "red", marginBottom: 10, marginLeft: 20 }}
    //               >
    //                 {errors.email}
    //               </Text>
    //             )}

    //             <View
    //               style={[
    //                 styles.inputContainer,
    //                 errors.password && { borderColor: "red", borderWidth: 2 },
    //               ]}
    //             >
    //               <Icon
    //                 name="lock"
    //                 size={20}
    //                 color="#888"
    //                 style={styles.inputIcon}
    //               />
    //               <TextInput
    //                 style={styles.input}
    //                 placeholder="Password"
    //                 value={password}
    //                 onChangeText={setPassword}
    //                 secureTextEntry
    //                 returnKeyType="done"
    //                 onSubmitEditing={handleLogin}
    //               />
    //             </View>
    //             {errors.password && (
    //               <Text
    //                 style={{ color: "red", marginBottom: 10, marginLeft: 20 }}
    //               >
    //                 {errors.password}
    //               </Text>
    //             )}

    //             <TouchableOpacity onPress={handleForgotPassword}>
    //               <Text style={styles.forgotPassword}>Forgot Password?</Text>
    //             </TouchableOpacity>

    //             <TouchableOpacity
    //               style={styles.loginButton}
    //               onPress={handleLogin}
    //             >
    //               <Text style={styles.loginButtonText}>Login</Text>
    //             </TouchableOpacity>

    //             <View style={styles.orContainer}>
    //               <Text style={styles.orText}>or Login</Text>
    //               <Text style={styles.usingText}>Using</Text>
    //               <View style={styles.socialContainer}>
    //                 <TouchableOpacity style={styles.socialButton}>
    //                   <Image
    //                     source={require("./assets/Google-icon.png")}
    //                     style={styles.socialIcon}
    //                   />
    //                 </TouchableOpacity>
    //               </View>
    //             </View>

    //             <View style={styles.signupContainer}>
    //               <Text style={styles.noAccountText}>
    //                 Don't Have An Account?{" "}
    //               </Text>
    //               <TouchableOpacity
    //                 onPress={() => navigation.navigate("SignUp")}
    //               >
    //                 <Text style={styles.signupText}>Sign Up</Text>
    //               </TouchableOpacity>
    //             </View>
    //           </View>
    //         </ScrollView>
    //       </TouchableWithoutFeedback>
    //     </KeyboardAvoidingView>
    //   </SafeAreaView>
    // </LinearGradient>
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
                <Text style={styles.title}>Say It Here!</Text>
                <View style={styles.illustrationContainer}>
                  <Image
                    source={require("./assets/image_clean.png")}
                    style={styles.illustration}
                    resizeMode="contain"
                  />
                </View>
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

// const styles = StyleSheet.create({
//   gradientContainer: {
//     flex: 1,
//   },
//   container: {
//     flex: 1,
//     backgroundColor: "transparent",
//   },
//   keyboardAvoidingView: {
//     flex: 1,
//   },
//   scrollContainer: {
//     flexGrow: 1,
//     justifyContent: "space-between",
//   },
//   header: {
//     paddingTop: 20,
//     paddingBottom: 0,
//   },
//   title: {
//     fontSize: 70,
//     fontWeight: "bold",
//     fontFamily: "KolkerBrush_400Regular",
//     paddingLeft: 30,
//     paddingTop: 10,
//     color: "#041E42",
//   },
//   illustrationContainer: {
//     backgroundColor: "#fbe7e7",
//     borderRadius: 20,
//     marginHorizontal: 60,
//     marginVertical: 15,
//     padding: 15,
//     alignItems: "center",
//   },
//   illustration: {
//     width: 350,
//     height: 100,
//   },
//   formContainer: {
//     paddingHorizontal: 40,
//     paddingTop: 60,
//     paddingBottom: 20,
//   },
//   inputContainer: {
//     flexDirection: "row",
//     alignItems: "center",
//     backgroundColor: "#D3D3D3",
//     borderRadius: 8,
//     marginBottom: 15,
//     height: 50,
//     paddingHorizontal: 20,
//   },
//   inputIcon: {
//     marginRight: 10,
//   },
//   input: {
//     flex: 1,
//     height: 50,
//   },
//   errorText: {
//     color: "red",
//     marginBottom: 10,
//     marginLeft: 20,
//   },
//   forgotPassword: {
//     textAlign: "right",
//     color: "#333",
//     marginBottom: 20,
//     textDecorationLine: "underline",
//   },
//   loginButton: {
//     backgroundColor: "#00BFFF",
//     borderRadius: 8,
//     height: 40,
//     width: "40%",
//     alignSelf: "center",
//     justifyContent: "center",
//     alignItems: "center",
//     marginBottom: 35,
//   },
//   loginButtonText: {
//     color: "#F8F8FF",
//     fontSize: 26,
//     fontWeight: "bold",
//   },
//   orContainer: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   orText: {
//     fontSize: 18,
//     fontWeight: "regular",
//     marginRight: 10,
//     color: "#333",
//   },
//   usingText: {
//     fontSize: 26,
//     marginRight: 10,
//     color: "#333",
//   },
//   socialContainer: {
//     flexDirection: "row",
//   },
//   socialButton: {
//     marginHorizontal: 5,
//   },
//   socialIcon: {
//     width: 24,
//     height: 24,
//   },
//   signupContainer: {
//     flexDirection: "row",
//     justifyContent: "center",
//     marginTop: 15,
//   },
//   noAccountText: {
//     fontSize: 16,
//     color: "#333",
//   },
//   signupText: {
//     fontSize: 16,
//     color: "#d8366f",
//     fontWeight: "bold",
//   },
// });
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
    fontSize: 70,
    fontWeight: "bold",
    fontFamily: "KolkerBrush_400Regular",
    paddingLeft: 30,
    paddingTop: 10,
    //color: "#041E42",
    color: "#2F3E46",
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
    paddingTop: 60,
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
});

export default LoginScreen;
