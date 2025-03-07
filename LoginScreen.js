import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, SafeAreaView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from 'expo-app-loading';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

    try {
      const response = await axios.post("http://localhost:5001/login", { email, password });
  
      if (response.data.success) {
        const { username, email } = response.data.user; // ✅ Get username & email
  
        // ✅ Store username & email in AsyncStorage
        const userData = { username, email, profileImage: response.data.profileImage || null };
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
  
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
      colors={[ '#DA70D6','#ADD8E6','#FFFACD','#F8F8FF','#F8F8FF','#FFFACD','#ADD8E6','#DA70D6' ]}
      style={styles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Say  It  Here!</Text>
          <View style={styles.illustrationContainer}>
            <Image 
              source={require('./assets/image.png')} 
              style={styles.illustration} 
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Login Form */}
        <View style={styles.formContainer}>
          <View style={[
            styles.inputContainer, 
            errors.email && { borderColor: 'red', borderWidth: 2 }
          ]}>
            <Icon name="person" size={20} color="#888" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder='Email'
              value={email}
              onChangeText={setEmail}
              autoCapitalize='none'
              keyboardType="email-address"
            />
          </View>
          {errors.email && <Text style={{color: 'red', marginBottom: 10, marginLeft: 20}}>{errors.email}</Text>}
          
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
          {errors.password && <Text style={{color: 'red', marginBottom: 10, marginLeft: 20}}>{errors.password}</Text>}
          
          <TouchableOpacity>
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
                  source={require('./assets/Google-icon.png')} 
                  style={styles.socialIcon} 
                />
              </TouchableOpacity>
            </View>
          </View>
          
          <View style={styles.signupContainer}>
            <Text style={styles.noAccountText}>Don't Have An Account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
              <Text style={styles.signupText}>Sign Up</Text>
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
    fontSize: 70,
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
    borderRadius: 8,
    marginBottom: 15,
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
  forgotPassword: {
    textAlign: 'right',
    color: '#333',
    marginBottom: 20,
    textDecorationLine: 'underline',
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
    fontSize: 26,
    fontWeight: 'bold',
  },
  orContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orText: {
    fontSize: 18,
    fontWeight: 'regular',
    marginRight: 10,
    color: '#333',
  },
  usingText: {
    fontSize: 26,
    marginRight: 10,
    color: '#333',
  },
  socialContainer: {
    flexDirection: 'row',
  },
  socialButton: {
    marginHorizontal: 5,
  },
  socialIcon: {
    width: 24,
    height: 24,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 15,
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
});

export default LoginScreen;