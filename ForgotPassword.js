import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, SafeAreaView, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';
import { theme, globalStyles, ForgotPasswordStyles } from './GlobalStyles';

const ForgotPassword = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [errors, setErrors] = useState({
    email: '',
    otp: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Countdown timer for resending OTP
  React.useEffect(() => {
    let interval;
    if (otpSent && timer > 0) {
      interval = setInterval(() => {
        setTimer((prevTimer) => prevTimer - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpSent, timer]);

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const checkEmailAndSendOTP = async () => {
    // Clear previous errors
    setErrors({ ...errors, email: '' });
    
    // Validate email format
    if (!email) {
      setErrors({ ...errors, email: 'Email is required' });
      return;
    }
    
    if (!validateEmail(email)) {
      setErrors({ ...errors, email: 'Please enter a valid email address' });
      return;
    }
    
    setLoading(true);
    try {
      // First check if the email exists in the database
      const checkResponse = await axios.post("http://localhost:5001/check-email", { email });
      
      if (!checkResponse.data.exists) {
        setErrors({ ...errors, email: 'This email is not registered in our system' });
        setLoading(false);
        return;
      }
      
      // If email exists, proceed to send OTP
      const response = await axios.post("http://localhost:5001/send-otp", { email });
      
      if (response.data.success) {
        setOtpSent(true);
        setTimer(60);
        Alert.alert("OTP Sent", "An OTP has been sent to your email address.");
      } else {
        Alert.alert("Error", response.data.message || "Failed to send OTP. Please try again.");
      }
    } catch (error) {
      console.error(error);
      if (error.response) {
        if (error.response.status === 404) {
          setErrors({ ...errors, email: 'This email is not registered in our system' });
        } else {
          Alert.alert("Error", error.response.data?.message || "Something went wrong. Please try again.");
        }
      } else {
        Alert.alert("Error", "Failed to connect to the server. Please check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    // Clear previous errors
    setErrors({ ...errors, otp: '' });
    
    // Validate OTP
    if (!otp) {
      setErrors({ ...errors, otp: 'OTP is required' });
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post("http://localhost:5001/verify-otp", { email, otp });
      
      if (response.data.success) {
        setOtpVerified(true);
        Alert.alert("OTP Verified", "Please set your new password.");
      } else {
        setErrors({ ...errors, otp: 'Invalid OTP. Please try again.' });
      }
    } catch (error) {
      console.error(error);
      if (error.response && error.response.status === 400) {
        setErrors({ ...errors, otp: 'Invalid or expired OTP. Please try again.' });
      } else {
        Alert.alert("Error", "Failed to verify OTP. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    // Clear previous errors
    setErrors({
      ...errors,
      newPassword: '',
      confirmPassword: ''
    });

    // Validate passwords
    const newErrors = {};
    
    if (!newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (newPassword.length < 6) {
      newErrors.newPassword = 'Password must be at least 6 characters';
    }
    
    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    
    if (Object.keys(newErrors).length > 0) {
      setErrors({ ...errors, ...newErrors });
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post("http://localhost:5001/reset-password", {
        email,
        otp,
        newPassword
      });
      
      if (response.data.success) {
        Alert.alert(
          "Password Reset Successful",
          "Your password has been reset successfully. Please login with your new password.",
          [
            { text: "OK", onPress: () => navigation.navigate('Login') }
          ]
        );
      } else {
        Alert.alert("Error", response.data.message || "Failed to reset password. Please try again.");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const renderEmailSection = () => (
    <>
      <Text style={ForgotPasswordStyles.sectionTitle}>Forgot Password</Text>
      <Text style={ForgotPasswordStyles.instructions}>
        Enter your registered email address below to receive a password reset code
      </Text>
      
      <View style={[
        ForgotPasswordStyles.inputContainer,
        errors.email && { borderColor: 'red', borderWidth: 2 }
      ]}>
        <Icon name="email" size={20} color="#888" style={ForgotPasswordStyles.inputIcon} />
        <TextInput
          style={ForgotPasswordStyles.input}
          placeholder="Email Address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>
      {errors.email && <Text style={ForgotPasswordStyles.errorText}>{errors.email}</Text>}
      
      <TouchableOpacity 
        style={ForgotPasswordStyles.button} 
        onPress={checkEmailAndSendOTP}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={ForgotPasswordStyles.buttonText}>Send Reset Code</Text>
        )}
      </TouchableOpacity>
    </>
  );

  const renderOTPSection = () => (
    <>
      <Text style={ForgotPasswordStyles.sectionTitle}>Enter OTP</Text>
      <Text style={ForgotPasswordStyles.instructions}>
        We've sent a one-time password to your email: {email}
      </Text>
      
      <View style={[
        ForgotPasswordStyles.inputContainer,
        errors.otp && { borderColor: 'red', borderWidth: 2 }
      ]}>
        <Icon name="lock" size={20} color="#888" style={ForgotPasswordStyles.inputIcon} />
        <TextInput
          style={ForgotPasswordStyles.input}
          placeholder="Enter OTP"
          value={otp}
          onChangeText={setOtp}
          keyboardType="number-pad"
          maxLength={6}
        />
      </View>
      {errors.otp && <Text style={ForgotPasswordStyles.errorText}>{errors.otp}</Text>}
      
      <TouchableOpacity 
        style={ForgotPasswordStyles.button} 
        onPress={verifyOTP}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={ForgotPasswordStyles.buttonText}>Verify OTP</Text>
        )}
      </TouchableOpacity>
      
      {otpSent && (
        <View style={ForgotPasswordStyles.resendContainer}>
          {timer > 0 ? (
            <Text style={ForgotPasswordStyles.timerText}>Resend OTP in {timer}s</Text>
          ) : (
            <TouchableOpacity onPress={checkEmailAndSendOTP} disabled={loading}>
              <Text style={ForgotPasswordStyles.resendText}>Resend OTP</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );

  const renderPasswordResetSection = () => (
    <>
      <Text style={ForgotPasswordStyles.sectionTitle}>Reset Password</Text>
      <Text style={ForgotPasswordStyles.instructions}>
        Enter your new password below
      </Text>
      
      <View style={[
        ForgotPasswordStyles.inputContainer,
        errors.newPassword && { borderColor: 'red', borderWidth: 2 }
      ]}>
        <Icon name="lock" size={20} color="#888" style={ForgotPasswordStyles.inputIcon} />
        <TextInput
          style={ForgotPasswordStyles.input}
          placeholder="New Password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
      </View>
      {errors.newPassword && <Text style={ForgotPasswordStyles.errorText}>{errors.newPassword}</Text>}
      
      <View style={[
        ForgotPasswordStyles.inputContainer,
        errors.confirmPassword && { borderColor: 'red', borderWidth: 2 }
      ]}>
        <Icon name="lock" size={20} color="#888" style={ForgotPasswordStyles.inputIcon} />
        <TextInput
          style={ForgotPasswordStyles.input}
          placeholder="Confirm Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />
      </View>
      {errors.confirmPassword && <Text style={ForgotPasswordStyles.errorText}>{errors.confirmPassword}</Text>}
      
      <TouchableOpacity 
        style={ForgotPasswordStyles.button} 
        onPress={resetPassword}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={ForgotPasswordStyles.buttonText}>Reset Password</Text>
        )}
      </TouchableOpacity>
    </>
  );

  const renderContent = () => {
    if (!otpSent) {
      return renderEmailSection();
    } else if (!otpVerified) {
      return renderOTPSection();
    } else {
      return renderPasswordResetSection();
    }
  };

  return (
    <LinearGradient
      colors={[ '#DA70D6','#ADD8E6','#FFFACD','#F8F8FF','#F8F8FF','#FFFACD','#ADD8E6','#DA70D6' ]}
      style={ForgotPasswordStyles.gradientContainer}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <SafeAreaView style={ForgotPasswordStyles.container}>
        <View style={ForgotPasswordStyles.header}>
          <TouchableOpacity 
            style={ForgotPasswordStyles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={ForgotPasswordStyles.headerTitle}>Forgot Password</Text>
        </View>
        
        <View style={ForgotPasswordStyles.formContainer}>
          {renderContent()}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};
export default ForgotPassword;