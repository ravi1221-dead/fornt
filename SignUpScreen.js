import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  SafeAreaView,
  Alert,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
//import AppLoading from 'expo-app-loading';
import * as SplashScreen from "expo-splash-screen";
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";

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
//"http://43.205.212.84:8081"; // Your EC2 public IP and port

Logger.info(
  "CONFIG",
  `API Base URL configured as: ${BASE_URL} for ${Platform.OS} (${
    Constants.isDevice ? "physical device" : "emulator/simulator"
  })`
);

// Helper function to generate a UUID
const generateUUID = () => {
  // This creates a RFC4122 version 4 compliant UUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const SignUpScreen = ({ navigation }) => {
  const COMPONENT = "SignUpScreen";
  const [id, setId] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // New state for user type selection
  const [userType, setUserType] = useState(""); // Will be either "confidant" or "opinion_seeker"

  // New state for tracking validation errors
  const [errors, setErrors] = useState({
    id: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    userType: "",
  });

  // Generate a UUID when component mounts
  useEffect(() => {
    const prepare = async () => {
      Logger.info(COMPONENT, "Component mounted");
      const uuid = generateUUID();
      setId(uuid);
      Logger.debug(COMPONENT, "Auto-generated ID for new user", { id: uuid });
      if (fontsLoaded) {
        Logger.debug(COMPONENT, "Fonts loaded, hiding SplashScreen");
        await SplashScreen.hideAsync();
      }
    };

    return () => {
      Logger.info(COMPONENT, "Component unmounting");
    };
  }, []);

  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular,
  });

  if (!fontsLoaded) {
    Logger.debug(COMPONENT, "Fonts not loaded yet, holding SplashScreen");
    return null;
  }

  // Function to handle user type selection
  const handleUserTypeSelection = (selectedType) => {
    setUserType(selectedType);
    Logger.debug(COMPONENT, "User type selected", { userType: selectedType });

    // Clear userType error when a selection is made
    if (errors.userType) {
      setErrors((prev) => ({ ...prev, userType: "" }));
    }
  };

  // Function to handle signup and send data to backend
  const handleSignUp = async () => {
    Logger.info(COMPONENT, "Sign up attempt initiated", {
      username,
      email,
      id,
      userType,
    });

    // Reset previous errors
    setErrors({
      id: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      userType: "",
    });

    // Regex for validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    const usernameRegex = /^[a-zA-Z0-9]{3,}$/;

    // Create a new errors object to track validation
    const newErrors = {};

    // Validate all fields
    if (!id) {
      // Generate a new ID if somehow missing
      const newId = generateUUID();
      setId(newId);
      Logger.info(COMPONENT, "Generated missing ID on submit", { id: newId });
    }

    if (!username) {
      newErrors.username = "Username is required";
      Logger.warn(COMPONENT, "Username validation failed: empty field");
    } else if (!usernameRegex.test(username)) {
      newErrors.username = "Username must contain only letters & numbers";
      Logger.warn(COMPONENT, "Username validation failed: invalid format", {
        username,
      });
    }

    if (!email) {
      newErrors.email = "Email is required";
      Logger.warn(COMPONENT, "Email validation failed: empty field");
    } else if (!emailRegex.test(email)) {
      newErrors.email = "Enter a valid email address";
      Logger.warn(COMPONENT, "Email validation failed: invalid format", {
        email,
      });
    }

    if (!password) {
      newErrors.password = "Password is required";
      Logger.warn(COMPONENT, "Password validation failed: empty field");
    } else if (!passwordRegex.test(password)) {
      newErrors.password =
        "Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character";
      Logger.warn(
        COMPONENT,
        "Password validation failed: does not meet complexity requirements"
      );
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = "Confirm Password is required";
      Logger.warn(COMPONENT, "Confirm password validation failed: empty field");
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
      Logger.warn(
        COMPONENT,
        "Confirm password validation failed: passwords do not match"
      );
    }

    // Validate user type selection
    if (!userType) {
      newErrors.userType = "Please select your user type";
      Logger.warn(COMPONENT, "User type validation failed: no selection made");
    }

    // If there are any errors, update the state and stop
    if (Object.keys(newErrors).length > 0) {
      Logger.warn(COMPONENT, "Form validation failed", newErrors);
      setErrors(newErrors);
      return;
    }

    Logger.info(COMPONENT, "Form validation passed, attempting API signup");

    // Proceed with API request if validation passes
    try {
      // Match the endpoint in AuthController which is "/api/users/signup"
      const url = `${BASE_URL}/api/users/signup`;
      const data = {
        id,
        username,
        email,
        password,
        confirmPassword,
        userType,
      };

      Logger.api("POST", url, {
        id,
        username,
        email,
        password: "******",
        confirmPassword: "******",
        userType,
      });

      const response = await axios.post(url, data);
      Logger.api(
        "POST",
        url,
        { success: response.data.success },
        response.status
      );

      if (response.data.success) {
        Logger.info(COMPONENT, "Signup successful", {
          username,
          email,
          id,
          userType,
        });

        // Save user data to AsyncStorage
        const userData = {
          id,
          username,
          email,
          userType, // Default user type
          profileImage: null,
        };

        Logger.debug(COMPONENT, "Saving user data to AsyncStorage");
        await AsyncStorage.setItem("userData", JSON.stringify(userData));
        Logger.debug(COMPONENT, "User data saved successfully");

        Alert.alert(
          "Success",
          response.data.message || "User registered successfully!"
        );
        Logger.info(
          COMPONENT,
          "Navigating to Login screen after successful signup"
        );
        navigation.navigate("Login"); // Navigate to login after successful signup
      } else {
        Logger.error(
          COMPONENT,
          "Signup failed: Server returned success=false",
          response.data
        );
        Alert.alert(
          "Error",
          response.data.message || "Failed to sign up. Try again."
        );
      }
    } catch (error) {
      // Check for specific error scenarios
      if (error.response) {
        if (error.response.status === 409) {
          // Handle conflict errors
          const errorMsg = error.response.data.message || error.response.data;
          Logger.error(COMPONENT, `Signup failed: ${errorMsg}`, error);

          if (typeof errorMsg === "string") {
            if (errorMsg.includes("username")) {
              setErrors((prev) => ({
                ...prev,
                username: "Username is already taken",
              }));
            }
            if (errorMsg.includes("email")) {
              setErrors((prev) => ({
                ...prev,
                email: "Email is already registered",
              }));
            }
          }

          Alert.alert("Registration Failed", errorMsg);
        } else {
          Logger.error(COMPONENT, "Signup failed: Server error", error);
          Alert.alert(
            "Error",
            error.response.data.message || "Failed to sign up. Try again."
          );
        }
      } else {
        Logger.error(COMPONENT, "Signup failed: Unexpected error", error);
        Alert.alert("Error", "Failed to sign up. Try again.");
      }
    }
  };

  return (
    //<LinearGradient
    //colors={[
    //"#DA70D6",
    //"#ADD8E6",
    //"#FFFACD",
    //"#F8F8FF",
    //"#F8F8FF",
    //"#FFFACD",
    //"#ADD8E6",
    //"#DA70D6",
    //]}
    //style={styles.gradientContainer}
    //start={{ x: 0, y: 0 }}
    //end={{ x: 1, y: 1 }}
    //>
    //<SafeAreaView style={styles.container}>
    //<ScrollView
    //contentContainerStyle={styles.scrollViewContent}
    //showsVerticalScrollIndicator={false}
    //keyboardShouldPersistTaps="handled"
    //>
    //<View style={styles.header}>
    //<Text style={styles.title}>Say It Here!</Text>
    //<View style={styles.illustrationContainer}>
    //<Image
    //source={require("./assets/image_clean.png")}
    //style={styles.illustration}
    //resizeMode="contain"
    ///>
    //</View>
    //</View>

    //<View style={styles.formContainer}>
    //<View
    //style={[
    //styles.inputContainer,
    //errors.username && { borderColor: "red", borderWidth: 2 },
    //]}
    //>
    //<Icon
    //name="person"
    //size={20}
    //color="#888"
    //style={styles.inputIcon}
    ///>
    //<TextInput
    //style={styles.input}
    //placeholder="Username"
    //value={username}
    //onChangeText={setUsername}
    //autoCapitalize="none"
    ///>
    //</View>
    //{errors.username && (
    //<Text style={styles.errorText}>{errors.username}</Text>
    //)}

    //<View
    //style={[
    //styles.inputContainer,
    //errors.email && { borderColor: "red", borderWidth: 2 },
    //]}
    //>
    //<Icon
    //name="email"
    //size={20}
    //color="#888"
    //style={styles.inputIcon}
    ///>
    //<TextInput
    //style={styles.input}
    //placeholder="Email"
    //value={email}
    //onChangeText={setEmail}
    //autoCapitalize="none"
    //keyboardType="email-address"
    ///>
    //</View>
    //{errors.email && (
    //<Text style={styles.errorText}>{errors.email}</Text>
    //)}

    //<View
    //style={[
    //styles.inputContainer,
    //errors.password && { borderColor: "red", borderWidth: 2 },
    //]}
    //>
    //<Icon
    //name="lock"
    //size={20}
    //color="#888"
    //style={styles.inputIcon}
    ///>
    //<TextInput
    //style={styles.input}
    //placeholder="Password"
    //value={password}
    //onChangeText={setPassword}
    //secureTextEntry
    ///>
    //</View>
    //{errors.password && (
    //<Text style={styles.errorText}>{errors.password}</Text>
    //)}

    //<View
    //style={[
    //styles.inputContainer,
    //errors.confirmPassword && {
    //borderColor: "red",
    //borderWidth: 2,
    //},
    //]}
    //>
    //<Icon
    //name="lock"
    //size={20}
    //color="#888"
    //style={styles.inputIcon}
    ///>
    //<TextInput
    //style={styles.input}
    //placeholder="Confirm Password"
    //value={confirmPassword}
    //onChangeText={setConfirmPassword}
    //secureTextEntry
    ///>
    //</View>
    //{errors.confirmPassword && (
    //<Text style={styles.errorText}>{errors.confirmPassword}</Text>
    //)}

    //{/* User Type Selection */}
    //<View style={styles.userTypeContainer}>
    //<TouchableOpacity
    //style={styles.checkboxContainer}
    //onPress={() => handleUserTypeSelection("confidant")}
    //>
    //<View style={styles.checkbox}>
    //{userType === "confidant" && (
    //<Icon name="check" size={16} color="#00BFFF" />
    //)}
    //</View>
    //<View style={styles.checkboxTextContainer}>
    //<Text style={styles.checkboxLabel}>Confidant</Text>
    //<Text style={styles.checkboxDescription}>
    //I want to listen and provide support to others
    //</Text>
    //</View>
    //</TouchableOpacity>

    //<TouchableOpacity
    //style={styles.checkboxContainer}
    //onPress={() => handleUserTypeSelection("opinion_seeker")}
    //>
    //<View style={styles.checkbox}>
    //{userType === "opinion_seeker" && (
    //<Icon name="check" size={16} color="#00BFFF" />
    //)}
    //</View>
    //<View style={styles.checkboxTextContainer}>
    //<Text style={styles.checkboxLabel}>Opinion Seeker</Text>
    //<Text style={styles.checkboxDescription}>
    //I want to share my thoughts and seek advice
    //</Text>
    //</View>
    //</TouchableOpacity>
    //</View>
    //{errors.userType && (
    //<Text style={styles.errorText}>{errors.userType}</Text>
    //)}

    //<TouchableOpacity style={styles.loginButton} onPress={handleSignUp}>
    //<Text style={styles.loginButtonText}>Sign Up</Text>
    //</TouchableOpacity>

    //<View style={styles.signupContainer}>
    //<Text style={styles.noAccountText}>
    //Already Have An Account?{" "}
    //</Text>
    //<TouchableOpacity onPress={() => navigation.navigate("Login")}>
    //<Text style={styles.signupText}>Login</Text>
    //</TouchableOpacity>
    //</View>
    //</View>
    //</ScrollView>
    //</SafeAreaView>
    //</LinearGradient>

    <View style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scrollViewContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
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

          <View style={styles.formContainer}>
            {/* Username Field */}
            <View
              style={[
                styles.inputContainer,
                errors.username && { borderColor: "red", borderWidth: 2 },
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
                placeholder="Username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>
            {errors.username && (
              <Text style={styles.errorText}>{errors.username}</Text>
            )}

            {/* Email Field */}
            <View
              style={[
                styles.inputContainer,
                errors.email && { borderColor: "red", borderWidth: 2 },
              ]}
            >
              <Icon
                name="email"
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
              />
            </View>
            {errors.email && (
              <Text style={styles.errorText}>{errors.email}</Text>
            )}

            {/* Password Field */}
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
              />
            </View>
            {errors.password && (
              <Text style={styles.errorText}>{errors.password}</Text>
            )}

            {/* Confirm Password Field */}
            <View
              style={[
                styles.inputContainer,
                errors.confirmPassword && {
                  borderColor: "red",
                  borderWidth: 2,
                },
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
                placeholder="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />
            </View>
            {errors.confirmPassword && (
              <Text style={styles.errorText}>{errors.confirmPassword}</Text>
            )}

            {/* User Type Selection */}
            <View style={styles.userTypeContainer}>
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => handleUserTypeSelection("confidant")}
              >
                <View style={styles.checkbox}>
                  {userType === "confidant" && (
                    <Icon name="check" size={16} color="#00BFFF" />
                  )}
                </View>
                <View style={styles.checkboxTextContainer}>
                  <Text style={styles.checkboxLabel}>Confidant</Text>
                  <Text style={styles.checkboxDescription}>
                    I want to listen and provide support to others
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => handleUserTypeSelection("opinion_seeker")}
              >
                <View style={styles.checkbox}>
                  {userType === "opinion_seeker" && (
                    <Icon name="check" size={16} color="#00BFFF" />
                  )}
                </View>
                <View style={styles.checkboxTextContainer}>
                  <Text style={styles.checkboxLabel}>Opinion Seeker</Text>
                  <Text style={styles.checkboxDescription}>
                    I want to share my thoughts and seek advice
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
            {errors.userType && (
              <Text style={styles.errorText}>{errors.userType}</Text>
            )}

            {/* Submit Button */}
            <TouchableOpacity style={styles.loginButton} onPress={handleSignUp}>
              <Text style={styles.loginButtonText}>Sign Up</Text>
            </TouchableOpacity>

            {/* Login Redirect */}
            <View style={styles.signupContainer}>
              <Text style={styles.noAccountText}>
                Already Have An Account?{" "}
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.signupText}>Login</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

//const styles = StyleSheet.create({
//gradientContainer: {
// flex: 1,
//},
//container: {
//flex: 1,
//backgroundColor: "transparent",
//},
//header: {
//paddingTop: 20,
//paddingBottom: 0,
//},
//title: {
//fontSize: 60,
//fontWeight: "bold",
//fontFamily: "KolkerBrush_400Regular",
//paddingLeft: 30,
//paddingTop: 10,
//color: "#041E42",
//},
//illustrationContainer: {
// backgroundColor: "#fbe7e7",
//borderRadius: 20,
//marginHorizontal: 60,
//marginVertical: 15,
//padding: 15,
//alignItems: "center",
//},
//illustration: {
//width: 350,
//height: 100,
//},
//formContainer: {
//paddingHorizontal: 40,
//paddingTop: 60,
//},
//inputContainer: {
//flexDirection: "row",
//alignItems: "center",
//backgroundColor: "#D3D3D3",
//borderRadius: 10,
//marginBottom: 10,
//height: 50,
//paddingHorizontal: 20,
//},
//inputIcon: {
//marginRight: 10,
//},
//input: {
//flex: 1,
//height: 50,
//},
// New styles for user type selection
//userTypeContainer: {
//marginVertical: 20,
//},
//userTypeTitle: {
//fontSize: 18,
//fontWeight: "bold",
//color: "#041E42",
//marginBottom: 15,
//textAlign: "center",
//},
//checkboxContainer: {
//flexDirection: "row",
//alignItems: "flex-start",
//marginBottom: 15,
//backgroundColor: "rgba(255, 255, 255, 0.7)",
//padding: 15,
//borderRadius: 10,
//},
//checkbox: {
//width: 24,
//height: 24,
//borderWidth: 2,
//borderColor: "#00BFFF",
//borderRadius: 4,
//marginRight: 12,
//     marginTop: 2,
//     justifyContent: "center",
//     alignItems: "center",
//     backgroundColor: "white",
//   },
//   checkboxTextContainer: {
//     flex: 1,
//   },
//   checkboxLabel: {
//     fontSize: 16,
//     fontWeight: "bold",
//     color: "#041E42",
//     marginBottom: 4,
//   },
//   checkboxDescription: {
//     fontSize: 14,
//     color: "#666",
//     lineHeight: 18,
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
//     fontSize: 20,
//     fontWeight: "bold",
//   },
//   signupContainer: {
//     flexDirection: "row",
//     justifyContent: "center",
//     marginTop: 0,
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
//   errorText: {
//     color: "red",
//     fontSize: 12,
//     marginBottom: 10,
//     marginLeft: 0,
//   },
// });
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8", // Soft light background
  },
  header: {
    paddingTop: 20,
    paddingBottom: 0,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    paddingLeft: 30,
    paddingTop: 10,
    color: "#2F3E46", // Dark muted green
    fontFamily: "System", // Or your custom font
  },
  illustrationContainer: {
    backgroundColor: "#E6ECE9", // Very light green-tint background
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
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6ECE9",
    borderRadius: 10,
    marginBottom: 10,
    height: 50,
    paddingHorizontal: 20,
    borderColor: "#4D6A61", // Calm green border
    borderWidth: 1,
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
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 0,
  },
  userTypeContainer: {
    marginVertical: 20,
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 15,
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    borderColor: "#DDE6E3",
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: "#4D6A61",
    borderRadius: 4,
    marginRight: 12,
    marginTop: 2,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  checkboxTextContainer: {
    flex: 1,
  },
  checkboxLabel: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#2F3E46",
    marginBottom: 4,
  },
  checkboxDescription: {
    fontSize: 14,
    color: "#666",
    lineHeight: 18,
  },
  loginButton: {
    backgroundColor: "#4D6A61",
    borderRadius: 8,
    height: 45,
    width: "50%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 35,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 0,
  },
  noAccountText: {
    fontSize: 16,
    color: "#444",
  },
  signupText: {
    fontSize: 16,
    color: "#4D6A61",
    fontWeight: "bold",
  },
});

export default SignUpScreen;
