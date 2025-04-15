import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, SafeAreaView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from 'expo-app-loading';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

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
    
    console.log(`${prefix} ${url} - Status: ${status || 'pending'}`);
    if (data) {
      console.log(`Request/Response data:`, data);
    }
  }
};

// Define your API base URL based on platform
const BASE_URL = Platform.select({
  android: Constants.isDevice 
    ? 'http://192.168.1.6:8080'  // Physical Android device
    : 'http://10.0.2.2:8080',    // Android emulator
  ios: Constants.isDevice
    ? 'http://192.168.1.6:8080'  // Physical iOS device
    : 'http://localhost:8080',   // iOS simulator
  web: 'http://localhost:8080',
  default: 'http://127.0.0.1:8080'
});

Logger.info('CONFIG', `API Base URL configured as: ${BASE_URL} for ${Platform.OS} (${Constants.isDevice ? 'physical device' : 'emulator/simulator'})`);

const SignUpScreen = ({ navigation }) => {
  const COMPONENT = 'SignUpScreen';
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

  // Component mount logging
  useEffect(() => {
    Logger.info(COMPONENT, 'Component mounted');
    return () => {
      Logger.info(COMPONENT, 'Component unmounting');
    };
  }, []);

  let [fontsLoaded] = useFonts({
    Knewave_400Regular,
    KolkerBrush_400Regular
  });

  if (!fontsLoaded) {
    Logger.debug(COMPONENT, 'Fonts not loaded yet, showing AppLoading');
    return <AppLoading />;
  }

  // Function to handle signup and send data to backend
  const handleSignUp = async () => {
    Logger.info(COMPONENT, 'Sign up attempt initiated', { username, email });
    
    // Reset previous errors
    setErrors({
      username: '',
      email: '',
      password: '',
      confirmPassword: ''
    });

    // Regex for validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    const usernameRegex = /^[a-zA-Z0-9]{3,}$/;

    // Create a new errors object to track validation
    const newErrors = {};

    // Validate all fields
    if (!username) {
      newErrors.username = 'Username is required';
      Logger.warn(COMPONENT, 'Username validation failed: empty field');
    } else if (!usernameRegex.test(username)) {
      newErrors.username = 'Username must contain only letters & numbers';
      Logger.warn(COMPONENT, 'Username validation failed: invalid format', { username });
    }

    if (!email) {
      newErrors.email = 'Email is required';
      Logger.warn(COMPONENT, 'Email validation failed: empty field');
    } else if (!emailRegex.test(email)) {
      newErrors.email = 'Enter a valid email address';
      Logger.warn(COMPONENT, 'Email validation failed: invalid format', { email });
    }

    if (!password) {
      newErrors.password = 'Password is required';
      Logger.warn(COMPONENT, 'Password validation failed: empty field');
    } else if (!passwordRegex.test(password)) {
      newErrors.password = 'Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character';
      Logger.warn(COMPONENT, 'Password validation failed: does not meet complexity requirements');
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Confirm Password is required';
      Logger.warn(COMPONENT, 'Confirm password validation failed: empty field');
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
      Logger.warn(COMPONENT, 'Confirm password validation failed: passwords do not match');
    }

    // If there are any errors, update the state and stop
    if (Object.keys(newErrors).length > 0) {
      Logger.warn(COMPONENT, 'Form validation failed', newErrors);
      setErrors(newErrors);
      return;
    }

    Logger.info(COMPONENT, 'Form validation passed, attempting API signup');

    // Proceed with API request if validation passes
    try {
      const url = `${BASE_URL}/signup`;
      const data = {
        username,
        email,
        password,
        confirmPassword,
      };
      
      Logger.api('POST', url, { 
        username, 
        email, 
        password: '******', 
        confirmPassword: '******' 
      });
      
      const response = await axios.post(url, data);
      Logger.api('POST', url, { success: !!response.data.message }, response.status);
      
      Logger.info(COMPONENT, 'Signup successful', { username, email });

      // Save user data to AsyncStorage
      const userData = {
        username,
        email,
        profileImage: null
      };

      Logger.debug(COMPONENT, 'Saving user data to AsyncStorage');
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      Logger.debug(COMPONENT, 'User data saved successfully');

      Alert.alert("Success", response.data.message);
      Logger.info(COMPONENT, 'Navigating to Login screen after successful signup');
      navigation.navigate("Login"); // Navigate to login after successful signup
    } catch (error) {
      // Check for specific error scenarios
      if (error.response) {
        if (error.response.status === 409) {
          // Username or email already exists
          if (error.response.data.includes('username')) {
            Logger.error(COMPONENT, 'Signup failed: Username already taken', error);
            setErrors(prev => ({...prev, username: 'Username is already taken'}));
          }
          if (error.response.data.includes('email')) {
            Logger.error(COMPONENT, 'Signup failed: Email already registered', error);
            setErrors(prev => ({...prev, email: 'Email is already registered'}));
          }
        } else {
          Logger.error(COMPONENT, 'Signup failed: Server error', error);
          Alert.alert("Error", "Failed to sign up. Try again.");
        }
      } else {
        Logger.error(COMPONENT, 'Signup failed: Unexpected error', error);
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
