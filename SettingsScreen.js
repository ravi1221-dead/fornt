import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import FontAwesome5 from "react-native-vector-icons/FontAwesome5";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import * as ImagePicker from "expo-image-picker";
//import AppLoading from "expo-app-loading";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { theme, globalStyles, SettingsStyles } from "./GlobalStyles";
import { TokenManager } from "./TokenManager";
import { webSocketManager } from "./WebSocketManager";
import * as SplashScreen from "expo-splash-screen";
SplashScreen.preventAutoHideAsync();

const SettingsScreen = ({ navigation, route }) => {
  // Load custom fonts
  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular,
  });

  // State for user data
  const [profileImage, setProfileImage] = useState(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");

  // Fetch user data from AsyncStorage on component mount
  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem("userData");
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          setUsername(parsedUserData.username || "");
          setEmail(parsedUserData.email || "");
          if (parsedUserData.profileImage) {
            setProfileImage(parsedUserData.profileImage);
          }
        }
      } catch (error) {
        console.error("Error loading user data:", error);
      }
    };

    loadUserData();
  }, []);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (!result.canceled) {
      setProfileImage(result.assets[0].uri);

      // Save the updated profile image
      try {
        const userData = await AsyncStorage.getItem("userData");
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          parsedUserData.profileImage = result.assets[0].uri;
          await AsyncStorage.setItem(
            "userData",
            JSON.stringify(parsedUserData)
          );
        }
      } catch (error) {
        console.error("Error updating profile image:", error);
      }
    }
  };
  // const handleLogout = async () => {
  //   // Clear user data from AsyncStorage on logout
  //   await AsyncStorage.removeItem("userData");
  //   navigation.navigate("Login");
  // };
  // Replace your existing handleLogout function with this:
  // const handleLogout = async () => {
  //   try {
  //     console.log("🔓 User initiated logout");

  //     // Show confirmation (optional)
  //     // Alert.alert(
  //     //   "Logout",
  //     //   "Are you sure you want to logout?",
  //     //   [
  //     //     { text: "Cancel", style: "cancel" },
  //     //     { text: "Logout", onPress: performLogout }
  //     //   ]
  //     // );

  //     // Or directly logout:
  //     await performLogout();
  //   } catch (error) {
  //     console.error("❌ Error during logout:", error);
  //     navigation.navigate("Login");
  //   }
  // };
  // const performLogout = async () => {
  //   try {
  //     // Disconnect WebSocket
  //     if (webSocketManager.isSocketConnected()) {
  //       webSocketManager.disconnect();
  //       console.log("🔌 WebSocket disconnected");
  //     }

  //     // Clear all authentication data
  //     await AsyncStorage.removeItem("userData");
  //     await TokenManager.removeToken();

  //     console.log("✅ User data cleared successfully");

  //     // Navigate to login screen and reset navigation stack
  //     navigation.reset({
  //       index: 0,
  //       routes: [{ name: "Login" }],
  //     });
  //   } catch (error) {
  //     console.error("❌ Error clearing user data:", error);
  //     // Still navigate to login
  //     navigation.navigate("Login");
  //   }
  // };
  const handleLogout = async () => {
    try {
      await TokenManager.clearAllAuthData();
      // Disconnect WebSocket if connected
      webSocketManager.disconnect();

      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch (error) {
      console.error("Logout error:", error);
    }
  };
  // if (!fontsLoaded) {
  //   return <AppLoading />;
  // }
  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={theme.gradients.main}
      style={SettingsStyles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={SettingsStyles.container}>
        {/* Header */}
        <View style={SettingsStyles.header}>
          <TouchableOpacity
            style={SettingsStyles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={SettingsStyles.headerTitle}>Settings</Text>
        </View>

        <ScrollView style={SettingsStyles.contentContainer}>
          {/* Profile Section */}
          <View style={SettingsStyles.profileSection}>
            <TouchableOpacity
              style={SettingsStyles.profileImageContainer}
              onPress={pickImage}
            >
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  style={SettingsStyles.profileImage}
                />
              ) : (
                <View style={SettingsStyles.profileImagePlaceholder}>
                  <Icon name="person" size={50} color="#ccc" />
                </View>
              )}
              <TouchableOpacity
                style={SettingsStyles.editButton}
                onPress={pickImage}
              >
                <Icon name="edit" size={16} color="#FFF" />
              </TouchableOpacity>
            </TouchableOpacity>
            <Text style={SettingsStyles.userName}>{username || "User"}</Text>
            <Text style={SettingsStyles.userEmail}>
              {email || "user@example.com"}
            </Text>
          </View>

          {/* Options Section */}
          <View style={SettingsStyles.optionsSection}>
            <TouchableOpacity style={SettingsStyles.optionItem}>
              <View style={SettingsStyles.optionIconContainer}>
                <Icon name="person" size={24} color="#333" />
              </View>
              <View style={SettingsStyles.optionTextContainer}>
                <Text style={SettingsStyles.optionTitle}>Profile</Text>
                <Text style={SettingsStyles.optionDescription}>
                  Edit your personal information
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={SettingsStyles.separator} />

            <TouchableOpacity style={SettingsStyles.optionItem}>
              <View style={SettingsStyles.optionIconContainer}>
                <Icon name="info" size={24} color="#333" />
              </View>
              <View style={SettingsStyles.optionTextContainer}>
                <Text style={SettingsStyles.optionTitle}>About Us</Text>
                <Text style={SettingsStyles.optionDescription}>
                  Learn more about our app
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={SettingsStyles.separator} />

            <TouchableOpacity style={SettingsStyles.optionItem}>
              <View style={SettingsStyles.optionIconContainer}>
                <Icon name="notifications" size={24} color="#333" />
              </View>
              <View style={SettingsStyles.optionTextContainer}>
                <Text style={SettingsStyles.optionTitle}>Notifications</Text>
                <Text style={SettingsStyles.optionDescription}>
                  Manage notification settings
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={SettingsStyles.separator} />

            <TouchableOpacity style={SettingsStyles.optionItem}>
              <View style={SettingsStyles.optionIconContainer}>
                <Icon name="security" size={24} color="#333" />
              </View>
              <View style={SettingsStyles.optionTextContainer}>
                <Text style={SettingsStyles.optionTitle}>
                  Privacy & Security
                </Text>
                <Text style={SettingsStyles.optionDescription}>
                  Manage your privacy settings
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={SettingsStyles.separator} />

            <TouchableOpacity
              style={[SettingsStyles.optionItem, SettingsStyles.logoutOption]}
              onPress={handleLogout}
            >
              <View
                style={[
                  SettingsStyles.optionIconContainer,
                  SettingsStyles.logoutIcon,
                ]}
              >
                <Icon name="logout" size={24} color="#d8366f" />
              </View>
              <View style={SettingsStyles.optionTextContainer}>
                <Text
                  style={[
                    SettingsStyles.optionTitle,
                    SettingsStyles.logoutText,
                  ]}
                >
                  Logout
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Navbar */}
        <View style={SettingsStyles.navbar}>
          <TouchableOpacity
            style={SettingsStyles.navButton}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Home")}
          >
            <FontAwesome5 name="home" size={50} color="#696969" />
          </TouchableOpacity>
          <TouchableOpacity
            style={SettingsStyles.chatButton}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("ChatBox")}
          >
            <View style={SettingsStyles.chatIconContainer}>
              <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={SettingsStyles.navButton}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Settings")}
          >
            <Ionicons name="settings" size={50} color="#696969" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};
export default SettingsScreen;
