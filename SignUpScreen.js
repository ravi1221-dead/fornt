import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, SafeAreaView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from 'expo-app-loading';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const SignUpScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // New state for tracking validation errors
  const [errors, setErrors] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular
  });

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  // Function to handle signup and send data to backend
  const handleSignUp = async () => {
    // Reset previous errors
    setErrors({
      username: '',
      email: '',
      password: '',
      confirmPassword: ''
    });

    // Regex for email validation
    const emailRegex = /^[^\s@]+@(gmail\.com|yahoo\.com)$/i;

    // Regex for password validation (8+ chars, 1 uppercase, 1 lowercase, 1 number, 1 special char)
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    // Regex for username validation (letters & numbers only, at least 3 chars)
    const usernameRegex = /^[a-zA-Z0-9]{3,}$/;
  
    // Create a new errors object to track validation
    const newErrors = {};
  
    // Check if all fields are filled
    if (!username) newErrors.username = 'Username is required';
    else if (!usernameRegex.test(username)) 
      newErrors.username = 'Username must contain only letters & numbers';
  
    if (!email) newErrors.email = 'Email is required';
    else if (!emailRegex.test(email)) 
      newErrors.email = 'Enter a valid email address';
  
    if (!password) newErrors.password = 'Password is required';
    else if (!passwordRegex.test(password)) 
      newErrors.password = 'Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character';
  
    if (!confirmPassword) newErrors.confirmPassword = 'Confirm Password is required';
    else if (password !== confirmPassword) 
      newErrors.confirmPassword = 'Passwords do not match';
  
    // If there are any errors, update the state and stop
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    const BASE_URL = Platform.select({
      android: Constants.isDevice 
        ? 'http://192.168.1.6:5001'  // Physical Android device
        : 'http://10.0.2.2:5001',    // Android emulator
      ios: Constants.isDevice
        ? 'http://192.168.1.6:5001'  // Physical iOS device
        : 'http://localhost:5001',   // iOS simulator
      web: 'http://localhost:5001',
      default: 'http://127.0.0.1:5001'
    });
  
    // Proceed with API request if validation passes
    try {
      
      const response = await axios.post(`${BASE_URL}/signup`, {
        username,
        email,
        password,
      });
  
      // Save user data to AsyncStorage
      const userData = {
        username,
        email,
        profileImage: null
      };
      
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
  
      Alert.alert("Success", response.data.message);
      navigation.navigate("Login"); // Navigate to login after successful signup
    } catch (error) {
      // Check for specific error scenarios
      if (error.response) {
        if (error.response.status === 409) {
          // Username or email already exists
          if (error.response.data.includes('username')) {
            setErrors(prev => ({...prev, username: 'Username is already taken'}));
          }
          if (error.response.data.includes('email')) {
            setErrors(prev => ({...prev, email: 'Email is already registered'}));
          }
        } else {
          Alert.alert("Error", "Failed to sign up. Try again.");
        }
      } else {
        console.error("Signup Error:", error);
        Alert.alert("Error", "Failed to sign up. Try again.");
      }
    }
  };

  return (
    <LinearGradient
      colors={['#DA70D6', '#ADD8E6', '#FFFACD', '#F8F8FF', '#F8F8FF', '#FFFACD', '#ADD8E6', '#DA70D6']}
      style={styles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Say It Here!</Text>
          <View style={styles.illustrationContainer}>
            <Image source={require('./assets/image.png')} style={styles.illustration} resizeMode="contain" />
          </View>
        </View>

        <View style={styles.formContainer}>
          <View style={[
            styles.inputContainer, 
            errors.username && { borderColor: 'red', borderWidth: 2 }
          ]}>
            <Icon name="person" size={20} color="#888" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder='Username'
              value={username}
              onChangeText={setUsername}
              autoCapitalize='none'
            />
          </View>
          {errors.username && <Text style={styles.errorText}>{errors.username}</Text>}

          <View style={[
            styles.inputContainer, 
            errors.email && { borderColor: 'red', borderWidth: 2 }
          ]}>
            <Icon name="email" size={20} color="#888" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder='Email'
              value={email}
              onChangeText={setEmail}
              autoCapitalize='none'
              keyboardType='email-address'
            />
          </View>
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

          <View style={[
            styles.inputContainer, 
            errors.password && { borderColor: 'red', borderWidth: 2 }
          ]}>
            <Icon name="lock" size={20} color="#888" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder='Password'
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>
          {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}

          <View style={[
            styles.inputContainer, 
            errors.confirmPassword && { borderColor: 'red', borderWidth: 2 }
          ]}>
            <Icon name="lock" size={20} color="#888" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder='Confirm Password'
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />
          </View>
          {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}

          <TouchableOpacity style={styles.loginButton} onPress={handleSignUp}>
            <Text style={styles.loginButtonText}>Sign Up</Text>
          </TouchableOpacity>

          <View style={styles.signupContainer}>
            <Text style={styles.noAccountText}>Already Have An Account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.signupText}>Login</Text>
            </TouchableOpacity>
          </View>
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
    paddingTop: 20,
    paddingBottom: 0,
  },
  title: {
    fontSize: 60,
    fontWeight: 'bold',
    fontFamily: 'KolkerBrush_400Regular',
    paddingLeft: 30,
    paddingTop: 10,
    color: '#041E42',
  },
  illustrationContainer: {
    backgroundColor: '#fbe7e7',
    borderRadius: 20,
    marginHorizontal: 60,
    marginVertical: 15,
    padding: 15,
    alignItems: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D3D3D3',
    borderRadius: 10,
    marginBottom: 10,
    height: 50,
    paddingHorizontal: 20,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 50,
  },
  loginButton: {
    backgroundColor: '#00BFFF',
    borderRadius: 8,
    height: 40,
    width: '40%',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 35,
  },
  loginButtonText: {
    color: '#F8F8FF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 0,
  },
  noAccountText: {
    fontSize: 16,
    color: '#333',
  },
  signupText: {
    fontSize: 16,
    color: '#d8366f',
    fontWeight: 'bold',
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 0,
  }
});

export default SignUpScreen;