import React, { useState, useEffect } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import * as ImagePicker from 'expo-image-picker';
import AppLoading from 'expo-app-loading';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SettingsScreen = ({ navigation, route }) => {
  // Load custom fonts
  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular
  });

  // State for user data
  const [profileImage, setProfileImage] = useState(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  // Fetch user data from AsyncStorage on component mount
  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          setUsername(parsedUserData.username || '');
          setEmail(parsedUserData.email || '');
          if (parsedUserData.profileImage) {
            setProfileImage(parsedUserData.profileImage);
          }
        }
      } catch (error) {
        console.error('Error loading user data:', error);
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
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          parsedUserData.profileImage = result.assets[0].uri;
          await AsyncStorage.setItem('userData', JSON.stringify(parsedUserData));
        }
      } catch (error) {
        console.error('Error updating profile image:', error);
      }
    }
  };

  const handleLogout = async () => {
    // Clear user data from AsyncStorage on logout
    await AsyncStorage.removeItem('userData');
    navigation.navigate("Login");
  };

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  return (
    <LinearGradient
      colors={['#FFB6C1', '#ADD8E6', '#F8F8FF', '#F8F8FF', '#ADD8E6', '#FFB6C1']}
      style={styles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        <ScrollView style={styles.contentContainer}>
          {/* Profile Section */}
          <View style={styles.profileSection}>
            <TouchableOpacity style={styles.profileImageContainer} onPress={pickImage}>
              {profileImage ? (
                <Image 
                  source={{ uri: profileImage }} 
                  style={styles.profileImage} 
                />
              ) : (
                <View style={styles.profileImagePlaceholder}>
                  <Icon name="person" size={50} color="#ccc" />
                </View>
              )}
              <TouchableOpacity style={styles.editButton} onPress={pickImage}>
                <Icon name="edit" size={16} color="#FFF" />
              </TouchableOpacity>
            </TouchableOpacity>
            <Text style={styles.userName}>{username || 'User'}</Text>
            <Text style={styles.userEmail}>{email || 'user@example.com'}</Text>
          </View>

          {/* Options Section */}
          <View style={styles.optionsSection}>
            <TouchableOpacity style={styles.optionItem}>
              <View style={styles.optionIconContainer}>
                <Icon name="person" size={24} color="#333" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Profile</Text>
                <Text style={styles.optionDescription}>Edit your personal information</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={styles.separator} />
            
            <TouchableOpacity style={styles.optionItem}>
              <View style={styles.optionIconContainer}>
                <Icon name="info" size={24} color="#333" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>About Us</Text>
                <Text style={styles.optionDescription}>Learn more about our app</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>
            
            <View style={styles.separator} />

            <TouchableOpacity style={styles.optionItem}>
              <View style={styles.optionIconContainer}>
                <Icon name="notifications" size={24} color="#333" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Notifications</Text>
                <Text style={styles.optionDescription}>Manage notification settings</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>

            <View style={styles.separator} />

            <TouchableOpacity style={styles.optionItem}>
              <View style={styles.optionIconContainer}>
                <Icon name="security" size={24} color="#333" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Privacy & Security</Text>
                <Text style={styles.optionDescription}>Manage your privacy settings</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#888" />
            </TouchableOpacity>
            
            <View style={styles.separator} />

            <TouchableOpacity 
              style={[styles.optionItem, styles.logoutOption]}
              onPress={handleLogout}
            >
              <View style={[styles.optionIconContainer, styles.logoutIcon]}>
                <Icon name="logout" size={24} color="#d8366f" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={[styles.optionTitle, styles.logoutText]}>Logout</Text>
              </View>
            </TouchableOpacity>
          </View>
        </ScrollView>
        
        {/* Navbar */}
        <View style={styles.navbar}>
          <TouchableOpacity 
            style={styles.navButton} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Home")}
          >
            <FontAwesome5 name="home" size={50} color="#696969" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.chatButton} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("ChatBox")}
            
          >
            <View style={styles.chatIconContainer}>
              <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.navButton} 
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

const styles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginLeft: 15,
    color: '#333',
  },
  contentContainer: {
    flex: 1,
    marginBottom: 80, // Added to prevent content from being hidden behind navbar
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  profileImageContainer: {
    position: 'relative',
    marginBottom: 15,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: '#f0f0f0',
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: '#00BFFF',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 16,
    color: '#666',
  },
  optionsSection: {
    paddingHorizontal: 30,
    paddingBottom: 30,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 3,
  },
  optionDescription: {
    fontSize: 14,
    color: '#888',
  },
  separator: {
    height: 1,
    backgroundColor: '#E5E5E5',
    marginVertical: 5,
  },
  logoutOption: {
    marginTop: 20,
  },
  logoutIcon: {
    backgroundColor: '#ffe5ec',
  },
  logoutText: {
    color: '#d8366f',
    fontWeight: 'bold',
  },
  navbar: { 
    position: "absolute",
    bottom: 10,
    width: "100%",
    flexDirection: "row", 
    justifyContent: "space-around", 
    paddingHorizontal: 5, 
    paddingVertical: 15,
    borderTopWidth: 0,
    borderTopColor: "#ddd",
   
    borderRadius: 10, // Added for rounded corners
    marginHorizontal: 10, // Added for margin from edges
  },
  navButton: { 
    alignItems: "center" 
  },
  chatButton: {
    width: 75, 
    height: 55, 
    borderRadius: 50, 
    backgroundColor: "#696969", 
    justifyContent: "center", 
    alignItems: "center", 
    elevation: 10 
  },
  chatIconContainer: {
    justifyContent: "center",
    alignItems: "center",
  }
});

export default SettingsScreen;