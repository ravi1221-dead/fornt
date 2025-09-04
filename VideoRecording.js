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
import { Video } from 'expo-av';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import Svg, { Circle } from 'react-native-svg';

const DEV_API_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'https://sayit-here.com/api'
    : 'https://sayit-here.com/api'
  : Constants.isDevice
    ? 'https://sayit-here.com/api'
    : 'https://sayit-here.com/api';

const PROD_API_URL = 'https://sayit-here.com/api';
const API_BASE_URL = process.env.REACT_APP_API_URL || (__DEV__ ? DEV_API_URL : PROD_API_URL);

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
  const [flashMode, setFlashMode] = useState('off');
  const [isNearLimit, setIsNearLimit] = useState(false);
  
  // Preview state
  const [recordedVideoUri, setRecordedVideoUri] = useState(null);
  const [isInPreviewMode, setIsInPreviewMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Enhanced video playback controls
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoPosition, setVideoPosition] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [actualRecordedDuration, setActualRecordedDuration] = useState(0);
  
  // Refs
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const recordingStartTime = useRef(null);
  const recordingPromiseRef = useRef(null);
  const hasReachedLimit = useRef(false);
  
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

  // Animate progress based on recording duration
  useEffect(() => {
    const progressValue = recordingDuration / MAX_RECORDING_DURATION;
    Animated.timing(progressAnim, {
      toValue: progressValue,
      duration: 100,
      useNativeDriver: false,
    }).start();
  }, [recordingDuration]);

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

  // Format milliseconds to MM:SS
  const formatMilliseconds = (millis) => {
    const totalSeconds = Math.floor(millis / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };

  // Get progress percentage for circular progress
  const getProgressPercentage = () => {
    return Math.min((recordingDuration / MAX_RECORDING_DURATION) * 100, 100);
  };

  // Get video progress percentage for playback
  const getVideoProgressPercentage = () => {
    if (videoDuration === 0) return 0;
    return Math.min((videoPosition / videoDuration) * 100, 100);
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

  // Handle recording completion (either manual stop or auto-stop at limit)
  const handleRecordingComplete = async (videoData) => {
    console.log('[RECORDING] Recording completed, processing video...');
    
    if (videoData && videoData.uri) {
      // Calculate actual recording duration
      const actualDuration = recordingStartTime.current 
        ? Math.round((Date.now() - recordingStartTime.current) / 1000)
        : recordingDuration;
      
      console.log('[RECORDING] Video recorded at:', videoData.uri);
      console.log('[RECORDING] Actual recording duration:', actualDuration);
      
      await enterPreviewMode(videoData.uri, actualDuration);
    } else {
      console.error('[RECORDING] No video data received');
      Alert.alert('Recording Error', 'Failed to save recording');
      resetRecordingState();
    }
  };
  
  // Start video recording
  const startRecording = async () => {
    if (!cameraRef.current || isRecording) return;
    
    try {
      setIsRecording(true);
      setRecordingDuration(0);
      setIsNearLimit(false);
      hasReachedLimit.current = false;
      recordingStartTime.current = Date.now();
      
      // Reset progress animation
      progressAnim.setValue(0);
      
      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      
      console.log('[RECORDING] Starting recording...');
      
      // Start recording with improved settings
      recordingPromiseRef.current = cameraRef.current.recordAsync({
        mute: false,
        quality: '720p',
        maxDuration: MAX_RECORDING_DURATION,
        videoBitrate: 2000000,
      });
      
      // Start precise timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => {
          const newDuration = prev + 1;
          
          console.log(`[RECORDING] Recording duration: ${newDuration}s`);
          
          // Show warning when approaching 60 seconds (at 55 seconds)
          if (newDuration >= 55 && !isNearLimit) {
            setIsNearLimit(true);
            console.log('[RECORDING] Approaching 60 second limit...');
          }
          
          // Auto-stop at 59 seconds for immediate preview transition
          if (newDuration >= (MAX_RECORDING_DURATION - 1) && !hasReachedLimit.current) {
            console.log('[RECORDING] Reached limit - auto-stopping for immediate preview');
            hasReachedLimit.current = true;
            
            // Stop recording immediately and handle the result
            setTimeout(async () => {
              try {
                if (cameraRef.current && recordingPromiseRef.current) {
                  cameraRef.current.stopRecording();
                  const videoData = await recordingPromiseRef.current;
                  await handleRecordingComplete(videoData);
                }
              } catch (error) {
                console.error('[RECORDING] Auto-stop error:', error);
                resetRecordingState();
              }
            }, 0);
            
            return MAX_RECORDING_DURATION - 1;
          }
          
          return newDuration;
        });
      }, 1000);
      
      // Handle recording completion (for manual stops)
      try {
        const videoData = await recordingPromiseRef.current;
        // Only process if it wasn't already handled by auto-stop
        if (!hasReachedLimit.current) {
          await handleRecordingComplete(videoData);
        }
      } catch (error) {
        if (!hasReachedLimit.current) {
          console.log('[RECORDING] Recording stopped:', error.message);
          resetRecordingState();
        }
      }
      
    } catch (error) {
      console.error('[RECORDING] Error starting recording:', error);
      Alert.alert('Recording Error', 'Failed to start recording');
      resetRecordingState();
    }
  };
  
  // Stop video recording (manual stop)
  const stopRecording = async () => {
    if (!cameraRef.current || !isRecording) return;
    
    try {
      console.log('[RECORDING] Manually stopping recording...');
      
      // Clear timer FIRST to prevent further updates
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      // Reset states
      setIsRecording(false);
      setIsNearLimit(false);
      
      // Stop recording
      if (cameraRef.current && recordingPromiseRef.current) {
        cameraRef.current.stopRecording();
      }
      
    } catch (error) {
      console.error('[RECORDING] Error stopping recording:', error);
      resetRecordingState();
    }
  };

  // Reset recording state helper
  const resetRecordingState = () => {
    setIsRecording(false);
    setIsNearLimit(false);
    setRecordingDuration(0);
    hasReachedLimit.current = false;
    recordingStartTime.current = null;
    recordingPromiseRef.current = null;
    progressAnim.setValue(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
<<<<<<< HEAD
  
  // Process recorded video - FIXED VERSION
  const processVideo = async (videoUri) => {
=======

  // Enter preview mode after recording
  const enterPreviewMode = async (videoUri, actualDuration = null) => {
>>>>>>> 78d3292 (recreated entire video component)
    try {
      console.log('[PREVIEW] Entering preview mode with:', videoUri);
      
      // Clear recording state first
      resetRecordingState();
      
      // Verify file exists
      const fileInfo = await FileSystem.getInfoAsync(videoUri);
      if (!fileInfo.exists) {
        throw new Error('Recorded video file not found');
      }
      
      console.log('[PREVIEW] Video file verified, size:', fileInfo.size);
      
      // Set the actual recorded duration if provided
      if (actualDuration) {
        setActualRecordedDuration(actualDuration);
      }
      
      // Set preview state - video will NOT auto-play
      setRecordedVideoUri(videoUri);
      setIsInPreviewMode(true);
      setIsVideoPlaying(false);
      setVideoPosition(0);
      setVideoDuration(0);
      
    } catch (error) {
      console.error('[PREVIEW] Error entering preview mode:', error);
      Alert.alert('Error', 'Could not preview recorded video');
      resetToRecording();
    }
  };

  // Toggle video playback
  const toggleVideoPlayback = async () => {
    if (!videoRef.current) return;
    
    try {
      if (isVideoPlaying) {
        await videoRef.current.pauseAsync();
        setIsVideoPlaying(false);
      } else {
        await videoRef.current.playAsync();
        setIsVideoPlaying(true);
      }
    } catch (error) {
      console.error('Error toggling video playback:', error);
    }
  };

  // Handle video status updates
  const onVideoStatusUpdate = (status) => {
    if (status.isLoaded) {
      // Set duration once when video loads
      if (status.durationMillis && videoDuration === 0) {
        setVideoDuration(status.durationMillis);
        console.log('Video duration loaded:', status.durationMillis, 'ms');
      }
      
      // Update position continuously during playback
      if (status.positionMillis !== undefined) {
        setVideoPosition(status.positionMillis);
      }
      
      // Update playing state
      setIsVideoPlaying(status.isPlaying || false);
      
      // If video reaches the end, pause and reset to beginning
      if (status.didJustFinish) {
        setIsVideoPlaying(false);
        setVideoPosition(0);
        if (videoRef.current) {
          videoRef.current.setPositionAsync(0);
          videoRef.current.pauseAsync();
        }
      }
    }
  };

  // Seek to specific position in video
  const seekToPosition = async (progressPercentage) => {
    if (!videoRef.current || videoDuration === 0) return;
    
    const newPosition = (progressPercentage / 100) * videoDuration;
    try {
      await videoRef.current.setPositionAsync(newPosition);
      setVideoPosition(newPosition);
    } catch (error) {
      console.error('Error seeking video position:', error);
    }
  };

  // Send video after preview approval
  const sendVideo = async () => {
    if (!recordedVideoUri) return;
    
    try {
      setIsSaving(true);

      // Use actual video duration from the loaded video, not the timer
      const durationToUse = videoDuration > 0 
        ? Math.round(videoDuration / 1000) 
        : (actualRecordedDuration || recordingDuration);

      const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      const messageId = `video-msg-${Date.now()}`;
      const duration = formatDuration(durationToUse);

      console.log('[SEND] Navigating back with video data, duration:', duration);
      
      // Navigate back to chat with video data
      navigation.navigate('ConfidantChatPage', {
        chatId: chatId,
        videoUri: recordedVideoUri,
        videoDuration: duration,
        videoMessageId: messageId,
        userId: userId,
        chatName: chatName,
        confidantNumber: confidantNumber,
        isNewVideo: true,
        navigationTimestamp: Date.now(),
        forceRefresh: true
      });

      // Save to media library in background (don't await)
      MediaLibrary.saveToLibraryAsync(recordedVideoUri).catch(console.error);

    } catch (error) {
<<<<<<< HEAD
      console.error('Error processing video:', error);
      setIsProcessing(false);
      setProcessingMessage('Processing video...');
      Alert.alert('Error', 'Failed to process video: ' + error.message);
    }
=======
      console.error('[SEND] Error sending video:', error);
      Alert.alert('Error', 'Failed to send video: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Cancel and go back to recording
  const cancelPreview = () => {
    console.log('[PREVIEW] Canceling preview, returning to recording');
    resetToRecording();
  };

  // Reset to recording mode
  const resetToRecording = () => {
    setRecordedVideoUri(null);
    setIsInPreviewMode(false);
    setIsSaving(false);
    setRecordingDuration(0);
    setIsNearLimit(false);
    setIsVideoPlaying(false);
    setVideoPosition(0);
    setVideoDuration(0);
    setActualRecordedDuration(0);
    hasReachedLimit.current = false;
    recordingStartTime.current = null;
    recordingPromiseRef.current = null;
    progressAnim.setValue(0);
  };

  // Discard and go back to chat
  const discardVideo = () => {
    Alert.alert(
      "Discard Video",
      "Are you sure you want to discard this video?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Discard", 
          style: "destructive",
          onPress: () => navigation.goBack()
        }
      ]
    );
  };

  // Modern Circular Progress Component using SVG
  const CircularProgress = ({ progress, isWarning }) => {
    // Circle properties
    const size = 90;
    const strokeWidth = 4;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    
    // Calculate stroke offset based on progress
    const strokeDashoffset = circumference - (progress / 100) * circumference;
    
    const AnimatedCircle = Animated.createAnimatedComponent(Circle);
    
    // Animate the stroke offset
    const animatedStrokeOffset = progressAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [circumference, 0],
    });

    return (
      <View style={[styles.progressContainer, { width: size, height: size }]}>
        <Svg width={size} height={size} style={styles.progressSvg}>
          {/* Background circle */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.2)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          
          {/* Progress circle */}
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={isWarning ? '#FFD700' : '#FF4444'}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={animatedStrokeOffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
      </View>
    );
  };

  // Modern Recording Button Component with Smooth Circular Progress
  const ModernRecordButton = () => {
    return (
      <View style={styles.modernRecordButtonContainer}>
        {/* Show progress ring only when recording */}
        {isRecording && (
          <CircularProgress 
            progress={getProgressPercentage()} 
            isWarning={isNearLimit}
          />
        )}
        
        {/* Background ring when not recording */}
        {!isRecording && (
          <View style={styles.staticRingContainer}>
            <View style={styles.staticRing} />
          </View>
        )}
        
        {/* Main Button */}
        <Animated.View
          style={[
            styles.modernRecordButtonWrapper,
            { transform: [{ scale: isNearLimit ? pulseAnim : 1 }] }
          ]}
        >
          <TouchableOpacity
            style={[
              styles.modernRecordButton,
              isRecording && styles.recordingButton,
              isNearLimit && styles.warningRecordButton
            ]}
            onPress={isRecording ? stopRecording : startRecording}
            activeOpacity={0.8}
          >
            {isRecording ? (
              <View style={[
                styles.stopButtonSquare,
                isNearLimit && styles.warningStopButton
              ]} />
            ) : (
              <View style={styles.recordButtonCircle} />
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
>>>>>>> 78d3292 (recreated entire video component)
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

  // Preview Mode UI
  if (isInPreviewMode && recordedVideoUri) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        
        {/* Preview Video Player - Full Screen */}
        <Video
          ref={videoRef}
          source={{ uri: recordedVideoUri }}
          style={styles.previewVideo}
          resizeMode="cover"
          shouldPlay={false}
          isLooping={false}
          useNativeControls={false}
          onPlaybackStatusUpdate={onVideoStatusUpdate}
          onError={(error) => {
            console.error('[PREVIEW] Video playback error:', error);
            Alert.alert('Playback Error', 'Could not play recorded video');
          }}
        />

        {/* Top Controls - Clean back and send buttons */}
        <View style={styles.previewTopControls}>
          <TouchableOpacity 
            style={styles.previewBackButton}
            onPress={discardVideo}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.previewSendButton, isSaving && styles.disabledButton]}
            onPress={sendVideo}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={20} color="#fff" />
                <Text style={styles.previewSendText}>Send</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Bottom Control Bar */}
        <View style={styles.bottomVideoControls}>
          <View style={styles.videoControlBar}>
            {/* Play/Pause Button */}
            <TouchableOpacity 
              style={styles.videoPlayPauseButton}
              onPress={toggleVideoPlayback}
              activeOpacity={0.7}
            >
              <Ionicons 
                name={isVideoPlaying ? "pause" : "play"} 
                size={24} 
                color="#fff" 
              />
            </TouchableOpacity>

            {/* Progress Bar and Time */}
            <View style={styles.videoProgressSection}>
              {/* Current Time */}
              <Text style={styles.videoTimeText}>
                {formatMilliseconds(videoPosition)}
              </Text>
              
              {/* Progress Bar */}
              <TouchableOpacity 
                style={styles.videoProgressTouchArea}
                onPress={(event) => {
                  const { locationX } = event.nativeEvent;
                  const progressBarWidth = 200; // Approximate width
                  const progressPercentage = (locationX / progressBarWidth) * 100;
                  seekToPosition(Math.max(0, Math.min(100, progressPercentage)));
                }}
                activeOpacity={0.8}
              >
                <View style={styles.videoProgressBar}>
                  <View 
                    style={[
                      styles.videoProgressFill,
                      { width: `${getVideoProgressPercentage()}%` }
                    ]}
                  />
                  <View 
                    style={[
                      styles.videoProgressHandle,
                      { left: `${getVideoProgressPercentage()}%` }
                    ]}
                  />
                </View>
              </TouchableOpacity>
              
              {/* Total Time */}
              <Text style={styles.videoTimeText}>
                {formatMilliseconds(videoDuration)}
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }
  
  // Recording Mode UI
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
        
        {/* Clean timer display without progress bar */}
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
          </View>
        )}
        
        <View style={styles.bottomControls}>
          <ModernRecordButton />
          
          {/* Duration limit indicator when not recording */}
          {!isRecording && (
            <Text style={styles.limitText}>Maximum duration: 1:00</Text>
          )}
        </View>
      </Camera>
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
  timerContainer: {
    position: 'absolute',
    top: 100,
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
  bottomControls: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 10,
  },
  
  // Modern Record Button Styles with SVG Circular Progress
  modernRecordButtonContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: 100,
    height: 100,
  },
  progressContainer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressSvg: {
    position: 'absolute',
  },
  staticRingContainer: {
    position: 'absolute',
    width: 90,
    height: 90,
    justifyContent: 'center',
    alignItems: 'center',
  },
  staticRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  modernRecordButtonWrapper: {
    position: 'relative',
    zIndex: 2,
  },
  modernRecordButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  recordingButton: {
    backgroundColor: '#f8f8f8',
  },
  warningRecordButton: {
    backgroundColor: '#FFD700',
  },
  recordButtonCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF4444',
  },
  stopButtonSquare: {
    width: 24,
    height: 24,
    backgroundColor: '#FF4444',
    borderRadius: 4,
  },
  warningStopButton: {
    backgroundColor: '#FF6B00',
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

  // Preview Mode Styles
  previewVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  
  // Clean top controls with back and send
  previewTopControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 15,
    zIndex: 10,
  },
  previewBackButton: {
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 20,
  },
  previewSendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  previewSendText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  disabledButton: {
    opacity: 0.6,
  },

  // Bottom Control Bar
  bottomVideoControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  videoControlBar: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    marginHorizontal: 10,
  },
  videoPlayPauseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  videoProgressSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  videoTimeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    minWidth: 45,
    textAlign: 'center',
  },
  videoProgressTouchArea: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    marginHorizontal: 12,
  },
  videoProgressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    position: 'relative',
  },
  videoProgressFill: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  videoProgressHandle: {
    position: 'absolute',
    top: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
    marginLeft: -6,
  },
});

export default VideoRecording;