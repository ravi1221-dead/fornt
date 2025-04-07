import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, SafeAreaView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from 'expo-app-loading';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { theme, globalStyles, signupStyles } from './GlobalStyles';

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
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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
    const apiUrl = Platform.OS === 'ios' 
      ? 'http://localhost:8080' 
      : 'http://10.0.2.2:8080'; // For Android emulator

      console.log(`Attempting to connect to: ${apiUrl}/api/signUp`);
  
    // Proceed with API request if validation passes
    try {
      const response = await axios.post(`${apiUrl}/api/signUp`, {
        username,
        email,
        password,
        confirmPassword
      });
  
      // Save user data to AsyncStorage
      const userData = {
        username,
        email,
        profileImage: null
      };
      
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
  
      //response from backend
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
      colors={theme.gradients.main}
      style={globalStyles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={signupStyles.container}>
        <View style={signupStyles.header}>
          <Text style={signupStyles.title}>Say It Here!</Text>
          <View style={signupStyles.illustrationContainer}>
            <Image source={require('./assets/image.png')} style={signupStyles.illustration} resizeMode="contain" />
          </View>
        </View>

        <View style={signupStyles.formContainer}>
          <View style={[
            signupStyles.inputContainer, 
            errors.username && { borderColor: theme.colors.error, borderWidth: 2 }
          ]}>
            <Icon name="person" size={20} color={theme.colors.lightText} style={signupStyles.inputIcon} />
            <TextInput
              style={signupStyles.input}
              placeholder='Username'
              value={username}
              onChangeText={setUsername}
              autoCapitalize='none'
            />
          </View>
          {errors.username && <Text style={signupStyles.errorText}>{errors.username}</Text>}

          <View style={[
            signupStyles.inputContainer, 
            errors.email && { borderColor: theme.colors.error, borderWidth: 2 }
          ]}>
            <Icon name="email" size={20} color={theme.colors.lightText} style={signupStyles.inputIcon} />
            <TextInput
              style={signupStyles.input}
              placeholder='Email'
              value={email}
              onChangeText={setEmail}
              autoCapitalize='none'
              keyboardType='email-address'
            />
          </View>
          {errors.email && <Text style={signupStyles.errorText}>{errors.email}</Text>}

          <View style={[
            signupStyles.inputContainer, 
            errors.password && { borderColor: theme.colors.error, borderWidth: 2 }
          ]}>
            <Icon name="lock" size={20} color={theme.colors.lightText} style={signupStyles.inputIcon} />
            <TextInput
              style={signupStyles.input}
              placeholder='Password'
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>
          {errors.password && <Text style={signupStyles.errorText}>{errors.password}</Text>}

          <View style={[
            signupStyles.inputContainer, 
            errors.confirmPassword && { borderColor: theme.colors.error, borderWidth: 2 }
          ]}>
            <Icon name="lock" size={20} color={theme.colors.lightText} style={signupStyles.inputIcon} />
            <TextInput
              style={signupStyles.input}
              placeholder='Confirm Password'
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />
          </View>
          {errors.confirmPassword && <Text style={signupStyles.errorText}>{errors.confirmPassword}</Text>}

          <TouchableOpacity style={signupStyles.loginButton} onPress={handleSignUp}>
            <Text style={signupStyles.loginButtonText}>Sign Up</Text>
          </TouchableOpacity>

          <View style={signupStyles.signupContainer}>
            <Text style={signupStyles.noAccountText}>Already Have An Account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={signupStyles.signupText}>Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};

export default SignUpScreen;