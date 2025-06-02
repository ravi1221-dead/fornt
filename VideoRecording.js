import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  StatusBar, 
  Alert, 
  ActivityIndicator,
  SafeAreaView,
  Platform
} from 'react-native';
// Fix import statement for Camera
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';

// Configuration for different environments
const DEV_API_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'https://sayit-here.com//api'  // Physical Android device (removed double slash)
    : 'https://sayit-here.com//api'      // Android emulator
  : Constants.isDevice
    ? 'https://sayit-here.com//api'   // Physical iOS device
    : 'https://sayit-here.com//api';    // iOS simulator

// Production API URL - update this with your actual production URL
const PROD_API_URL = 'https://sayit-here.com//api';

// Use environment variables if available, otherwise select based on __DEV__ flag
const API_BASE_URL = process.env.REACT_APP_API_URL || (__DEV__ ? DEV_API_URL : PROD_API_URL);

// For debugging only
console.log(`Using API endpoint: ${API_BASE_URL}`);

// Define upload URL properly
const uploadVideoUrl = `${API_BASE_URL}/upload-video`;

const VideoRecording = () => {
  const navigation = useNavigation();
  const route = useRoute();
  console.log('started recording');
  
  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const userId = route.params?.userId || 'default';
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  console.log('done taking.details');
  
  // State variables
  const [hasPermission, setHasPermission] = useState(null);
  const [cameraType, setCameraType] = useState('back'); 
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [flashMode, setFlashMode] = useState('off');
  const [processingMessage, setProcessingMessage] = useState('Processing video...');
  console.log('donetaking');
  
  // Refs
  const cameraRef = useRef(null);
  const timerRef = useRef(null);
  
  // Request camera and audio permissions
  useEffect(() => {
    (async () => {
      const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync();
      const { status: audioStatus } = await Audio.requestPermissionsAsync();
      const { status: mediaLibraryStatus } = await MediaLibrary.requestPermissionsAsync();
      
      setHasPermission(
        cameraStatus === 'granted' && 
        audioStatus === 'granted' && 
        mediaLibraryStatus === 'granted'
      );
    })();
    
    return () => {
      // Cleanup
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (isRecording) {
        stopRecording();
      }
    };
  }, []);
  
  // Format recording duration as MM:SS
  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };
  
  // Toggle camera type (front/back)
  const toggleCameraType = () => {
    setCameraType(
      cameraType === 'back' ? 'front' : 'back'
    );
  };
  
  // Toggle flash mode
  const toggleFlashMode = () => {
    setFlashMode(flashMode === 'off' ? 'torch' : 'off');
  };
  
  // Start video recording
  const startRecording = async () => {
    if (!cameraRef.current || isRecording) return;
    
    try {
      setIsRecording(true);
      setRecordingDuration(0);
      
      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      
      // Start recording
      const videoRecordPromise = cameraRef.current.recordAsync({
        maxDuration: 60, // 1 minute max
        mute: false,
        quality: '720p',
      });
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      
      // Wait for recording to finish
      const data = await videoRecordPromise;
      console.log('Video recorded at:', data.uri);
      
      // Process the recorded video
      await processVideo(data.uri);
      
    } catch (error) {
      console.error('Error recording video:', error);
      Alert.alert('Recording Error', 'Failed to record video');
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };
  
  // Stop video recording
  const stopRecording = async () => {
    if (!cameraRef.current || !isRecording) return;
    
    try {
      // Stop recording
      cameraRef.current.stopRecording();
      setIsRecording(false);
      
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
    } catch (error) {
      console.error('Error stopping recording:', error);
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };
  
  // Process recorded video - FIXED VERSION
  const processVideo = async (videoUri) => {
    try {
      setIsProcessing(true);
      setProcessingMessage('Saving video to library...');
  
      // Save to media library first
      await MediaLibrary.saveToLibraryAsync(videoUri);
      console.log('Video saved to library');
  
      // Prepare video metadata
      const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      const messageId = `video-msg-${Date.now()}`;
      const duration = formatDuration(recordingDuration);
  
      // DON'T UPLOAD HERE - just pass the local URI
      console.log('Navigating back to chat with local video URI');
  
      // Reset processing state BEFORE navigation
      setIsProcessing(false);
      setProcessingMessage('Processing video...');
  
      // Navigate back to chat with the LOCAL video URI
      navigation.navigate('ConfidantChatPage', {
        chatId: chatId,
        videoUri: videoUri, // Pass LOCAL URI, not uploaded URL
        videoDuration: duration,
        videoMessageId: messageId,
        userId: userId,
        chatName: chatName,
        confidantNumber: confidantNumber,
        isNewVideo: true
      });
  
    } catch (error) {
      console.error('Error processing video:', error);
      setIsProcessing(false);
      setProcessingMessage('Processing video...');
      Alert.alert('Error', 'Failed to process video: ' + error.message);
    }
  };
  
  // Upload video to server with progress monitoring and enhanced error handling
  const uploadVideo = async (fileUri, messageId) => {
    try {
      console.log(`Uploading video file for message ${messageId} to ${uploadVideoUrl}`);
      
      // Get file info for more accurate metadata
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      console.log('File info:', JSON.stringify(fileInfo, null, 2));
      
      // Extract filename from URI
      const uriParts = fileUri.split('/');
      const fileName = uriParts[uriParts.length - 1];
      console.log('Extracted filename:', fileName);
      
      // Always use fetch for better debugging
      const formData = new FormData();
      
      // Create the file object for FormData
      const fileObject = {
        uri: fileUri,
        type: 'video/mp4',
        name: fileName || `${messageId}.mp4`,
      };
      
      console.log('File object for upload:', JSON.stringify(fileObject, null, 2));
      
      formData.append('video', fileObject);
      formData.append('chatId', chatId);
      formData.append('messageId', messageId);
      formData.append('userId', userId);
      
      console.log('FormData prepared, making request...');
      
      // Test connectivity first
      try {
        const testResponse = await fetch(uploadVideoUrl.replace('/upload-video', '/'), {
          method: 'GET',
          timeout: 5000,
        });
        console.log('Connectivity test status:', testResponse.status);
      } catch (connectError) {
        console.error('Connectivity test failed:', connectError);
        throw new Error('Cannot connect to server');
      }
      
      // Set timeout to 60 seconds for video upload
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log('Upload timeout triggered');
        controller.abort();
      }, 60000);
      
      console.log('Making upload request to:', uploadVideoUrl);
      
      const response = await fetch(uploadVideoUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'Accept': 'application/json',
          // Don't set Content-Type for FormData, let the browser set it with boundary
        },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      console.log('Response status:', response.status);
      console.log('Response headers:', JSON.stringify([...response.headers.entries()], null, 2));
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error response:', errorText);
        console.error('Response status:', response.status, response.statusText);
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }
      
      const responseText = await response.text();
      console.log('Raw response:', responseText);
      
      let result;
      try {
        result = JSON.parse(responseText);
        console.log('Parsed response:', JSON.stringify(result, null, 2));
      } catch (parseError) {
        console.error('Failed to parse JSON response:', parseError);
        console.log('Response was:', responseText);
        throw new Error('Invalid JSON response from server');
      }
      
      if (result.success) {
        console.log('Video upload successful, URL:', result.url);
        return result.url || result.videoUrl;
      } else {
        console.error('Upload failed according to response:', result);
        throw new Error(result.message || result.error || 'Upload failed');
      }
      
    } catch (error) {
      console.error('Video upload error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack,
      });
      
      // Handle specific errors
      if (error.name === 'AbortError' || error.message.includes('timeout')) {
        console.log('Upload timeout - continuing with local video');
        Alert.alert(
          'Upload Timeout',
          'The video upload is taking too long. The video will be saved locally.',
          [{ text: 'OK' }]
        );
      } else if (error.message && (error.message.includes('network') || error.message.includes('connect'))) {
        console.log('Network error - continuing with local video');
        Alert.alert(
          'Network Error',
          'Unable to connect to the server. Check your internet connection. The video will be saved locally.',
          [{ text: 'OK' }]
        );
      } else {
        console.log('Upload failed - continuing with local video');
        Alert.alert(
          'Upload Failed',
          `Upload error: ${error.message}. The video will be saved locally.`,
          [{ text: 'OK' }]
        );
      }
      
      // Return the local URI to continue with local video
      return fileUri;
    }
  };
  
  // Check permission status
  if (hasPermission === null) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={styles.text}>Requesting camera permissions...</Text>
      </View>
    );
  }
  
  if (hasPermission === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>No access to camera. Please enable permissions in settings.</Text>
        <TouchableOpacity 
          style={styles.button}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }
  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <Camera
        ref={cameraRef}
        style={styles.camera}
        type={cameraType}
        flashMode={flashMode}
        ratio="16:9"
      >
        <View style={styles.topControls}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.cameraControls}>
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={toggleCameraType}
              disabled={isRecording}
            >
              <MaterialIcons 
                name="flip-camera-ios" 
                size={24} 
                color={isRecording ? "#999" : "#fff"} 
              />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={toggleFlashMode}
              disabled={isRecording || cameraType === 'front'}
            >
              <MaterialIcons 
                name={flashMode === 'off' ? "flash-off" : "flash-on"} 
                size={24} 
                color={(isRecording || cameraType === 'front') ? "#999" : "#fff"} 
              />
            </TouchableOpacity>
          </View>
        </View>
        
        {isRecording && (
          <View style={styles.durationContainer}>
            <View style={styles.recordingIndicator} />
            <Text style={styles.durationText}>{formatDuration(recordingDuration)}</Text>
          </View>
        )}
        
        <View style={styles.bottomControls}>
          <TouchableOpacity
            style={isRecording ? styles.stopButton : styles.recordButton}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
          >
            {isRecording ? (
              <FontAwesome5 name="stop" size={20} color="#fff" />
            ) : (
              <View style={styles.recordButtonInner} />
            )}
          </TouchableOpacity>
        </View>
      </Camera>
      
      {isProcessing && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator size="large" color="#ADD8E6" />
          <Text style={styles.processingText}>{processingMessage}</Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  backButton: {
    padding: 5,
  },
  cameraControls: {
    flexDirection: 'row',
  },
  controlButton: {
    padding: 5,
    marginLeft: 15,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  recordButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  recordButtonInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ff0000',
  },
  stopButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#ff0000',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  text: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    margin: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#4682B4',
    padding: 10,
    borderRadius: 5,
    margin: 20,
    alignItems: 'center',
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignSelf: 'center',
    borderRadius: 15,
    position: 'absolute',
    top: 80,
  },
  recordingIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff0000',
    marginRight: 6,
  },
  durationText: {
    color: '#fff',
    fontSize: 16,
  },
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 20,
  },
});

export default VideoRecording;