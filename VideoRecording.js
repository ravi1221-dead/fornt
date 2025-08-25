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
  Platform,
  Animated
} from 'react-native';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';

const DEV_API_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'https://sayit-here.com/api'
    : 'https://sayit-here.com/api'
  : Constants.isDevice
    ? 'https://sayit-here.com/api'
    : 'https://sayit-here.com/api';

const PROD_API_URL = 'https://sayit-here.com/api';
const API_BASE_URL = process.env.REACT_APP_API_URL || (__DEV__ ? DEV_API_URL : PROD_API_URL);
const uploadVideoUrl = `${API_BASE_URL}/upload-video`;

// Maximum recording duration in seconds
const MAX_RECORDING_DURATION = 60;

const VideoRecording = () => {
  const navigation = useNavigation();
  const route = useRoute();
  
  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const userId = route.params?.userId || 'default';
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  
  // State variables
  const [hasPermission, setHasPermission] = useState(null);
  const [cameraType, setCameraType] = useState('back'); 
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [flashMode, setFlashMode] = useState('off');
  const [processingMessage, setProcessingMessage] = useState('Processing video...');
  const [isNearLimit, setIsNearLimit] = useState(false);
  
  // Refs
  const cameraRef = useRef(null);
  const timerRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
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
      if (isRecording && cameraRef.current) {
        try {
          cameraRef.current.stopRecording();
        } catch (error) {
          console.log('Cleanup recording error:', error);
        }
      }
    };
  }, []);

  // Pulse animation for warning state
  useEffect(() => {
    if (isNearLimit) {
      const pulseAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      );
      pulseAnimation.start();
      
      return () => {
        pulseAnimation.stop();
        pulseAnim.setValue(1);
      };
    } else {
      pulseAnim.setValue(1);
    }
  }, [isNearLimit, pulseAnim]);
  
  // Format recording duration as MM:SS
  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };

  // Get progress percentage for linear progress bar
  const getProgressPercentage = () => {
    return Math.min((recordingDuration / MAX_RECORDING_DURATION) * 100, 100);
  };

  // Get remaining time
  const getRemainingTime = () => {
    const remaining = Math.max(MAX_RECORDING_DURATION - recordingDuration, 0);
    return formatDuration(remaining);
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
      setIsNearLimit(false);
      
      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      
      console.log('Starting recording...');
      
      // Start recording - REMOVED maxDuration to control it manually
      const videoRecordPromise = cameraRef.current.recordAsync({
        mute: false,
        quality: '720p',
      });
      
      // Start precise timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => {
          const newDuration = prev + 1;
          
          console.log(`Recording duration: ${newDuration}s`);
          
          // Show warning when approaching 60 seconds (at 55 seconds)
          if (newDuration >= 55 && !isNearLimit) {
            setIsNearLimit(true);
            console.log('Approaching 60 second limit...');
          }
          
          // PRECISELY stop at 60 seconds
          if (newDuration >= MAX_RECORDING_DURATION) {
            console.log('Exactly 60 seconds reached - stopping recording NOW');
            // Stop immediately without waiting
            stopRecording();
            return MAX_RECORDING_DURATION; // Cap at exactly 60
          }
          
          return newDuration;
        });
      }, 1000);
      
      // Wait for recording to finish (either manually stopped or auto-stopped)
      try {
        const data = await videoRecordPromise;
        console.log('Video recorded at:', data.uri);
        
        // Only process if we have a valid recording
        if (data && data.uri) {
          await processVideo(data.uri);
        }
      } catch (recordingError) {
        console.log('Recording stopped:', recordingError.message);
        // This is expected when we stop recording manually
      }
      
    } catch (error) {
      console.error('Error starting recording:', error);
      Alert.alert('Recording Error', 'Failed to start recording');
      resetRecordingState();
    }
  };
  
  // Stop video recording
  const stopRecording = async () => {
    if (!cameraRef.current || !isRecording) return;
    
    try {
      console.log('Stopping recording...');
      
      // Clear timer FIRST to prevent further updates
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      // Stop the camera recording
      cameraRef.current.stopRecording();
      
      // Reset states
      setIsRecording(false);
      setIsNearLimit(false);
      
    } catch (error) {
      console.error('Error stopping recording:', error);
      resetRecordingState();
    }
  };

  // Reset recording state helper
  const resetRecordingState = () => {
    setIsRecording(false);
    setIsNearLimit(false);
    setRecordingDuration(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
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
  
<<<<<<< HEAD
      // DON'T UPLOAD HERE - just pass the local URI
      console.log('Navigating back to chat with local video URI');
  
=======
      console.log('Processing complete, navigating back with:', {
        chatId,
        videoUri,
        duration,
        messageId
      });
      
      const navigationTimestamp = Date.now();
      
>>>>>>> dfb2406 (optimization in video uploading)
      // Reset processing state BEFORE navigation
      setIsProcessing(false);
      setProcessingMessage('Processing video...');
  
<<<<<<< HEAD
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
=======
      setTimeout(() => {
        // Navigate back to chat with the LOCAL video URI
        navigation.navigate('ConfidantChatPage', {
          chatId: chatId,
          videoUri: videoUri,
          videoDuration: duration,
          videoMessageId: messageId,
          userId: userId,
          chatName: chatName,
          confidantNumber: confidantNumber,
          isNewVideo: true,
          navigationTimestamp: navigationTimestamp,
          forceRefresh: true
        });
      }, 200);
>>>>>>> dfb2406 (optimization in video uploading)
  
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
        
        {/* Enhanced timer display at the top */}
        {isRecording && (
          <View style={styles.timerContainer}>
            <Animated.View 
              style={[
                styles.durationContainer,
                isNearLimit && styles.warningContainer,
                { transform: [{ scale: pulseAnim }] }
              ]}
            >
              <View style={styles.recordingIndicator} />
              <View style={styles.timeInfo}>
                <Text style={[styles.durationText, isNearLimit && styles.warningText]}>
                  {formatDuration(recordingDuration)} / 1:00
                </Text>
                {isNearLimit && (
                  <Text style={styles.remainingText}>
                    {getRemainingTime()} remaining
                  </Text>
                )}
              </View>
            </Animated.View>
            
            {/* Linear progress bar below timer */}
            <View style={styles.progressBarContainer}>
              <View style={styles.progressBarBackground}>
                <View 
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${getProgressPercentage()}%`,
                      backgroundColor: isNearLimit ? '#ffff00' : '#ff4444'
                    }
                  ]}
                />
              </View>
            </View>
          </View>
        )}
        
        <View style={styles.bottomControls}>
          <TouchableOpacity
            style={[
              isRecording ? styles.stopButton : styles.recordButton,
              isNearLimit && styles.warningButton
            ]}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
          >
            {isRecording ? (
              <FontAwesome5 name="stop" size={20} color="#fff" />
            ) : (
              <View style={styles.recordButtonInner} />
            )}
          </TouchableOpacity>
          
          {/* Duration limit indicator when not recording */}
          {!isRecording && (
            <Text style={styles.limitText}>Maximum duration: 1:00</Text>
          )}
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
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  processingText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 20,
    fontWeight: '600',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 10,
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
  // NEW: Timer container for top positioning
  timerContainer: {
    position: 'absolute',
    top: 100, // Below top controls
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 25,
    minWidth: 140,
    marginBottom: 15,
  },
  warningContainer: {
    backgroundColor: 'rgba(255,0,0,0.9)',
    borderWidth: 2,
    borderColor: '#ffff00',
  },
  recordingIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff0000',
    marginRight: 10,
  },
  timeInfo: {
    alignItems: 'center',
  },
  durationText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  warningText: {
    color: '#ffff00',
  },
  remainingText: {
    color: '#ffff00',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  // NEW: Linear progress bar styles
  progressBarContainer: {
    width: 280,
    alignItems: 'center',
  },
  progressBarBackground: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    transition: 'width 0.3s ease',
  },
  bottomControls: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 10,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  recordButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ff0000',
  },
  stopButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ff0000',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  warningButton: {
    borderColor: '#ffff00',
    backgroundColor: '#ff4444',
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
  limitText: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
    fontWeight: '500',
  },
});

export default VideoRecording;