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
import { theme, globalStyles, loginStyles } from './GlobalStyles'; // Import the centralized styles

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({
    email: '',
    password: ''
  });

  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular
  });

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  const handleLogin = async () => {
    setErrors({ email: '', password: '' });
    const newErrors = {};

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Enter a valid email';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    const apiUrl = Platform.OS === 'ios' 
    ? 'http://localhost:8080' 
    : 'http://10.0.2.2:8080'; // For Android emulator
    
    try {
      const response = await axios.post(`${apiUrl}/api/login`, { email, password });
    
      // The backend returns { message, user: { email, role }, redirect }
      if (response.data.message === "Login successful!") {
        const { email, role } = response.data.user;
        
        // Store user data in AsyncStorage
        const userData = { email, role };
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        console.log("Login response:", response.data);
        
        // Navigate based on response
        navigation.navigate('Home');
      }
    } 
    catch (error) {
      if (error.response) {
        if (error.response.status === 401) {
          Alert.alert("Login Failed", "Invalid email or password. Please try again.");
        } else if (error.response.status === 404) {
          Alert.alert("Login Failed", "Email not registered. Please sign up first.");
        } else {
          Alert.alert("Error", "An unexpected error occurred. Please try again.");
        }
      } else if (error.request) {
        Alert.alert("Network Error", "Unable to connect to the server. Please check your internet connection.");
      } else {
        console.error('Error', error.message);
        Alert.alert("Error", "An unexpected error occurred. Please try again.");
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
      <SafeAreaView style={globalStyles.container}>
        {/* Header */}
        <View style={loginStyles.header}>
          <Text style={loginStyles.title}>Say  It  Here!</Text>
          <View style={loginStyles.illustrationContainer}>
            <Image 
              source={require('./assets/image.png')} 
              style={loginStyles.illustration} 
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Login Form */}
        <View style={loginStyles.formContainer}>
          <View style={[
            loginStyles.inputContainer, 
            errors.email && loginStyles.inputError
          ]}>
            <Icon name="person" size={20} color={theme.colors.lightText} style={loginStyles.inputIcon} />
            <TextInput
              style={loginStyles.input}
              placeholder='Email'
              value={email}
              onChangeText={setEmail}
              autoCapitalize='none'
              keyboardType="email-address"
            />
          </View>
          {errors.email && <Text style={loginStyles.errorText}>{errors.email}</Text>}
          
          <View style={[
            loginStyles.inputContainer, 
            errors.password && loginStyles.inputError
          ]}>
            <Icon name="lock" size={20} color={theme.colors.lightText} style={loginStyles.inputIcon} />
            <TextInput
              style={loginStyles.input}
              placeholder='Password'
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>
          {errors.password && <Text style={loginStyles.errorText}>{errors.password}</Text>}
          
          <TouchableOpacity>
            <Text style={loginStyles.forgotPassword}>Forgot Password?</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={loginStyles.loginButton} 
            onPress={handleLogin}
          >
            <Text style={loginStyles.loginButtonText}>Login</Text>
          </TouchableOpacity>
          
          <View style={loginStyles.orContainer}>
            <Text style={loginStyles.orText}>or Login</Text>
            <Text style={loginStyles.usingText}>Using</Text>
            <View style={loginStyles.socialContainer}>
              <TouchableOpacity style={loginStyles.socialButton}>
                <Image 
                  source={require('./assets/Google-icon.png')} 
                  style={loginStyles.socialIcon} 
                />
              </TouchableOpacity>
            </View>
          </View>
          
          <View style={loginStyles.signupContainer}>
            <Text style={loginStyles.noAccountText}>Don't Have An Account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
              <Text style={loginStyles.signupText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};

export default LoginScreen;