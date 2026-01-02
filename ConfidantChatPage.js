import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Alert,
  AppState,
  TextInput,
  Keyboard,
  Platform,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons, FontAwesome5 } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from "expo-av";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import Constants from "expo-constants";
// import { theme, globalStyles, ConfidantChatPageStyles } from "./GlobalStyles";
import NetInfo from "@react-native-community/netinfo";
import * as FileSystem from "expo-file-system";
import { Video } from "expo-av";
import { Modal, StatusBar } from "react-native";
import { webSocketManager } from "./WebSocketManager";
import { TokenManager } from "./TokenManager";
import { Animated } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { KeyboardAvoidingView } from 'react-native';

const LocalImageManager = {
  getImageDir: () => `${FileSystem.documentDirectory}chat_images/`,
  
  getLocalPath: (messageId) => {
    return `${LocalImageManager.getImageDir()}${messageId}.jpg`;
  },

  // Save S3 URL → local path mapping
  saveMapping: async (s3Url, localPath) => {
    try {
      const mappings = await LocalImageManager.getMappings();
      mappings[s3Url] = localPath;
      await AsyncStorage.setItem('image_mappings', JSON.stringify(mappings));
      console.log('[LOCAL_IMAGE] ✅ Mapping saved:', s3Url, '→', localPath);
    } catch (error) {
      console.error('[LOCAL_IMAGE] Error saving mapping:', error);
    }
  },

  getMappings: async () => {
    try {
      const data = await AsyncStorage.getItem('image_mappings');
      return data ? JSON.parse(data) : {};
    } catch (error) {
      return {};
    }
  },

  getLocalPathForS3Url: async (s3Url) => {
    const mappings = await LocalImageManager.getMappings();
    return mappings[s3Url] || null;
  },

  exists: async (localPath) => {
    try {
      const fileInfo = await FileSystem.getInfoAsync(localPath);
      return fileInfo.exists;
    } catch (error) {
      return false;
    }
  },

  // Download image from S3 and save permanently
  downloadImage: async (s3Url, messageId) => {
    try {
      const localPath = LocalImageManager.getLocalPath(messageId);
      
      console.log('[LOCAL_IMAGE] 📥 Downloading image:', messageId);

      // Ensure directory exists
      const dir = LocalImageManager.getImageDir();
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }

      // Get signed URL
      let s3Key = s3Url.split('.amazonaws.com/')[1];
      if (!s3Key) {
        throw new Error('Invalid S3 URL');
      }
      s3Key = s3Key.split('?')[0];

      const signedResponse = await axios.get(`${API_BASE_URL}/images/signed-url`, {
        params: { key: s3Key },
        timeout: 10000
      });

      if (!signedResponse.data?.signedUrl) {
        throw new Error('Failed to get signed URL');
      }

      // Download
      const downloadResult = await FileSystem.downloadAsync(
        signedResponse.data.signedUrl,
        localPath
      );

      // Save mapping
      await LocalImageManager.saveMapping(s3Url, downloadResult.uri);

      console.log('[LOCAL_IMAGE] ✅ Downloaded and saved:', localPath);
      return downloadResult.uri;

    } catch (error) {
      console.error('[LOCAL_IMAGE] ❌ Download error:', error);
      throw error;
    }
  },

  // Save sent image to permanent storage
  saveSentImage: async (tempUri, messageId) => {
    try {
      const localPath = LocalImageManager.getLocalPath(messageId);
      
      // Ensure directory exists
      const dir = LocalImageManager.getImageDir();
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }

      // Copy to permanent location
      await FileSystem.copyAsync({
        from: tempUri,
        to: localPath
      });

      console.log('[LOCAL_IMAGE] ✅ Sent image saved:', localPath);
      return localPath;

    } catch (error) {
      console.error('[LOCAL_IMAGE] Error saving sent image:', error);
      return tempUri;
    }
  }
};

const ImageMessageComponent = React.memo(({ item, isUserMessage, openFullscreenImage }) => {
  const [imageStatus, setImageStatus] = useState({
    exists: true,      // Assume exists initially
    downloading: false,
    error: false
  });

  // Check if image exists on mount (only once)
  useEffect(() => {
    const checkImageExists = async () => {
      if (item.localImageUri) {
        const exists = await LocalImageManager.exists(item.localImageUri);
        if (!exists) {
          console.log('[IMAGE] ❌ Local image deleted:', item.id);
          setImageStatus({ exists: false, downloading: false, error: false });
        }
      }
    };
    
    checkImageExists();
  }, [item.localImageUri, item.id]); // Only check on mount or when URI changes

  const handleDownload = async () => {
    if (!item.s3ImageUrl) {
      Alert.alert('Error', 'Image source not available');
      return;
    }

    setImageStatus({ exists: false, downloading: true, error: false });

    try {
      const localPath = await LocalImageManager.downloadImage(
        item.s3ImageUrl,
        item.id
      );
      
      // Update the message with new local path
      setMessages(prev =>
        prev.map(msg =>
          msg.id === item.id
            ? { ...msg, localImageUri: localPath, imageUri: localPath }
            : msg
        )
      );

      setImageStatus({ exists: true, downloading: false, error: false });
      
    } catch (error) {
      console.error('[IMAGE] Download failed:', error);
      setImageStatus({ exists: false, downloading: false, error: true });
      Alert.alert('Download Failed', 'Could not download image. Please try again.');
    }
  };

  const isUploading = item.uploadStatus === 'uploading';
  const hasFailed = item.uploadStatus === 'failed';

  return (
    <View
      style={[
        ConfidantChatPageStyles.messageContainer,
        isUserMessage
          ? ConfidantChatPageStyles.userMessageContainer
          : ConfidantChatPageStyles.otherMessageContainer,
      ]}
    >
      {!isUserMessage && (
        <Image
          source={item.profilePic || require("./assets/chat_icon.png")}
          style={ConfidantChatPageStyles.chatAvatar}
        />
      )}

      <View style={ConfidantChatPageStyles.imageMessageWrapper}>
        <TouchableOpacity
          onPress={() => {
            if (!isUploading && !hasFailed && imageStatus.exists) {
              openFullscreenImage(item);
            }
          }}
          activeOpacity={isUploading || hasFailed || !imageStatus.exists ? 1 : 0.9}
          style={[
            ConfidantChatPageStyles.imageContainer,
            isUserMessage && ConfidantChatPageStyles.userImageContainer,
            !isUserMessage && ConfidantChatPageStyles.otherImageContainer
          ]}
        >
          {/* Show image only if it exists locally */}
          {imageStatus.exists && (
            <Image
              source={{ uri: item.localImageUri || item.imageUri }}
              style={ConfidantChatPageStyles.messageImage}
              resizeMode="cover"
            />
          )}

          {/* Uploading overlay */}
          {isUploading && (
            <View style={ConfidantChatPageStyles.imageUploadingOverlay}>
              <ActivityIndicator size="large" color="white" />
              <Text style={ConfidantChatPageStyles.uploadingImageText}>Uploading...</Text>
            </View>
          )}

          {/* Failed overlay */}
          {hasFailed && (
            <View style={ConfidantChatPageStyles.imageFailedOverlay}>
              <Ionicons name="alert-circle" size={30} color="white" />
              <Text style={ConfidantChatPageStyles.uploadingImageText}>Upload Failed</Text>
            </View>
          )}

          {/* Image deleted - show download button (WhatsApp style) */}
          {!imageStatus.exists && !isUploading && !hasFailed && (
            <View style={ConfidantChatPageStyles.imageDeletedOverlay}>
              {imageStatus.downloading ? (
                <>
                  <ActivityIndicator size="large" color="white" />
                  <Text style={ConfidantChatPageStyles.downloadingText}>Downloading...</Text>
                </>
              ) : imageStatus.error ? (
                <>
                  <Ionicons name="alert-circle-outline" size={50} color="white" />
                  <Text style={ConfidantChatPageStyles.downloadingText}>Download Failed</Text>
                  <TouchableOpacity 
                    style={ConfidantChatPageStyles.retryButton}
                    onPress={handleDownload}
                  >
                    <Text style={ConfidantChatPageStyles.retryButtonText}>Retry</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity 
                    style={ConfidantChatPageStyles.downloadButton}
                    onPress={handleDownload}
                  >
                    <Ionicons name="download-outline" size={40} color="white" />
                  </TouchableOpacity>
                  <Text style={ConfidantChatPageStyles.downloadButtonText}>
                    Tap to download
                  </Text>
                </>
              )}
            </View>
          )}

          {/* Caption */}
          {item.text && imageStatus.exists && (
            <View style={ConfidantChatPageStyles.imageCaptionContainer}>
              <Text style={ConfidantChatPageStyles.imageCaption}>{item.text}</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text
          style={[
            ConfidantChatPageStyles.imageMessageTime,
            isUserMessage
              ? ConfidantChatPageStyles.userImageMessageTime
              : ConfidantChatPageStyles.otherImageMessageTime,
          ]}
        >
          {item.timestamp}
        </Text>
      </View>

      {isUserMessage && (
        <Image
          source={item.profilePic || require("./assets/chat_icon.png")}
          style={ConfidantChatPageStyles.chatAvatar}
        />
      )}
    </View>
  );
}, (prevProps, nextProps) => {
  // Only re-render if these change
  return (
    prevProps.item.id === nextProps.item.id &&
    prevProps.item.localImageUri === nextProps.item.localImageUri &&
    prevProps.item.uploadStatus === nextProps.item.uploadStatus &&
    prevProps.item.text === nextProps.item.text
  );
});

// Define your API base URL
const API_BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com//api" // Physical Android device
      : "https://sayit-here.com//api" // Android emulator
    : Constants.isDevice
    ? "https://sayit-here.com//api" // Physical iOS device
    : "https://sayit-here.com//api"; // iOS simulator

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 second timeout
  headers: {
    "Content-Type": "application/json",
  },
});

// Add request interceptor for logging and auth
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error("API Request Error:", error);
    return Promise.reject(error);
  }
);

// Add response interceptor for logging and error handling
api.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} from ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error(
      `API Response Error: ${error.config?.url || "unknown endpoint"}`,
      error.response?.data || error.message
    );
    return Promise.reject(error);
  }
);

const ProcessingMaskOverlay = ({ isProcessing }) => {
  const [pulseAnim] = useState(new Animated.Value(1));
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  const [fadeAnim] = useState(new Animated.Value(1));

  const processingTexts = [
    "Don't close the app...",
    "Masking your face...",
    "Upload in progress...",
    "Processing video..."
  ];

  useEffect(() => {
    if (isProcessing) {
      // Pulse animation for mask icon
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Text rotation with fade animation
      const textInterval = setInterval(() => {
        // Fade out
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start(() => {
          // Change text
          setCurrentTextIndex(prev => (prev + 1) % processingTexts.length);
          
          // Fade in
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }).start();
        });
      }, 1500); // Change text every 1.5 seconds

      return () => clearInterval(textInterval);
    }
  }, [isProcessing]);

  if (!isProcessing) return null;

  return (
    <View style={ConfidantChatPageStyles.processingMaskOverlay}>
      {/* Animated Mask Image (YOUR ORIGINAL) */}
      <Animated.Image
        source={require("./assets/mask_icon.png")} // ⭐ YOUR MASK IMAGE
        style={[
          ConfidantChatPageStyles.maskIcon,
          {
            transform: [{ scale: pulseAnim }]
          }
        ]}
      />

      {/* Spinning Progress Indicator */}
      <ActivityIndicator 
        size="large" 
        color="white" 
        style={ConfidantChatPageStyles.processingSpinner}
      />

      {/* Animated Rotating Text */}
      <Animated.Text 
        style={[
          ConfidantChatPageStyles.processingMaskText,
          { opacity: fadeAnim }
        ]}
      >
        {processingTexts[currentTextIndex]}
      </Animated.Text>

      {/* Progress dots */}
      <View style={ConfidantChatPageStyles.progressDots}>
        {processingTexts.map((_, index) => (
          <View
            key={index}
            style={[
              ConfidantChatPageStyles.progressDot,
              currentTextIndex === index && ConfidantChatPageStyles.progressDotActive
            ]}
          />
        ))}
      </View>
    </View>
  );
};

const CompletionMaskOverlay = ({ onComplete }) => {
  const [scaleAnim] = useState(new Animated.Value(0));
  const [fadeAnim] = useState(new Animated.Value(0));
  const [checkmarkAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    // Sequence: Scale up circle → Fade in checkmark → Fade out everything
    Animated.sequence([
      // 1. Scale up the circle with bounce
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
      // 2. Fade in the checkmark
      Animated.timing(checkmarkAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      // 3. Wait a moment
      Animated.delay(1500),
      // 4. Fade out everything
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Call onComplete after animation finishes
      if (onComplete) onComplete();
    });
  }, []);

  return (
    <Animated.View 
      style={[
        ConfidantChatPageStyles.completionMaskOverlay,
        {
          opacity: fadeAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
        }
      ]}
    >
      {/* Success Circle */}
      <Animated.View
        style={[
          ConfidantChatPageStyles.successCircle,
          {
            transform: [{ scale: scaleAnim }],
          }
        ]}
      >
        {/* Checkmark Icon */}
        <Animated.View
          style={{
            opacity: checkmarkAnim,
            transform: [{
              scale: checkmarkAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 1],
              }),
            }],
          }}
        >
          <Ionicons name="checkmark" size={60} color="#fff" />
        </Animated.View>
      </Animated.View>

      {/* Success Message */}
      <Animated.Text 
        style={[
          ConfidantChatPageStyles.completionText,
          {
            opacity: checkmarkAnim,
            transform: [{
              translateY: checkmarkAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0],
              }),
            }],
          }
        ]}
      >
        Your face is masked! ✨
      </Animated.Text>
    </Animated.View>
  );
};

const ConfidantChatPage = () => {
  const navigation = useNavigation();
  const route = useRoute();

  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const initialVideoUri = route.params?.videoUri;
  const initialVideoDuration = route.params?.videoDuration || "0:00";
  const navigationTimestamp = route.params?.navigationTimestamp;
  const isNewChat = route.params?.isNewChat || false;
  const isNewVideo = route.params?.isNewVideo || false;
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  const userId = route.params?.userId || "default";
  const recipientId = `confidant-${confidantNumber}`;
  const recipientName = chatName;

  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const [isFullscreenVisible, setIsFullscreenVisible] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [audioProgress, setAudioProgress] = useState({});
  const [audioCurrentTime, setAudioCurrentTime] = useState({});
  const [audioPausedPositions, setAudioPausedPositions] = useState({});
  const [appWasForceClosedDuringUpload, setAppWasForceClosedDuringUpload] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [isFullscreenImageVisible, setIsFullscreenImageVisible] = useState(false);


  // Refs
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);
  const videoRefs = useRef({});
  const processedVideos = useRef(new Set());
  const appState = useRef(AppState.currentState);
  const uploadStartTimeRef = useRef(null);
  const isUploadActiveRef = useRef(false);
  const isNavigatingRef = useRef(false);

  // Track app state changes to detect force close
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      // Detect when app goes to background
      if (appState.current.match(/active/) && nextAppState.match(/inactive|background/)) {
        console.log('[APP_STATE] App going to background');
      
        if (isUploadActiveRef.current && uploadStartTimeRef.current) {
          console.log('[FORCE_CLOSE] Detected app backgrounding during upload');
          await markUploadAsInterrupted();
        }
      }
    
      // Detect when app comes back to foreground
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        console.log('[APP_STATE] App came to foreground');
        await checkForInterruptedUploads();
        await checkForStuckUploads(); // Also check stuck uploads
        loadChatMessagesFromBackend();
      }
    
      appState.current = nextAppState;
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', () => {
      isNavigatingRef.current = true;
    });
  
    return unsubscribe;
  }, [navigation]);

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      console.log('[CLEANUP] Unmounting ConfidantChatPage');
      isMountedRef.current = false;

      // Clean up audio
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(console.error);
      }
      
      // Clean up network timer
      if (networkRetryTimerRef.current) {
        clearInterval(networkRetryTimerRef.current);
      }
      
      // Clean up all video refs
      Object.values(videoRefs.current).forEach(ref => {
        if (ref && ref.unloadAsync) {
          ref.unloadAsync().catch(console.error);
        }
      });
      
      // Clear video refs
      videoRefs.current = {};
    };
  }, []);

  useEffect(() => {
    const requestPermissions = async () => {
      // Request camera roll permissions
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please allow access to your photos');
      }
    };
    requestPermissions();
  }, []);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardVisible(true);
      setTimeout(() => scrollToBottom(true), 100);
    });
  
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  // Process offline message queue when coming back online
  useEffect(() => {
    if (!isOffline && messageQueue.length > 0) {
      processMessageQueue();
    }
  }, [isOffline, messageQueue]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      console.log("Connection type", state.type);
      console.log("Is connected?", state.isConnected);
      setIsOffline(!state.isConnected);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  //useEffect to handle proper scrolling after messages update
  useEffect(() => {
    // Scroll to bottom when messages change and component is mounted
    if (messages.length > 0 && !isLoading) {
      setTimeout(() => {
        scrollToBottom(true);
      }, 200);
    }
  }, [messages.length]); 
  
   // 2. Updated scroll-to-bottom function
   const scrollToBottom = (animated = true) => {
    if (flatListRef.current && messages.length > 0) {
      try {
        // Use scrollToIndex to be more precise
        flatListRef.current.scrollToIndex({
          index: messages.length - 1,
          animated: animated,
          viewPosition: 0.1, // Position the last message slightly above bottom
        });
      } catch (error) {
        // Fallback to scrollToEnd if scrollToIndex fails
        console.log('Fallback to scrollToEnd');
        flatListRef.current.scrollToEnd({ animated });
      }
    }
  };

  // Handle new video from VideoRecording page
  useEffect(() => {
    if (isNewVideo && initialVideoUri && navigationTimestamp) {
      console.log('[NEW_VIDEO] Processing new video:', {
        uri: initialVideoUri,
        duration: initialVideoDuration,
        timestamp: navigationTimestamp,
        messageId: route.params?.videoMessageId
      });
    
      // Check if we've already processed this video to prevent duplicates
      const videoKey = route.params?.videoMessageId || `${navigationTimestamp}`;
      if (processedVideos.current.has(videoKey)) {
        console.log('[NEW_VIDEO] Video already processed, skipping');
        return;
      }
    
      processedVideos.current.add(videoKey);
    
      // Process immediately without delay
      addNewVideoMessage();
    
    }
  }, [isNewVideo, initialVideoUri, navigationTimestamp, route.params?.videoMessageId, addNewVideoMessage]);

  // WebSocket connection and real-time message handling
  useEffect(() => {
    const initializeWebSocket = async () => {
      try {
        // Set current chat ID to filter notifications
        webSocketManager.setCurrentChatId(chatId);
      
        // Register callback for chat page updates
        webSocketManager.registerMessageCallback('chatpage', async (data, callbackId) => {
          console.log("📨 Real-time message received in chat page:", data);

          if (data.type === "new_message" && data.chatId === chatId) {
            const isIncomingMessage = data.senderId !== userId;
  
            if (isIncomingMessage) {
              // ⭐ NEW: Handle real-time image caching
              let imageUri = null;
              if (data.messageType === "image" && data.mediaUrl) {
                try {
                  console.log('[REALTIME_IMAGE] Processing incoming image');
                  imageUri = await ImageCacheManager.getImageUri(data.mediaUrl);
                  console.log('[REALTIME_IMAGE] ✅ Image cached');
                } catch (error) {
                  console.error('[REALTIME_IMAGE] Error caching:', error);
                  imageUri = data.mediaUrl; // Fallback
                }
              }
      
              const newMessage = {
                id: data.messageId || `msg-${Date.now()}`,
                sender: "other",
                type: data.messageType || "text",
                text: data.messageContent || "",
                audioUri: data.messageType === "audio" ? data.mediaUrl : null,
                videoUri: data.messageType === "video" ? data.mediaUrl : null,
                imageUri: imageUri,
                localImageUri: imageUri,
                s3ImageUrl: data.mediaUrl,
                audioDuration: data.messageType === "audio" ? data.duration : null,
                videoDuration: data.messageType === "video" ? data.duration : null,
                timestamp: new Date(data.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                profilePic: 
                  data.messageType === "audio" ? require("./assets/mic_clean.png") :
                  data.messageType === "video" ? require("./assets/video_icon.png") :
                  data.messageType === "image" ? require("./assets/chat_icon.png") :
                  require("./assets/chat_icon.png"),
                userId: userId,
                uploadStatus: 'completed'
              };

              setMessages((prevMessages) => {
                const exists = prevMessages.some((msg) => msg.id === newMessage.id);
                if (!exists) {
                  const updatedMessages = [...prevMessages, newMessage];
                  setTimeout(() => scrollToBottom(true), 150);
                  return updatedMessages;
                }
                return prevMessages;
              });
            }
          }

          // Handle typing indicators
          if (data.type === "typing_start" && data.chatId === chatId) {
            console.log(`${data.senderId} is typing...`);
            // Add typing indicator logic here
          }

          if (data.type === "typing_stop" && data.chatId === chatId) {
            console.log(`${data.senderId} stopped typing`);
            // Remove typing indicator logic here
          }

          // Handle ping/pong for connection keepalive
          if (data.type === "ping") {
            webSocketManager.sendMessage({ type: "pong" });
          }
        });

        // Connect to WebSocket if not already connected
        if (!webSocketManager.isSocketConnected()) {
          const connected = await webSocketManager.connect();
          if (connected) {
            console.log("✅ WebSocket connected for live chat");
          } else {
            console.error("❌ Failed to connect to WebSocket");
            return;
          }
        }

        // Join chat room
        const joinMessage = {
          type: "join_chat",
          chatId: chatId,
          userId: userId,
          recipientId: recipientId,
          timestamp: new Date().toISOString()
        };
    
        const sent = webSocketManager.sendMessage(joinMessage);
        if (sent) {
          console.log("✅ Joined chat room:", chatId);
        } else {
          console.warn("⚠️ Failed to join chat room");
        }
      
      } catch (error) {
        console.error("❌ Failed to initialize WebSocket:", error);
      }
    };

    // Only initialize if we have required data
    if (chatId && userId && recipientId) {
      initializeWebSocket();
    }

    // Cleanup on unmount
    return () => {
      // Unregister callback
      webSocketManager.unregisterMessageCallback('chatpage');
    
      // Leave chat room before unmounting
      if (webSocketManager.isSocketConnected()) {
        webSocketManager.sendMessage({
          type: "leave_chat",
          chatId: chatId,
          userId: userId,
          timestamp: new Date().toISOString()
        });
      }
    
      // Clear current chat ID
      webSocketManager.setCurrentChatId(null);
    };
  }, [chatId, userId, recipientId]);

  useEffect(() => {
    // Poll for processing video updates every 5 seconds
    const checkProcessingVideos = async () => {
      const processingMessages = messages.filter(
        msg => msg.type === 'video' && msg.uploadStatus === 'processing' && msg.sender === 'me'
      );

      if (processingMessages.length === 0) return;

      console.log('[POLL] Checking processing videos:', processingMessages.length);

      for (const msg of processingMessages) {
        // Check if it's still in processing list
        const stillProcessing = await isVideoStillProcessing(msg.id);
      
        if (!stillProcessing) {
          // It's no longer processing, reload from backend to get the URL
          console.log('[POLL] Video completed, reloading from backend:', msg.id);
          await loadChatMessagesFromBackend();
          break; // Reload once is enough
        }
      }
    };

    // Start polling if there are processing videos
    const hasProcessingVideos = messages.some(
      msg => msg.type === 'video' && msg.uploadStatus === 'processing'
    );

    let pollInterval;
    if (hasProcessingVideos) {
      console.log('[POLL] Starting poll for processing videos');
      pollInterval = setInterval(checkProcessingVideos, 5000); // Check every 5 seconds
    }

    return () => {
      if (pollInterval) {
        clearInterval(pollInterval);
        console.log('[POLL] Stopped polling');
      }
    };
  }, [messages]); // Re-run when messages change

  // Clean up stale processing entries (older than 10 minutes)
  useEffect(() => {
    const cleanupStaleProcessing = async () => {
      try {
        const processingKey = `processing_videos_${userId}`;
        const existing = await AsyncStorage.getItem(processingKey);
      
        if (!existing) return;
      
        const processingVideos = JSON.parse(existing);
        const now = Date.now();
        const tenMinutes = 10 * 60 * 1000;
      
        let cleaned = false;
        Object.keys(processingVideos).forEach(messageId => {
          const entry = processingVideos[messageId];
          if (now - entry.timestamp > tenMinutes) {
            console.log('[CLEANUP] Removing stale processing entry:', messageId);
            delete processingVideos[messageId];
            cleaned = true;
          }
        });
      
        if (cleaned) {
          await AsyncStorage.setItem(processingKey, JSON.stringify(processingVideos));
        }
      } catch (error) {
        console.error('[CLEANUP] Error cleaning stale processing:', error);
      }
    };

    const cleanupOrphanedLocalFiles = async () => {
      try {
        // Get all messages with completed uploads
        const completedVideos = messages.filter(
          msg => msg.type === 'video' && 
                 msg.uploadStatus === 'completed' && 
                 msg.videoUri && 
                 msg.localVideoUri &&
                 msg.sender === 'me'
        );

        console.log('[CLEANUP] Found', completedVideos.length, 'completed videos with local files');

        for (const msg of completedVideos) {
          try {
            const fileInfo = await FileSystem.getInfoAsync(msg.localVideoUri);
            if (fileInfo.exists) {
              console.log('[CLEANUP] Deleting orphaned local file:', msg.localVideoUri);
              await FileSystem.deleteAsync(msg.localVideoUri, { idempotent: true });
              
              // Update message to remove local URI
              setMessages(prevMessages => 
                prevMessages.map(m => 
                  m.id === msg.id ? { ...m, localVideoUri: null } : m
                )
              );
            }
          } catch (error) {
            console.warn('[CLEANUP] Could not delete orphaned file:', error);
          }
        }
      } catch (error) {
        console.error('[CLEANUP] Error cleaning orphaned files:', error);
      }
    };

    cleanupStaleProcessing();
    
    // Only cleanup orphaned files if we have completed messages
    if (messages.length > 0) {
      cleanupOrphanedLocalFiles();
    }
  }, [userId, messages.length]); // Run when messages array length changes

  useEffect(() => {
    const checkProcessingVideos = async () => {
      const processingMessages = messages.filter(
        msg => msg.type === 'video' && msg.uploadStatus === 'processing' && msg.sender === 'me'
      );

      if (processingMessages.length === 0) return;

      console.log('[POLL] Checking processing videos:', processingMessages.length);
  
      for (const msg of processingMessages) {
        const stillProcessing = await isVideoStillProcessing(msg.id);
    
        if (!stillProcessing) {
          console.log('[POLL] Video completed, reloading from backend:', msg.id);
          await loadChatMessagesFromBackend();
          break;
        }
      }
    };

    const hasProcessingVideos = messages.some(
      msg => msg.type === 'video' && msg.uploadStatus === 'processing'
    );

    let pollInterval;
    if (hasProcessingVideos) {
      console.log('[POLL] Starting poll for processing videos');
      pollInterval = setInterval(checkProcessingVideos, 3000); // ⭐ Changed to 3 seconds
    }

    return () => {
      if (pollInterval) {
        clearInterval(pollInterval);
        console.log('[POLL] Stopped polling');
      }
    };
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      console.log('[VIDEO_DEBUG] Current messages:', messages.length);
      messages.forEach(msg => {
        if (msg.type === 'video') {
          debugVideoMessage(msg);
        }
      });
    }
  }, [messages]);

const addNewVideoMessage = useCallback(async () => {
  if (!initialVideoUri) return;

  const messageId = route.params?.videoMessageId || `video-msg-${Date.now()}`;
  const currentTimestamp = Date.now();
  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Create message with processing status
  const newMessage = {
    id: messageId,
    sender: "me",
    type: "video",
    videoUri: null,
    localVideoUri: initialVideoUri,
    videoDuration: initialVideoDuration,
    timestamp: timestamp,
    rawTimestamp: currentTimestamp, // ⭐ Store raw timestamp for sorting
    userId: userId,
    uploadStatus: 'processing',
  };

  console.log('[NEW_VIDEO] Adding video message with processing status:', messageId);

  setMessages(prevMessages => {
    const exists = prevMessages.some(msg => msg.id === messageId);
    if (exists) {
      return prevMessages.map(msg => 
        msg.id === messageId ? { ...msg, ...newMessage } : msg
      );
    }
    return [...prevMessages, newMessage];
  });

  uploadAndProcessVideo(messageId, initialVideoUri);

  setTimeout(() => {
    navigation.setParams({
      isNewVideo: false,
      videoUri: null,
      videoDuration: null,
      videoMessageId: null,
      navigationTimestamp: null
    });
  }, 100);

}, [initialVideoUri, initialVideoDuration, route.params?.videoMessageId, userId]);

  // Mark upload as interrupted when app goes to background
const markUploadAsInterrupted = async () => {
  try {
    const interruptedKey = `interrupted_uploads_${userId}`;
    const existing = await AsyncStorage.getItem(interruptedKey);
    const interrupted = existing ? JSON.parse(existing) : {};
    
    const processingKey = `processing_videos_${userId}`;
    const processingData = await AsyncStorage.getItem(processingKey);

    if (isNavigatingRef.current) {
      console.log('[APP_STATE] Just navigating, not force-closed');
      return;
    }
    
    if (processingData) {
      const processingVideos = JSON.parse(processingData);
      
      Object.keys(processingVideos).forEach(messageId => {
        const videoData = processingVideos[messageId];
        
        interrupted[messageId] = {
          ...videoData,
          interruptedAt: Date.now(),
          reason: 'app_closed', // ⭐ Specific reason for force-close
          chatId: videoData.chatId,
          localVideoUri: videoData.localVideoUri,
        };
        
        console.log('[INTERRUPTED] Marked video as interrupted due to app close:', messageId);
      });
      
      await AsyncStorage.setItem(interruptedKey, JSON.stringify(interrupted));
      await AsyncStorage.setItem(processingKey, JSON.stringify({}));
    }
  } catch (error) {
    console.error('[INTERRUPTED] Error marking upload as interrupted:', error);
  }
};

  // Check for interrupted uploads when app reopens
  const checkForInterruptedUploads = useCallback(async () => {
    try {
      const interruptedKey = `interrupted_uploads_${userId}`;
      const existing = await AsyncStorage.getItem(interruptedKey);
    
      if (!existing) return;
    
      const interruptedUploads = JSON.parse(existing);
      const interruptedForThisChat = Object.entries(interruptedUploads).filter(
        ([_, data]) => data.chatId === chatId
      );
    
      if (interruptedForThisChat.length === 0) return;
    
      console.log('[RECOVERY] Found interrupted uploads:', interruptedForThisChat.length);
    
      // ⭐ UPDATED: Build complete list of interrupted messages
      const interruptedMessages = interruptedForThisChat.map(([messageId, data]) => ({
        id: messageId,
        sender: "me",
        type: "video",
        videoUri: null,
        localVideoUri: data.localVideoUri,
        videoDuration: data.videoDuration,
        timestamp: data.messageTimestamp,
        userId: userId,
        uploadStatus: 'interrupted',
        errorMessage: 'Upload failed because the app was closed. Tap to retry.',
        profilePic: require("./assets/video_icon.png")
      }));
    
      console.log('[RECOVERY] Created interrupted messages:', interruptedMessages.length);
    
      // ⭐ UPDATED: Update existing OR add new messages
      setMessages(prevMessages => {
        const updatedMessages = [...prevMessages];
      
        // For each interrupted upload
        interruptedMessages.forEach(interruptedMsg => {
          const existingIndex = updatedMessages.findIndex(msg => msg.id === interruptedMsg.id);
        
          if (existingIndex >= 0) {
            // Update existing message
            console.log('[RECOVERY] Updating existing message:', interruptedMsg.id);
            updatedMessages[existingIndex] = {
              ...updatedMessages[existingIndex],
              ...interruptedMsg
            };
          } else {
            // Add new message (this is the key fix!)
            console.log('[RECOVERY] Adding missing interrupted message:', interruptedMsg.id);
            updatedMessages.push(interruptedMsg);
          }
        });
      
        // Sort by timestamp to maintain order
        updatedMessages.sort((a, b) => {
          const timeA = a.timestamp || '0:00';
          const timeB = b.timestamp || '0:00';
          return timeA.localeCompare(timeB);
        });
      
        return updatedMessages;
      });
    
      setAppWasForceClosedDuringUpload(true);
    
    } catch (error) {
      console.error('[RECOVERY] Error checking interrupted uploads:', error);
    }
  }, [chatId, userId]);

  const uploadAndProcessVideo = async (messageId, localVideoUri) => {
    try {
      console.log('[UPLOAD] Starting upload for:', messageId);
      
      // Mark upload as active
      isUploadActiveRef.current = true;
      uploadStartTimeRef.current = Date.now();
    
      await saveProcessingVideo(messageId, localVideoUri);
      await removeInterruptedVideo(messageId);
      
      const uploadResponse = await uploadVideoToS3(localVideoUri);
      console.log('[UPLOAD] Raw upload response:', uploadResponse);
    
      let processedVideoUrl;
      try {
        const responseData = typeof uploadResponse === 'string' 
          ? JSON.parse(uploadResponse) 
          : uploadResponse;
        processedVideoUrl = responseData.url || responseData;
        console.log('[UPLOAD] Extracted video URL:', processedVideoUrl);
      } catch (parseError) {
        console.error('[UPLOAD] Error parsing upload response:', parseError);
        processedVideoUrl = uploadResponse;
      }
    
      console.log('[UPLOAD] Upload and processing complete:', processedVideoUrl);

      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { 
                ...msg, 
                videoUri: processedVideoUrl,
                uploadStatus: 'completed_animating',
                localVideoUri: localVideoUri,
              }
            : msg
        )
      );

      setTimeout(() => {
        setMessages(prevMessages => 
          prevMessages.map(msg => 
            msg.id === messageId 
              ? { 
                  ...msg, 
                  uploadStatus: 'completed',
                }
              : msg
          )
        );
      
        setTimeout(async () => {
          try {
            if (processedVideoUrl && processedVideoUrl.includes('http')) {
              await FileSystem.deleteAsync(localVideoUri, { idempotent: true });
              console.log('[UPLOAD] Local file cleaned up after successful upload');
            }
          } catch (error) {
            console.warn('[UPLOAD] Could not delete local file:', error);
          }
        }, 1000);
      
      }, 2500);

      await createMessageInBackend({
        id: messageId,
        sender: "me",
        type: "video",
        videoUri: processedVideoUrl,
        videoDuration: initialVideoDuration,
        timestamp: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}),
        userId: userId
      }, false);

      await removeProcessingVideo(messageId);
    
      isUploadActiveRef.current = false;
      uploadStartTimeRef.current = null;

    } catch (error) {
      console.error('[UPLOAD] Failed:', error);
    
      isUploadActiveRef.current = false;
      uploadStartTimeRef.current = null;
    
      await removeProcessingVideo(messageId);
    
      // ⭐ ENHANCED: Determine specific error reason
      let errorReason = 'unknown_error';
      let errorTitle = "Upload Failed";
      let errorMessage = "Could not upload and process your video. Please try again.";
    
      // Check for network errors
      if (error.message && 
          (error.message.includes('Network request failed') || 
           error.message.includes('Network Error') ||
           error.message.includes('timeout') ||
           error.message.includes('ENOTFOUND') ||
           error.message.includes('ETIMEDOUT') ||
           error.message.includes('Failed to fetch'))) {
        errorReason = 'network_error';
        errorTitle = "Network Error";
        errorMessage = "No internet connection. Please check your network and try again.";
      } 
      // Check if it's a backend error
      else if (error.response && error.response.data) {
        const backendError = error.response.data;
      
        if (backendError.userMessage) {
          errorMessage = backendError.userMessage;
        }
      
        if (backendError.error === 'S3_UPLOAD_ERROR') {
          errorReason = 's3_error';
          errorTitle = "Cloud Storage Error";
          errorMessage = "Could not upload to cloud storage. Please try again.";
        } else if (backendError.error === 'PROCESSING_ERROR') {
          errorReason = 'processing_error';
          errorTitle = "Processing Error";
          errorMessage = "Video could not be processed. File may be corrupted.";
        } else if (backendError.error === 'TIMEOUT_ERROR') {
          errorReason = 'timeout_error';
          errorTitle = "Upload Timeout";
          errorMessage = "Upload took too long. Please check your connection.";
        } else {
          errorReason = 'server_error';
          errorMessage = backendError.userMessage || "Server error occurred. Please try again.";
        }
      }
      // Check for file system errors
      else if (error.message && error.message.includes('file')) {
        errorReason = 'file_error';
        errorTitle = "File Error";
        errorMessage = "Could not access the video file. Please record again.";
      }
    
      console.log('[UPLOAD] Error reason classified as:', errorReason);
    
      // Update message with specific error details
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { 
                ...msg, 
                uploadStatus: 'failed',
                errorMessage: errorMessage,
                errorReason: errorReason, // ⭐ Store the reason
                errorTitle: errorTitle,   // ⭐ Store the title
                localVideoUri: localVideoUri,
              }
            : msg
        )
      );
    }
  };

  const sendTextMessage = async () => {
      const textToSend = messageText.trim();
  
    if (!textToSend && !selectedImage) {
      return; // Nothing to send
    }

    try {
      setIsSendingMessage(true);
    
      const messageId = `msg-${Date.now()}`;
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      // If there's an image, send as image message
      if (selectedImage) {
        await sendImageMessage(selectedImage, textToSend);
        setSelectedImage(null);
        setMessageText('');
        setIsSendingMessage(false);
        return;
      }

      // Send text message
      const newMessage = {
        id: messageId,
        sender: "me",
        type: "text",
        text: textToSend,
        timestamp: timestamp,
        rawTimestamp: Date.now(),
        userId: userId,
        profilePic: require("./assets/chat_icon.png"),
      };

      // Add to local state immediately
      setMessages(prevMessages => [...prevMessages, newMessage]);
    
      // Clear input
      setMessageText('');
    
      // Scroll to bottom
      setTimeout(() => scrollToBottom(true), 100);

      // Send to backend
      await createMessageInBackend(newMessage, true);
    
      // Send via WebSocket for real-time delivery
      if (webSocketManager.isSocketConnected()) {
        webSocketManager.sendMessage({
          type: "new_message",
          chatId: chatId,
          messageId: messageId,
          senderId: userId,
          recipientId: recipientId,
          messageType: "text",
          messageContent: textToSend,
          timestamp: new Date().toISOString()
        });
      }

      console.log('[TEXT_MESSAGE] Sent successfully:', messageId);
    
    } catch (error) {
      console.error('[TEXT_MESSAGE] Error sending:', error);
      Alert.alert('Send Failed', 'Could not send message. Please try again.');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const pickImage = async () => {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,  // ✅ NEW - No cropping, just select
      quality: 0.8,          // Keep good quality
    });

    if (!result.canceled && result.assets[0]) {
      setSelectedImage(result.assets[0]);
      console.log('[IMAGE_PICKER] Image selected:', result.assets[0].uri);
    }
  } catch (error) {
    console.error('[IMAGE_PICKER] Error:', error);
    Alert.alert('Error', 'Could not select image');
  }
};

  const removeSelectedImage = () => {
    setSelectedImage(null);
  };

const sendImageMessage = async (imageAsset, captionText = '') => {
  try {
    const messageId = `msg-image-${Date.now()}`;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    // Create optimistic message with local URI for preview
    const newMessage = {
      id: messageId,
      sender: "me",
      type: "image",
      text: captionText,
      imageUri: imageAsset.uri, // Keep local URI for immediate display
      localImageUri: imageAsset.uri, // Store separately for reference
      timestamp: timestamp,
      rawTimestamp: Date.now(),
      userId: userId,
      uploadStatus: 'uploading',
      profilePic: require("./assets/chat_icon.png"),
    };

    // Add to local state immediately
    setMessages(prevMessages => [...prevMessages, newMessage]);
    
    setTimeout(() => scrollToBottom(true), 100);

    // Upload image to S3
    const uploadResult = await uploadImageToS3(imageAsset.uri);
    
    // Parse the upload result to get clean URL
    let uploadedImageUrl;
    try {
      const parsedResult = typeof uploadResult === 'string' ? JSON.parse(uploadResult) : uploadResult;
      uploadedImageUrl = parsedResult.url || uploadResult;
      console.log('[IMAGE_MESSAGE] Parsed S3 URL:', uploadedImageUrl);
    } catch (parseError) {
      console.error('[IMAGE_MESSAGE] Parse error:', parseError);
      uploadedImageUrl = uploadResult;
    }
    
    // Update message with uploaded URL
    setMessages(prevMessages =>
      prevMessages.map(msg =>
        msg.id === messageId
          ? { ...msg, imageUri: uploadedImageUrl, uploadStatus: 'completed', localImageUri: null }
          : msg
      )
    );

    // Create message in backend
    const backendMessage = {
      ...newMessage,
      imageUri: uploadedImageUrl,
      uploadStatus: 'completed'
    };
    
    await createMessageInBackend(backendMessage, true);

    // Send via WebSocket
    if (webSocketManager.isSocketConnected()) {
      webSocketManager.sendMessage({
        type: "new_message",
        chatId: chatId,
        messageId: messageId,
        senderId: userId,
        recipientId: recipientId,
        messageType: "image",
        messageContent: captionText,
        mediaUrl: uploadedImageUrl,
        timestamp: new Date().toISOString()
      });
    }

    console.log('[IMAGE_MESSAGE] Sent successfully:', messageId);

  } catch (error) {
    console.error('[IMAGE_MESSAGE] Error:', error);
    Alert.alert('Upload Failed', 'Could not upload image. Please try again.');
    
    // Mark as failed
    setMessages(prevMessages =>
      prevMessages.map(msg =>
        msg.id === messageId
          ? { ...msg, uploadStatus: 'failed' }
          : msg
      )
    );
  }
};

const uploadImageToS3 = async (imageUri) => {
  try {
    console.log('[S3_IMAGE_UPLOAD] Starting upload:', imageUri);

    const formData = new FormData();
    const fileName = `image_${Date.now()}_${imageUri.split("/").pop()}`;

    formData.append("image", {
      uri: imageUri,
      name: fileName,
      type: "image/jpeg",
    });

    const response = await fetch(`${API_BASE_URL}/images/upload`, {
      method: "POST",
      body: formData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  
    if (!response.ok) {
      const errorText = await response.text();
      console.error('[S3_IMAGE_UPLOAD] Server error:', errorText);
      throw new Error(`Upload failed: ${response.status}`);
    }

    const result = await response.text();
    console.log('[S3_IMAGE_UPLOAD] Raw response:', result);
    
    // Parse the JSON response
    const parsed = JSON.parse(result);
    console.log('[S3_IMAGE_UPLOAD] Parsed response:', parsed);
    
    // Backend now returns signedUrl directly
    const signedUrl = parsed.url || parsed.signedUrl;
    const s3Key = parsed.s3Key;
    
    console.log('[S3_IMAGE_UPLOAD] Signed URL:', signedUrl);
    console.log('[S3_IMAGE_UPLOAD] S3 Key:', s3Key);
    
    // Return the signed URL for immediate display
    return signedUrl;
    
  } catch (error) {
    console.error('[S3_IMAGE_UPLOAD] Error:', error);
    throw error;
  }
};

  // Helper to remove interrupted video from tracking
  const removeInterruptedVideo = async (messageId) => {
    try {
      const interruptedKey = `interrupted_uploads_${userId}`;
      const existing = await AsyncStorage.getItem(interruptedKey);
    
      if (!existing) return;
    
      const interrupted = JSON.parse(existing);
      delete interrupted[messageId];
    
      await AsyncStorage.setItem(interruptedKey, JSON.stringify(interrupted));
      console.log('[INTERRUPTED] Removed from interrupted list:', messageId);
    } catch (error) {
      console.error('[INTERRUPTED] Error removing interrupted video:', error);
    }
  };

  const checkForStuckUploads = async () => {
    try {
      const processingKey = `processing_videos_${userId}`;
      const existing = await AsyncStorage.getItem(processingKey);
      
      if (!existing) return;
    
      const processingVideos = JSON.parse(existing);
      const now = Date.now();
      const stuckThreshold = 2.5 * 60 * 1000; // ⭐ Changed to 2.5 minutes (150 seconds)
      
      console.log('[RECOVERY] Checking processing videos:', Object.keys(processingVideos).length);
      
      for (const [messageId, data] of Object.entries(processingVideos)) {
        const timeElapsed = now - data.timestamp;
      
        if (timeElapsed > stuckThreshold) {
          console.log('[RECOVERY] Found stuck upload:', messageId, 'elapsed:', timeElapsed / 1000, 'seconds');
        
          setMessages(prevMessages => 
            prevMessages.map(msg => 
              msg.id === messageId 
                ? { 
                    ...msg, 
                    uploadStatus: 'interrupted',
                    localVideoUri: data.localVideoUri,
                    errorMessage: 'Upload was interrupted. Tap to retry.'
                  }
                : msg
            )
          );
        
          delete processingVideos[messageId];
        }
      }
    
      await AsyncStorage.setItem(processingKey, JSON.stringify(processingVideos));
    
    } catch (error) {
      console.error('[RECOVERY] Error checking stuck uploads:', error);
    }
  };

  const retryVideoUpload = async (messageId, localVideoUri) => {
    console.log('[RETRY] Starting retry for message:', messageId);
  
    if (!localVideoUri) {
      Alert.alert(
        "Cannot Retry",
        "Local video file not found. Please record the video again.",
        [{ text: "OK" }]
      );
    
      // ⭐ CLEAN UP: Remove from interrupted list and from messages
      await removeInterruptedVideo(messageId);
    
      setMessages(prevMessages => 
        prevMessages.filter(msg => msg.id !== messageId)
      );
      return;
    }
  
    // Verify local file still exists
    try {
      const fileInfo = await FileSystem.getInfoAsync(localVideoUri);
      if (!fileInfo.exists) {
        Alert.alert(
          "File Not Found",
          "The local video file no longer exists. Please record again.",
          [{ text: "OK" }]
        );
        
        // ⭐ CLEAN UP: Remove from interrupted list and from messages
        await removeInterruptedVideo(messageId);
      
        setMessages(prevMessages => 
          prevMessages.filter(msg => msg.id !== messageId)
        );
        return;
      }
    } catch (error) {
      console.error('[RETRY] Error checking file:', error);
      Alert.alert(
        "Error",
        "Could not verify video file. Please record again.",
        [{ text: "OK" }]
      );
    
      // ⭐ CLEAN UP: Remove from interrupted list and from messages
      await removeInterruptedVideo(messageId);
    
      setMessages(prevMessages => 
        prevMessages.filter(msg => msg.id !== messageId)
      );
      return;
    }
  
    // Update message back to processing state (KEEP localVideoUri)
    setMessages(prevMessages => 
      prevMessages.map(msg => 
        msg.id === messageId 
          ? { 
              ...msg, 
              uploadStatus: 'processing',
              videoUri: null,
              errorMessage: null,
              localVideoUri: localVideoUri // Preserve local URI for retry
            }
          : msg
      )
    );
  
    // Restart the upload process
    await uploadAndProcessVideo(messageId, localVideoUri);
  };

const saveProcessingVideo = async (messageId, localVideoUri) => {
  try {
    const processingKey = `processing_videos_${userId}`;
    const existing = await AsyncStorage.getItem(processingKey);
    const processingVideos = existing ? JSON.parse(existing) : {};
    
    const currentTimestamp = Date.now();
    
    processingVideos[messageId] = {
      chatId,
      timestamp: currentTimestamp, // ⭐ Raw timestamp for sorting
      status: 'processing',
      localVideoUri: localVideoUri,
      videoDuration: initialVideoDuration,
      messageTimestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    };
      
    await AsyncStorage.setItem(processingKey, JSON.stringify(processingVideos));
    console.log('[PROCESSING] Saved processing state for:', messageId);
  } catch (error) {
    console.error('[PROCESSING] Error saving processing state:', error);
  }
};

  // Helper to remove from processing list
  const removeProcessingVideo = async (messageId) => {
    try {
      const processingKey = `processing_videos_${userId}`;
      const existing = await AsyncStorage.getItem(processingKey);
      const processingVideos = existing ? JSON.parse(existing) : {};
    
      delete processingVideos[messageId];
    
      await AsyncStorage.setItem(processingKey, JSON.stringify(processingVideos));
      console.log('[PROCESSING] Removed processing state for:', messageId);
    } catch (error) {
      console.error('[PROCESSING] Error removing processing state:', error);
    }
  };

  // Helper to check if video is still processing
  const isVideoStillProcessing = async (messageId) => {
    try {
      const processingKey = `processing_videos_${userId}`;
      const existing = await AsyncStorage.getItem(processingKey);
      const processingVideos = existing ? JSON.parse(existing) : {};
    
      return !!processingVideos[messageId];
    } catch (error) {
      console.error('[PROCESSING] Error checking processing state:', error);
      return false;
    }
  };

  // Process pending messages
  const processMessageQueue = async () => {
    if (messageQueue.length === 0) return;

    console.log(
      `Processing message queue, ${messageQueue.length} items pending`
    );

    // Clone and clear the queue to prevent reprocessing
    const queueToProcess = [...messageQueue];
    setMessageQueue([]);

    for (const message of queueToProcess) {
      try {
        await createMessageInBackend(message);
        console.log(`Successfully synced message ${message.id}`);
      } catch (error) {
        console.error(`Failed to sync message ${message.id}:`, error);
        // Return failed messages to the queue
        setMessageQueue((prev) => [...prev, message]);
        setIsOffline(true);
        break;
      }
    }
  };

// Load chat messages from backend API
const loadChatMessagesFromBackend = async () => {
  try {
    setNetworkError(false);
    console.log(
      `Loading messages for chat ${chatId} and user ${userId} from backend`
    );

    const response = await api.get("/messages", {
      params: { chatId, userId },
    });
  
    if (response.data && response.data.messages) {
      const backendMessages = response.data.messages;
      console.log(
        `Loaded ${backendMessages.length} messages from backend for chat ${chatId}`
      );

      // Transform backend messages WITH image caching
      const transformedMessages = await Promise.all(
        backendMessages.map(async (msg) => {
          let profilePic;
          if (msg.messageType === "video") {
            profilePic = require("./assets/video_icon.png");
          } else if (msg.messageType === "audio") {
            profilePic = require("./assets/mic_clean.png");
          } else {
            profilePic = require("./assets/chat_icon.png");
          }

          const baseMessage = {
            id: msg.messageId || Date.now().toString(),
            sender: msg.senderId === userId ? "me" : "other",
            text: msg.messageContent || "",
            type: msg.messageType || "text",
            audioUri: msg.messageType === "audio" ? msg.mediaUrl : null,
            audioDuration: msg.messageType === "audio" ? msg.audioDuration : "0:00",
            videoUri: msg.messageType === "video" ? msg.mediaUrl : null,
            videoDuration: msg.messageType === "video" ? msg.audioDuration : "0:00",
            timestamp: new Date(msg.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            rawTimestamp: new Date(msg.timestamp).getTime(),
            senderName: msg.senderId === userId ? "You" : chatName,
            profilePic: profilePic,
            userId: userId,
            uploadStatus: 'completed'
          };

          // ⭐ NEW: Handle image caching for ConfidantChatPage
          if (msg.messageType === "image" && msg.mediaUrl) {
            // Check if we already have it locally
            let localPath = await LocalImageManager.getLocalPathForS3Url(msg.mediaUrl);
  
            if (localPath && await LocalImageManager.exists(localPath)) {
              // Already saved locally - use it
              console.log('[BACKEND_IMAGE] ✅ Using existing local image');
              baseMessage.localImageUri = localPath;
              baseMessage.imageUri = localPath;
            } else {
              // Download and save for first time
              console.log('[BACKEND_IMAGE] 📥 Downloading new image');
              try {
                localPath = await LocalImageManager.downloadImage(
                  msg.mediaUrl,
                  msg.messageId
                );
                baseMessage.localImageUri = localPath;
                baseMessage.imageUri = localPath;
              } catch (error) {
                console.error('[BACKEND_IMAGE] Download failed:', error);
                // Don't set localImageUri - will trigger download button
                baseMessage.imageUri = null;
              }
            }
  
            baseMessage.s3ImageUrl = msg.mediaUrl; // Always keep S3 reference
          }

          return baseMessage;
        })
      );

      // ⭐ STEP 1: Load interrupted uploads first (highest priority)
      const interruptedKey = `interrupted_uploads_${userId}`;
      const interruptedData = await AsyncStorage.getItem(interruptedKey);
      const interruptedMessageIds = new Set(); // Track interrupted IDs
      
      if (interruptedData) {
        const interruptedUploads = JSON.parse(interruptedData);
        
        Object.keys(interruptedUploads).forEach(messageId => {
          const data = interruptedUploads[messageId];
          
          if (data.chatId === chatId) {
            interruptedMessageIds.add(messageId); // ⭐ Track this ID
            
            const existsInBackend = transformedMessages.some(msg => msg.id === messageId);
            
            let errorMessage = 'Upload was interrupted. Tap to retry.';
            let errorTitle = 'Upload Interrupted';
            
            if (data.reason === 'app_closed') {
              errorTitle = 'Upload Interrupted';
              errorMessage = 'App was closed during upload';
            }
            
            if (!existsInBackend) {
              console.log('[BACKEND] Restoring interrupted upload:', messageId);
              
              transformedMessages.push({
                id: messageId,
                sender: "me",
                type: "video",
                videoUri: null,
                localVideoUri: data.localVideoUri,
                videoDuration: data.videoDuration,
                timestamp: data.messageTimestamp,
                rawTimestamp: data.timestamp,
                userId: userId,
                uploadStatus: 'interrupted',
                errorReason: data.reason,
                errorTitle: errorTitle,
                errorMessage: errorMessage,
                profilePic: require("./assets/video_icon.png")
              });
            } else {
              console.log('[BACKEND] Updating existing message to interrupted:', messageId);
              const index = transformedMessages.findIndex(msg => msg.id === messageId);
              if (index >= 0) {
                transformedMessages[index] = {
                  ...transformedMessages[index],
                  uploadStatus: 'interrupted',
                  localVideoUri: data.localVideoUri,
                  errorReason: data.reason,
                  errorTitle: errorTitle,
                  errorMessage: errorMessage
                };
              }
            }
          }
        });
      }

      // ⭐ STEP 2: Handle processing videos (but skip if already marked as interrupted)
      const processingKey = `processing_videos_${userId}`;
      const processingData = await AsyncStorage.getItem(processingKey);
      
      if (processingData) {
        const processingVideos = JSON.parse(processingData);
        
        Object.keys(processingVideos).forEach(messageId => {
          const processingVideoData = processingVideos[messageId];
        
          // ⭐ CRITICAL: Skip if this video is in interrupted list
          if (interruptedMessageIds.has(messageId)) {
            console.log('[BACKEND] Skipping processing video (already interrupted):', messageId);
            return; // Skip this one
          }
          
          if (processingVideoData.chatId === chatId) {
            const existsInMessages = transformedMessages.some(msg => msg.id === messageId);
          
            if (!existsInMessages) {
              console.log('[BACKEND] Restoring processing message:', messageId);
            
              transformedMessages.push({
                id: messageId,
                sender: "me",
                type: "video",
                videoUri: null,
                localVideoUri: processingVideoData.localVideoUri,
                videoDuration: processingVideoData.videoDuration,
                timestamp: processingVideoData.messageTimestamp,
                rawTimestamp: processingVideoData.timestamp,
                userId: userId,
                uploadStatus: 'processing',
                profilePic: require("./assets/video_icon.png")
              });
            } else {
              // ⭐ Update existing message to processing (only if not interrupted)
              const index = transformedMessages.findIndex(msg => msg.id === messageId);
              if (index >= 0 && transformedMessages[index].uploadStatus !== 'interrupted') {
                console.log('[BACKEND] Confirming processing status for:', messageId);
                transformedMessages[index].uploadStatus = 'processing';
                transformedMessages[index].localVideoUri = processingVideoData.localVideoUri;
              }
            }
          }
        });
      }

      // Sort by raw timestamp
      transformedMessages.sort((a, b) => {
        const timeA = a.rawTimestamp || 0;
        const timeB = b.rawTimestamp || 0;
        return timeA - timeB;
      });

      if (isMountedRef.current) {
        console.log('[BACKEND] Setting messages from backend');
        setMessages(transformedMessages);
        setIsLoading(false);
        setIsOffline(false);
      }

      // Save to local storage with cached paths
      const messagesToSave = transformedMessages.filter(msg => {
        if (msg.type === 'video' && msg.sender === 'me' && msg.uploadStatus === 'completed') {
          console.log('[BACKEND] Skipping local save for completed backend video:', msg.id);
          return false;
        }
        return true;
      });

      await AsyncStorage.setItem(
        `user_${userId}_chat_messages_${chatId}`,
        JSON.stringify(messagesToSave)
      );
      
      console.log(`[BACKEND] Saved ${messagesToSave.length} messages locally`);

      markMessagesAsReadInBackend();
    } else {
      console.log("No messages found from backend");
      loadChatMessagesFromStorage();
    }
  } catch (error) {
    console.error(`Error loading chat messages from backend:`, error);
    setNetworkError(true);
    setIsOffline(true);
    startNetworkRetryTimer();
    loadChatMessagesFromStorage();
  }
};
  // Mark messages as read in the backend
  const markMessagesAsReadInBackend = async () => {
    if (isOffline) {
      console.log("Offline: Skipping marking messages as read");
      return;
    }

    try {
      await api.put(`/chats/${chatId}/read`, { userId });
      console.log("Messages marked as read in backend");
    } catch (error) {
      console.error("Error marking messages as read:", error);
      setIsOffline(true);
      startNetworkRetryTimer();
    }
  };

  // Load chat messages from AsyncStorage (fallback)
  const loadChatMessagesFromStorage = async () => {
    try {
      const savedMessages = await AsyncStorage.getItem(
        `user_${userId}_chat_messages_${chatId}`
      );

      if (savedMessages) {
        const parsedMessages = JSON.parse(savedMessages);
        console.log(
          `Loaded ${parsedMessages.length} messages from local storage for chat ${chatId}`
        );

        if (isMountedRef.current) {
          setMessages(parsedMessages);
          setIsLoading(false);
        }
      } else if (isNewChat && initialVideoUri) {
        createInitialChat();
      } else {
        if (isMountedRef.current) {
          setMessages([]);
          setIsLoading(false);
        }
      }
    } catch (error) {
      console.error(`Error loading chat messages from storage:`, error);
      if (isMountedRef.current) {
        setIsLoading(false);
        setMessages([]);
      }
    }
  };

  // Create initial chat with welcome messages
  const createInitialChat = async () => {
    // Create a unique chat ID if not provided
    const chatIdToUse = chatId || `chat-${Date.now()}`;

    // First create the chat in the backend
    if (!isOffline) {
      try {
        await api.post("/chats", {
          chatId: chatIdToUse,
          participants: [userId, `confidant-${confidantNumber}`],
          conversationName: chatName,
          conversationType: "video",
          userId: userId,
          confidantNumber: confidantNumber,
        });
        console.log(`Created new chat with ID ${chatIdToUse} in backend`);
      } catch (error) {
        console.error("Error creating chat in backend:", error);
        setNetworkError(true);
        setIsOffline(true);
        startNetworkRetryTimer();
      }
    } else {
      console.log("Offline: Chat will be created when connection is restored");
    }

    // Initialize with empty array
    let initialMessages = [];

    // Add initial video message if provided
    if (initialVideoUri) {
      // If it's a local URI, upload to S3 first
      let finalVideoUri = initialVideoUri;
      if (initialVideoUri.startsWith("file://")) {
        try {
          finalVideoUri = await uploadVideoToS3(initialVideoUri);
        } catch (error) {
          console.error("Error uploading initial video to S3:", error);
          // Continue with local URI as fallback
        }
      }

      initialMessages.push({
        id: `msg-initial-video-${Date.now() + 2}`,
        sender: "me",
        type: "video",
        videoUri: finalVideoUri,
        videoDuration: initialVideoDuration,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: userId,
      });
    }

    if (isMountedRef.current) {
      setMessages(initialMessages);
      setIsLoading(false);
    }

    // Save to local storage
    await AsyncStorage.setItem(
      `user_${userId}_chat_messages_${chatId}`,
      JSON.stringify(initialMessages)
    );

    // Add to backend message queue for sending when online
    if (isOffline) {
      setMessageQueue((prev) => [...prev, ...initialMessages]);
    } else {
      // Send directly to backend if online
      for (const message of initialMessages) {
        await createMessageInBackend(message);
      }
    }
  };

  // Create a message in the backend
const createMessageInBackend = async (message, saveLocally = false) => {
  if (isOffline) {
    console.log(`Offline: Adding message ${message.id} to queue`);
    setMessageQueue((prev) => [...prev, message]);
    return false;
  }

  try {
    const token = await TokenManager.getToken();
    
    // ⭐ PREPARE mediaUrl - handle image, audio, and video
    let mediaUrl = message.audioUri || message.videoUri || message.imageUri || null;
    
    // ⭐ SPECIAL HANDLING FOR IMAGES - Remove signature before saving
    if (message.type === "image" && message.imageUri) {
      console.log('[BACKEND_SAVE_IMAGE] Original image URI:', message.imageUri);
      
      // If it's a signed URL (has ?X-Amz-), remove the signature part
      if (message.imageUri.includes('?X-Amz-')) {
        mediaUrl = message.imageUri.split('?')[0];
        console.log('[BACKEND_SAVE_IMAGE] ✅ Removed signature, saving base URL:', mediaUrl);
      } else {
        mediaUrl = message.imageUri;
        console.log('[BACKEND_SAVE_IMAGE] Using URL as-is:', mediaUrl);
      }
    }
  
    const messageData = {
      id: message.id,
      chatId: chatId,
      messageId: message.id,
      senderId: message.sender === "me" ? userId : recipientId,
      recipientId: recipientId,
      messageContent: message.text || "",
      timestamp: new Date().toISOString(),
      readBy: [],
      messageType: message.type || "text",
      mediaUrl: mediaUrl,  // ✅ Now includes image URLs
      mediaStatus: (message.audioUri || message.videoUri || message.imageUri) ? "completed" : null,
      audioDuration: message.audioDuration || message.videoDuration || null,
    };

    // For video messages, ensure we have the S3 URL
    if (message.type === "video" && message.videoUri) {
      if (message.videoUri.startsWith("file://")) {
        try {
          const s3Url = await uploadVideoToS3(message.videoUri);
          messageData.mediaUrl = s3Url;
        } catch (uploadError) {
          console.error('Failed to upload video for backend:', uploadError);
          setMessageQueue((prev) => [...prev, message]);
          return false;
        }
      } else {
        messageData.mediaUrl = message.videoUri;
      }
    }

    console.log('[BACKEND_SAVE] Sending to backend:', {
      messageId: messageData.messageId,
      type: messageData.messageType,
      mediaUrl: messageData.mediaUrl
    });

    const response = await api.post("/messages", messageData, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    console.log("✅ Message saved to backend:", response.data);
    
    // IMPORTANT: Do NOT save backend response to local storage for images/videos
    // Only save if explicitly requested (for text messages)
    if (saveLocally && message.type !== "video" && message.type !== "image") {
      await AsyncStorage.setItem(
        `user_${userId}_chat_messages_${chatId}`,
        JSON.stringify(messages)
      );
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Error creating message ${message.id} in backend:`, error);
    
    if (error.code === 'NETWORK_ERROR' || error.message.includes('network')) {
      setIsOffline(true);
      setNetworkError(true);
    }
    
    setMessageQueue((prev) => [...prev, message]);
    return false;
  }
};

  // Get signed URL for audio files (keep for incoming audio messages)
  const getSignedUrl = async (audioUri) => {
    console.log("Getting signed URL for audio:", audioUri);

    audioUri = String(audioUri);

    if (audioUri.includes("s3.ap-south-1.amazonaws.com")) {
      try {
        console.log("Getting presigned URL for S3 audio:", audioUri);

        const bucketName = "sayithereuploadaudio";
        const s3Key = audioUri.split(
          bucketName + ".s3.ap-south-1.amazonaws.com/"
        )[1];
        
        if (!s3Key) {
          console.error("Could not extract S3 key from URI:", audioUri);
          return audioUri;
        }

        const response = await axios.get(
          "https://sayit-here.com//api/audio/signed-url",
          {
            params: { key: s3Key },
          }
        );

        if (response.data && response.data.signedUrl) {
          console.log("Got presigned URL:", response.data.signedUrl);
          return response.data.signedUrl;
        } else {
          console.error("Failed to get presigned URL:", response.data);
          return audioUri;
        }
      } catch (error) {
        console.error("Error getting signed URL:", error);
        return audioUri;
      }
    }

    return audioUri;
  };

  // Upload video to S3 via backend API
  const uploadVideoToS3 = async (fileUri) => {
    return new Promise(async (resolve, reject) => {
      const uploadTimeout = setTimeout(() => {
        reject(new Error('Upload timeout - please check your connection'));
      }, 120000); // Increased to 2 minutes

      try {
        console.log(`[S3_UPLOAD] Starting upload: ${fileUri}`);
        
        // Verify file exists first
        const fileInfo = await FileSystem.getInfoAsync(fileUri);
        if (!fileInfo.exists) {
          throw new Error('Video file not found');
        }
        
        console.log(`[S3_UPLOAD] File verified, size: ${fileInfo.size} bytes`);

        // Create form data
        const formData = new FormData();
        const fileName = `video_${Date.now()}_${fileUri.split("/").pop() || 'video.mp4'}`;

        formData.append("video", {
          uri: fileUri,
          name: fileName,
          type: "video/mp4",
        });

        console.log(`[S3_UPLOAD] Uploading file: ${fileName}`);

        // Upload with retry logic
        let retries = 3;
        let response;
        
        while (retries > 0) {
          try {
            response = await fetch(`${API_BASE_URL}/upload-video`, {
              method: "POST",
              body: formData,
              headers: {
                "Content-Type": "multipart/form-data",
              },
            });

            if (response.ok) {
              break; // Success, exit retry loop
            } else if (response.status >= 500 && retries > 1) {
              // Server error, retry
              console.log(`[S3_UPLOAD] Server error ${response.status}, retrying...`);
              retries--;
              await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
              continue;
            } else {
              // Client error or final retry
              const errorText = await response.text();
              throw new Error(`Upload failed: ${response.status} - ${errorText}`);
            }
          } catch (fetchError) {
            if (retries > 1) {
              console.log(`[S3_UPLOAD] Network error, retrying...`);
              retries--;
              await new Promise(resolve => setTimeout(resolve, 2000));
              continue;
            } else {
              throw fetchError;
            }
          }
        }

        clearTimeout(uploadTimeout);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Upload failed: ${response.status} - ${errorText}`);
        }

        const result = await response.text();
        console.log('[S3_UPLOAD] Upload successful:', result);
        
        resolve(result);
        
      } catch (error) {
        clearTimeout(uploadTimeout);
        console.error('[S3_UPLOAD] Upload failed:', error);
        reject(error);
      }
    });
  };

  // Network status check and retry
  const startNetworkRetryTimer = () => {
    if (networkRetryTimerRef.current) return;

    networkRetryTimerRef.current = setInterval(async () => {
      try {
        const response = await api.get("/status");
        if (response.data && response.data.status === "ok") {
          console.log("Network connection restored");
          setIsOffline(false);
          setNetworkError(false);
          clearInterval(networkRetryTimerRef.current);
          networkRetryTimerRef.current = null;
        }
      } catch (error) {
        console.log("Network still unavailable");
      }
    }, 10000); // Check every 10 seconds
  };

  useEffect(() => {
    // PREVENT backend reload when we just added a new video
    if (isNewVideo && initialVideoUri && navigationTimestamp) {
      console.log('[INIT] BLOCKED backend reload - new video detected');
      return;
    }
  
    // Load from backend
    console.log('[INIT] Loading messages from backend');
    loadChatMessagesFromBackend();
  }, [chatId, isNewChat, userId]);

  // Save chat messages whenever they change
  useEffect(() => {
    const saveChatMessages = async () => {
      if (messages.length > 0) {
        try {
          await AsyncStorage.setItem(
            `user_${userId}_chat_messages_${chatId}`,
            JSON.stringify(messages)
          );
          console.log(
            `Saved ${messages.length} messages locally for chat ${chatId}`
          );
        } catch (error) {
          console.error(`Error saving chat messages locally:`, error);
        }
      }
    };

    if (!isLoading && messages.length > 0) {
      saveChatMessages();
    }
  }, [messages, chatId, isLoading, userId]);

  // Navigate to video recording screen
  const navigateToVideoRecording = () => {
    navigation.navigate("VideoRecording", {
      chatId: chatId,
      chatName: chatName,
      confidantNumber: confidantNumber,
      userId: userId,
      returnTo: "ConfidantChatPage",
    });
  };

  // Audio playback functions (keep for incoming audio messages)
  const playAudio = async (audioUri, messageId) => {
    try {
      console.log(`[AUDIO] Starting playback for: ${audioUri}`);

      // If clicking on the same audio that's currently playing, pause it
      if (currentlyPlayingId === messageId && isPlaying && soundRef.current) {
        console.log("[AUDIO] Pausing current audio");
        await soundRef.current.pauseAsync();
      
        // Get current position and store it
        const status = await soundRef.current.getStatusAsync();
        if (status.isLoaded && status.positionMillis) {
          setAudioPausedPositions(prev => ({
            ...prev,
            [messageId]: status.positionMillis
          }));
        }
      
        setIsPlaying(false);
        return;
      }

      // If clicking on the same audio that's paused, resume it
      if (currentlyPlayingId === messageId && !isPlaying && soundRef.current) {
        console.log("[AUDIO] Resuming paused audio");
        await soundRef.current.playAsync();
        setIsPlaying(true);
        return;
      }

      // Stop current audio if playing - WITHOUT calling stopAudio()
      if (soundRef.current) {
        console.log("[AUDIO] Stopping current audio before playing new one");
        // Clean up without triggering intermediate state updates
        try {
          await soundRef.current.stopAsync();
          await soundRef.current.unloadAsync();
        } catch (err) {
          console.error("[AUDIO] Error during cleanup:", err);
        }
        soundRef.current = null;
      }

      // Pause any playing video
      if (currentlyPlayingId && videoRefs.current[currentlyPlayingId]) {
        try {
          await videoRefs.current[currentlyPlayingId].pauseAsync();
        } catch (err) {
          console.error("[AUDIO] Error pausing video:", err);
        }
      }

      // Set audio mode for playback - do this once in component mount instead
      console.log("[AUDIO] Setting audio mode...");
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: 1, // Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX
        interruptionModeAndroid: 1, // Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      // Determine final playback URI
      let playbackUri = audioUri;

      // If S3 URL, use directly as we're skipping signed URL for now
      if (audioUri.includes("s3.ap-south-1.amazonaws.com")) {
        console.log("[AUDIO] Using S3 URL directly");
        playbackUri = audioUri;
      }

      // For local files, verify they exist
      if (playbackUri.startsWith("file://")) {
        const fileInfo = await FileSystem.getInfoAsync(playbackUri);
        if (!fileInfo.exists) {
          throw new Error(`Local audio file does not exist: ${playbackUri}`);
        }
        console.log("[AUDIO] Local file exists, size:", fileInfo.size);
      }

      console.log("[AUDIO] Creating sound object with URI:", playbackUri);

      // Create sound object
      const soundObject = new Audio.Sound();

      // Set up statusUpdate before loading to catch all events
      soundObject.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded) {
          const currentTimeSeconds = Math.floor((status.positionMillis || 0) / 1000);
          const totalDurationSeconds = Math.floor((status.durationMillis || 1) / 1000);
          const progressPercentage = Math.min(((status.positionMillis || 0) / (status.durationMillis || 1)) * 100, 100);

          // Update progress and current time
          setAudioProgress(prev => ({
            ...prev,
            [messageId]: progressPercentage
          }));
        
          setAudioCurrentTime(prev => ({
            ...prev,
            [messageId]: `${Math.floor(currentTimeSeconds / 60)}:${(currentTimeSeconds % 60).toString().padStart(2, '0')}`
          }));

          if (status.didJustFinish) {
            console.log("[AUDIO] Playback finished normally");
            // Batch all state updates together first
            setAudioProgress(prev => ({ ...prev, [messageId]: 0 }));
            setAudioCurrentTime(prev => ({ ...prev, [messageId]: "0:00" }));
            setAudioPausedPositions(prev => ({ ...prev, [messageId]: 0 }));
            setIsPlaying(false);
            setCurrentlyPlayingId(null);
            // Clean up after state updates
            cleanupSound(soundObject);
          }
        } else if (status.error) {
          console.error("[AUDIO] Playback error in status update:", status.error);
          cleanupSound(soundObject);
        }
      });

      // Store reference immediately to prevent race conditions
      soundRef.current = soundObject;

      // Update UI state immediately for better feedback
      setIsPlaying(true);
      setCurrentlyPlayingId(messageId);

      try {
        // Load with optimized options for progress tracking
        const loadOptions = {
          progressUpdateIntervalMillis: 100, // Update every 100ms for smooth progress
          shouldPlay: false, // Don't auto-play, we'll control this
        };

        // Load the audio
        await soundObject.loadAsync({ uri: playbackUri }, loadOptions);

        // Check if there's a paused position for this audio
        const pausedPosition = audioPausedPositions[messageId] || 0;
      
        if (pausedPosition > 0) {
          console.log(`[AUDIO] Resuming from position: ${pausedPosition}ms`);
          await soundObject.setPositionAsync(pausedPosition);
        }

        // Start playing
        await soundObject.playAsync();

        console.log("[AUDIO] Audio loaded and playing");
      } catch (playError) {
        console.error("[AUDIO] Error during audio loading or playback:", playError);
        cleanupSound(soundObject);
        throw playError;
      }
    } catch (error) {
      console.error(`[AUDIO] Critical error playing audio (${audioUri}):`, error);

      // Show user-friendly error messages
      if (error.message.includes("403") || error.message.includes("Forbidden")) {
        Alert.alert("Access Denied", "You don't have permission to access this audio file.");
      } else if (error.message.includes("network") || error.message.includes("timeout") || error.message.includes("ENOTFOUND")) {
        Alert.alert("Network Error", "Please check your internet connection and try again.");
      } else if (error.message.includes("file does not exist")) {
        Alert.alert("File Not Found", "The audio file could not be found on your device.");
      } else if (error.message.includes("Unable to resolve host")) {
        Alert.alert("Connection Error", "Could not connect to audio server. Please check your internet connection.");
      } else {
        Alert.alert("Playback Error", `Could not play this audio: ${error.message}`);
      }

      // Ensure cleanup
      if (soundRef.current) {
        cleanupSound(soundRef.current);
      } else {
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }
    }
  };

  // Define the cleanupSound function - optimized to not trigger state updates
  const cleanupSound = async (sound) => {
    try {
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        console.log("[AUDIO] Sound cleaned up successfully");
      }
    } catch (error) {
      console.error("[AUDIO] Error during sound cleanup:", error);
    } finally {
      // Only reset ref, don't update playing state here to avoid flicker
      if (soundRef.current === sound) {
        soundRef.current = null;
      }
    }
  };
    // Clear paused positions when leaving the page
    useEffect(() => {
      return () => {
        // Clear all paused positions when component unmounts
        setAudioPausedPositions({});
        setAudioProgress({});
        setAudioCurrentTime({});
      };
    }, []);

  // Stop audio function with improved error handling
  const stopAudio = async () => {
    if (!soundRef.current) return;

    try {
      console.log("[AUDIO] Stopping audio playback");
    
      // Get current position before stopping (for pause functionality)
      if (currentlyPlayingId) {
        const status = await soundRef.current.getStatusAsync();
        if (status.isLoaded && status.positionMillis) {
          setAudioPausedPositions(prev => ({
            ...prev,
            [currentlyPlayingId]: status.positionMillis
          }));
        }
      }

      await cleanupSound(soundRef.current);
      console.log("[AUDIO] Audio stopped and unloaded successfully");
    } catch (error) {
      console.error("[AUDIO] Error stopping audio:", error);
      // Force reset state even on error
      soundRef.current = null;
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };

  useEffect(() => {
    // Set up audio mode once during component mount
    const setupAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          interruptionModeIOS: 1,
          interruptionModeAndroid: 1,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
        console.log("[AUDIO] Audio mode set up on component mount");
      } catch (error) {
        console.error("[AUDIO] Error setting up audio mode:", error);
      }
    };
    setupAudio();
    // Clean up on unmount
    return () => {
      if (soundRef.current) {
        cleanupSound(soundRef.current);
      }
    };
  }, []);

  // Add this function to debug message data
  const debugVideoMessage = (message) => {
    console.log('[VIDEO_DEBUG] Message data:', {
      id: message.id,
      type: message.type,
      videoUri: message.videoUri,
      videoDuration: message.videoDuration,
      sender: message.sender,
      timestamp: message.timestamp
    });
  
    // Check if video URI is accessible
    if (message.videoUri && message.videoUri.startsWith('file://')) {
      FileSystem.getInfoAsync(message.videoUri)
        .then(info => {
          console.log('[VIDEO_DEBUG] File info:', info);
        })
        .catch(error => {
          console.error('[VIDEO_DEBUG] File access error:', error);
        });
    }
  };

  const getVideoSignedUrl = async (videoUri) => {
    console.log("Getting signed URL for video:", videoUri);

    // Ensure videoUri is a clean string
    videoUri = String(videoUri).trim();
    
    // Remove any potential JSON artifacts or extra characters
    videoUri = videoUri.replace(/['"{}]/g, '');
    
    console.log("Cleaned video URI:", videoUri);

    // Check if it's an S3 URL that needs signing
    if (videoUri.includes("s3.ap-south-1.amazonaws.com")) {
      try {
        console.log("Getting presigned URL for S3 video:", videoUri);

        // Extract the bucket name and key from the S3 URL
        const bucketName = "sayithereblurredvideos";
        
        // More robust key extraction
        let s3Key;
        const bucketUrl = `${bucketName}.s3.ap-south-1.amazonaws.com/`;
        const keyStartIndex = videoUri.indexOf(bucketUrl);


        // Cloud front: d141x16dkloeek.cloudfront.net


        if (keyStartIndex !== -1) {
          s3Key = videoUri.substring(keyStartIndex + bucketUrl.length);
          // Clean the key of any trailing characters or artifacts
          s3Key = s3Key.trim().replace(/['"{}]/g, '');
          
          // Remove any query parameters that might be attached
          const queryIndex = s3Key.indexOf('?');
          if (queryIndex !== -1) {
            s3Key = s3Key.substring(0, queryIndex);
          }
          
          console.log("Extracted S3 key:", s3Key);
        }
        
        if (!s3Key || s3Key === '') {
          console.error("Could not extract S3 key from video URI:", videoUri);
          return videoUri;
        }

        // Validate the key format (should end with .mp4 or other video extension)
        if (!s3Key.match(/\.(mp4|mov|avi|wmv|flv|webm|mkv)$/i)) {
          console.warn("S3 key doesn't appear to have a valid video extension:", s3Key);
        }

        console.log("Making request to backend with key:", s3Key);

        // Call your backend API to get signed URL for video
        const response = await axios.get(
          "https://sayit-here.com/api/video/signed-url",
          {
            params: { key: s3Key },
            timeout: 10000 // 10 second timeout
          }
        );

        console.log("Backend response:", JSON.stringify(response.data, null, 2));

        if (response.data && response.data.signedUrl) {
          console.log("Got presigned video URL:", response.data.signedUrl);
          return response.data.signedUrl;
        } else {
          console.error("Failed to get presigned video URL:", response.data);
          return videoUri;
        }
      } catch (error) {
        console.error("Error getting video signed URL:", error);
        if (error.response) {
          console.error("Error response data:", error.response.data);
          console.error("Error response status:", error.response.status);
        }
        return videoUri;
      }
    }

    return videoUri;
  };
  
  const pauseVideo = async (messageId) => {
    try {
      if (videoRefs.current[messageId]) {
        await videoRefs.current[messageId].pauseAsync();
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
        console.log(`[VIDEO] Paused video: ${messageId}`);
      }
    } catch (error) {
      console.error(`[VIDEO] Error pausing video:`, error);
      // Reset state even if pause fails
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };

  const openFullscreenVideo = async (videoItem) => {
    if (!videoItem.videoUri) {
      Alert.alert("Error", "Video not available");
      return;
    }

    console.log('[FULLSCREEN] Opening video:', videoItem.id);

    // Stop any playing audio first
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      } catch (err) {
        console.error('[FULLSCREEN] Error stopping audio:', err);
      }
    }

    // Pause other videos if needed
    if (currentlyPlayingId && currentlyPlayingId !== videoItem.id && videoRefs.current[currentlyPlayingId]) {
      try {
        await videoRefs.current[currentlyPlayingId].pauseAsync();
      } catch (err) {
        console.error('[FULLSCREEN] Error pausing video:', err);
      }
    }

    // Batch state updates
    setCurrentlyPlayingId(videoItem.id);
    setIsPlaying(false); // Reset audio playing state

    try {
      let playbackUri = videoItem.videoUri;

      // Get signed URL if needed
      if (playbackUri.includes('s3.ap-south-1.amazonaws.com')) {
        playbackUri = await getVideoSignedUrl(playbackUri);
      }

      setFullscreenVideo({
      ...videoItem,
        playbackUri: playbackUri
      });
      setIsFullscreenVisible(true);

    } catch (error) {
      console.error('[FULLSCREEN] Error:', error);
      setCurrentlyPlayingId(null);
      Alert.alert("Video Error", "Could not load video for playback");
    }
  };

  const closeFullscreenVideo = () => {
    console.log('[FULLSCREEN] Closing video');
  
    setCurrentlyPlayingId(null);
    setIsFullscreenVisible(false);

    setTimeout(() => {
      setFullscreenVideo(null);
    }, 300);
  }

  const formatTime = (timeInSeconds) => {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleVideoEnd = () => {
    // Auto close when video ends
    closeFullscreenVideo();
  };

  // Add this component before FullscreenVideoModal
  // const ProcessingMaskOverlay = ({ isProcessing }) => {
  //   const [pulseAnim] = useState(new Animated.Value(1));

  //   useEffect(() => {
  //     if (isProcessing) {
  //       // Create pulsing animation
  //       Animated.loop(
  //         Animated.sequence([
  //           Animated.timing(pulseAnim, {
  //             toValue: 1.2,
  //             duration: 1000,
  //             useNativeDriver: true,
  //           }),
  //           Animated.timing(pulseAnim, {
  //             toValue: 1,
  //             duration: 1000,
  //             useNativeDriver: true,
  //           }),
  //         ])
  //       ).start();
  //     }
  //   }, [isProcessing]);

  //   if (!isProcessing) return null;

  //   return (
  //     <View style={ConfidantChatPageStyles.processingMaskOverlay}>
  //       <Animated.Image
  //         source={require("./assets/mask_icon.png")} // Add your mask image
  //         style={[
  //           ConfidantChatPageStyles.maskIcon,
  //           {
  //             transform: [{ scale: pulseAnim }]
  //           }
  //         ]}
  //       />
  //       <ActivityIndicator 
  //         size="small" 
  //         color="white" 
  //         style={{ marginTop: 10 }}
  //       />
  //       <Text style={ConfidantChatPageStyles.processingMaskText}>
  //         Masking your face...
  //       </Text>
  //       </View>
  // );
  // };

  // Fullscreen Video Modal Component
  const FullscreenVideoModal = ({ video, visible, onClose, onVideoEnd }) => {
    const [fullscreenVideoRef, setFullscreenVideoRef] = useState(null);
    const [isFullscreenLoaded, setIsFullscreenLoaded] = useState(false);
    const [videoStatus, setVideoStatus] = useState({
      position: 0,
      duration: 0,
      isPlaying: false
    });

  const stableVideoSource = useMemo(() => {
    if (!video?.playbackUri) return null;  // ✅ Use playbackUri
    return { uri: video.playbackUri };
  }, [video?.id]);

    // Create a stable key that won't change during playback
    const stableVideoKey = useMemo(() => {
      if (!video) return null;
      return `stable-${video.id}`;
    }, [video?.id]);

    // Reset state when modal closes or video changes
    useEffect(() => {
      if (!visible || !video) {
        setIsFullscreenLoaded(false);
        setVideoStatus({ position: 0, duration: 0, isPlaying: false });
      }
    }, [visible, video?.id]);

    // Auto-play when video is loaded
    useEffect(() => {
      if (isFullscreenLoaded && fullscreenVideoRef) {
        setTimeout(() => {
          fullscreenVideoRef.playAsync().catch(console.error);
        }, 300);
      }
    }, [isFullscreenLoaded, fullscreenVideoRef]);

    if (!visible || !video) return null;

    // Use the locked playback URI - this will NEVER change during playback
    const videoSource = video.sessionPlaybackUri;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <View style={ConfidantChatPageStyles.fullscreenContainer}>
          <StatusBar hidden />

          <TouchableOpacity
            style={ConfidantChatPageStyles.fullscreenCloseButton}
            onPress={onClose}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>

          {/* Video component with LOCKED source - never changes during playback */}
          <Video
            key={stableVideoKey} // Changed from URI-based to session-based key
            ref={setFullscreenVideoRef}
            source={stableVideoSource} 
            style={ConfidantChatPageStyles.fullscreenVideoPlayer}
            resizeMode="contain"
            shouldPlay={false}
            isLooping={false}
            useNativeControls={false}
            progressUpdateIntervalMillis={1000}
            onPlaybackStatusUpdate={(status) => {
              if (status.error) {
                console.error('[FULLSCREEN] Video error:', status.error);
                Alert.alert("Video Error", "Could not play video");
                onClose();
                return;
              }

              if (status.isLoaded) {
                const currentPosition = Math.floor((status.positionMillis || 0) / 1000);
                const totalDuration = Math.floor((status.durationMillis || 0) / 1000);
              
                setVideoStatus({
                  position: currentPosition,
                  duration: totalDuration,
                  isPlaying: status.isPlaying,
                  positionMillis: status.positionMillis || 0,
                  durationMillis: status.durationMillis || 0
                });
              }

              if (status.didJustFinish) {
                onVideoEnd();
              }
            }}
            onLoad={(status) => {
              console.log('Fullscreen video loaded successfully');
              setIsFullscreenLoaded(true);
            }}
            onError={(error) => {
              console.error('[FULLSCREEN] Video error:', error);
              Alert.alert("Video Error", "Could not play video");
              onClose();
            }}
          />

          {/* Loading indicator */}
          {!isFullscreenLoaded && (
            <View style={[ConfidantChatPageStyles.fullscreenVideoPlayer, {
              position: 'absolute',
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: 'rgba(0,0,0,0.8)'
            }]}>
              <ActivityIndicator size="large" color="white" />
              <Text style={{ color: 'white', marginTop: 10 }}>Loading video...</Text>
            </View>
          )}

          {/* Controls remain the same */}
          {isFullscreenLoaded && (
            <View style={ConfidantChatPageStyles.fullscreenControls}>
              <TouchableOpacity
                style={ConfidantChatPageStyles.fullscreenPlayButton}
                onPress={() => {
                  if (fullscreenVideoRef) {
                    if (videoStatus.isPlaying) {
                      fullscreenVideoRef.pauseAsync();
                    } else {
                      fullscreenVideoRef.playAsync();
                    }
                  }
                }}
              >
                <Ionicons 
                  name={videoStatus.isPlaying ? "pause" : "play"} 
                  size={24} 
                  color="white" 
                />
              </TouchableOpacity>

              <View style={ConfidantChatPageStyles.progressContainer}>
                <View style={ConfidantChatPageStyles.progressBarBackground}>
                  <View 
                    style={[
                      ConfidantChatPageStyles.progressBarFill,
                      { 
                        width: videoStatus.duration > 0 
                          ? `${(videoStatus.position / videoStatus.duration) * 100}%` 
                          : '0%'
                      }
                    ]} 
                  />
                </View>
              </View>

              <Text style={ConfidantChatPageStyles.timeDisplay}>
                {formatTime(videoStatus.position)} / {formatTime(videoStatus.duration)}
              </Text>
            </View>
          )}
        </View>
      </Modal>
    );
  };

  // Open fullscreen image viewer
  const openFullscreenImage = async (imageItem) => {
    console.log('[FULLSCREEN_IMAGE] Opening:', imageItem.imageUri);
    console.log('[FULLSCREEN_IMAGE] Audio state check:', {
      isPlaying,
      hasSoundRef: !!soundRef.current,
      currentlyPlayingId
    });
    
    // Pause any playing audio - more robust check
    if (soundRef.current) {
      console.log('[FULLSCREEN_IMAGE] Sound ref exists, attempting to pause');
      try {
        // Check if audio is actually playing
        const status = await soundRef.current.getStatusAsync();
        console.log('[FULLSCREEN_IMAGE] Current audio status:', {
          isLoaded: status.isLoaded,
          isPlaying: status.isPlaying,
          positionMillis: status.positionMillis
        });
        
        if (status.isLoaded && status.isPlaying) {
          console.log('[FULLSCREEN_IMAGE] Pausing audio before opening image');
          await soundRef.current.pauseAsync();
          
          // Store current position for resume
          if (currentlyPlayingId && status.positionMillis) {
            setAudioPausedPositions(prev => ({
              ...prev,
              [currentlyPlayingId]: status.positionMillis
            }));
          }
          
          setIsPlaying(false);
          console.log('[FULLSCREEN_IMAGE] Audio paused successfully');
        } else {
          console.log('[FULLSCREEN_IMAGE] Audio not playing, no need to pause');
        }
      } catch (error) {
        console.error('[FULLSCREEN_IMAGE] Error pausing audio:', error);
        // Force reset on error
        setIsPlaying(false);
      }
    } else {
      console.log('[FULLSCREEN_IMAGE] No sound ref, skipping pause');
    }
    
    setFullscreenImage(imageItem);
    setIsFullscreenImageVisible(true);
  };

  // Close fullscreen image viewer
  const closeFullscreenImage = async () => {
    console.log('[FULLSCREEN_IMAGE] Closing');
    setIsFullscreenImageVisible(false);
    
    // Resume audio if it was playing
    if (currentlyPlayingId && soundRef.current && audioPausedPositions[currentlyPlayingId]) {
      console.log('[FULLSCREEN_IMAGE] Resuming audio after closing image');
      try {
        await soundRef.current.playAsync();
        setIsPlaying(true);
        console.log('[FULLSCREEN_IMAGE] Audio resumed successfully');
      } catch (error) {
        console.error('[FULLSCREEN_IMAGE] Error resuming audio:', error);
      }
    }
    
    setTimeout(() => {
      setFullscreenImage(null);
    }, 300);
  };

  // Updated renderMessageItem function
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === "me";

    if (item.type === "video") {
      const isProcessing = item.uploadStatus === 'processing';
      const isCompletedAnimating = item.uploadStatus === 'completed_animating';
      const hasFailed = item.uploadStatus === 'failed';
      const isInterrupted = item.uploadStatus === 'interrupted';
      const isCompleted = item.uploadStatus === 'completed';

      return (
        <View
          style={[
            ConfidantChatPageStyles.messageContainer,
            isUserMessage
              ? ConfidantChatPageStyles.userMessageContainer
              : ConfidantChatPageStyles.otherMessageContainer,
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/video_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}
  
          <View style={ConfidantChatPageStyles.videoMessageWrapper}>
            <TouchableOpacity
              onPress={() => {
                if (hasFailed || isInterrupted) {
                  const errorMsg = item.errorMessage || 
                    (isInterrupted 
                      ? "Upload failed because the app was closed. Would you like to try again?"
                      : "This video failed to process. Would you like to try again?");
                
                  Alert.alert(
                    isInterrupted ? "Upload Interrupted" : "Upload Failed",
                    errorMsg,
                    [
                      { text: "Cancel", style: "cancel" },
                      { 
                        text: "Retry Upload", 
                        onPress: () => {
                          if (item.localVideoUri) {
                            retryVideoUpload(item.id, item.localVideoUri);
                          } else {
                            Alert.alert(
                              "Cannot Retry",
                              "Please record the video again.",
                              [{ text: "OK" }]
                            );
                          }
                        }
                      }
                    ]
                  );
                  return;
                }
          
                if (isCompleted) {
                  openFullscreenVideo(item);
                }
              }}
              activeOpacity={isProcessing || isCompletedAnimating ? 1 : 0.9}
              style={ConfidantChatPageStyles.videoContainer}
              disabled={isProcessing || isCompletedAnimating}
            >
              <Image
                source={require("./assets/chat_icon.png")}
                style={ConfidantChatPageStyles.videoThumbnail}
                resizeMode="cover"
              />

              {isProcessing && <ProcessingMaskOverlay isProcessing={true} />}

              {isCompletedAnimating && (
                <CompletionMaskOverlay 
                  onComplete={() => {
                    console.log('✅ Completion animation finished');
                  }}
                />
              )}

              {isCompleted && (
                <View style={ConfidantChatPageStyles.videoOverlay}>
                  <TouchableOpacity
                    style={ConfidantChatPageStyles.playButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      openFullscreenVideo(item);
                    }}
                  >
                    <Ionicons name="play" size={30} color="white" />
                  </TouchableOpacity>
                </View>
              )}

              {/* ⭐ Centered black card with specific error messages */}
              {(hasFailed || isInterrupted) && (
                <View style={ConfidantChatPageStyles.retryOverlay}>
                  <View style={ConfidantChatPageStyles.retryCenteredCard}>
                    {/* Dynamic Title */}
                    <Text style={ConfidantChatPageStyles.retryCardTitle}>
                      {item.errorTitle || (isInterrupted ? 'Upload Interrupted' : 'Upload Failed')}
                    </Text>
      
                    {/* Dynamic Message */}
                    <Text style={ConfidantChatPageStyles.retryCardMessage}>
                      {item.errorMessage || 'Something went wrong. Tap to retry.'}
                    </Text>
      
                    {/* Retry Button */}
                    <TouchableOpacity
                      style={ConfidantChatPageStyles.retryButton}
                      onPress={(e) => {
                        e.stopPropagation();
          
                        if (item.localVideoUri) {
                          retryVideoUpload(item.id, item.localVideoUri);
                        } else {
                          Alert.alert(
                            "Cannot Retry",
                            "Local video file not found. Please record again.",
                            [{ text: "OK" }]
                          );
                        }
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="refresh" size={20} color="white" style={{ marginRight: 8 }} />
                      <Text style={ConfidantChatPageStyles.retryButtonText}>
                        Tap to Retry
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            <Text
              style={[
                ConfidantChatPageStyles.videoMessageTime,
                isUserMessage
                  ? ConfidantChatPageStyles.userMessageTime
                  : ConfidantChatPageStyles.otherMessageTime,
              ]}
            >  
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/video_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    } if (item.type === "image") {
      const isUploading = item.uploadStatus === 'uploading';
      const hasFailed = item.uploadStatus === 'failed';

      return (
        <ImageMessageComponent 
          item={item}
          isUserMessage={isUserMessage}
          isUploading={isUploading}
          hasFailed={hasFailed}
          openFullscreenImage={openFullscreenImage}
        />
      );
    }if (item.type === "audio") {
      const currentProgress = audioProgress[item.id] || 0;
      const currentTime = audioCurrentTime[item.id] || "0:00";
      const isThisAudioPlaying = currentlyPlayingId === item.id && isPlaying;

      // Audio message
      return (
        <View
          style={[
            ConfidantChatPageStyles.messageContainer,
            isUserMessage
              ? [ConfidantChatPageStyles.userMessageContainer, { maxWidth: '75%' }]
              : [ConfidantChatPageStyles.otherMessageContainer, { maxWidth: '75%' }],
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}

          <View style={ConfidantChatPageStyles.audioMessageWrapper}>
            <View
              style={[
                ConfidantChatPageStyles.audioMessageBubble,
                isUserMessage
                  ? ConfidantChatPageStyles.userBubble
                  : ConfidantChatPageStyles.otherBubble,
              ]}
            >
    
                <View style={ConfidantChatPageStyles.audioPlayer}>
                  {/* Centered Play/Pause Button */}
                  <TouchableOpacity
                    style={[
                      ConfidantChatPageStyles.audioPlayButton,
                      {
                        backgroundColor: isUserMessage ? '#a6abec75' : '#a6afda9d',
                      }
                    ]}
                    onPress={async () => {
                      console.log("🎵 [AUDIO_PLAY] Audio play button pressed for:", item.id);

                      try {
                        let playbackUri = item.audioUri;
                        if (item.audioUri.includes("s3.ap-south-1.amazonaws.com")) {
                          console.log("🔗 [AUDIO_PLAY] Getting signed URL for S3 audio");
                          playbackUri = await getSignedUrl(item.audioUri);
                          console.log("✅ [AUDIO_PLAY] Got signed URL:", playbackUri);
                        }

                        await playAudio(playbackUri, item.id);
                      } catch (error) {
                        console.error("❌ [AUDIO_PLAY] Error playing audio:", error);
                        Alert.alert("Playback Error", "Could not play this audio file.");
                      }
                    }}
                    disabled={!item.audioUri}
                  >
                    <FontAwesome5
                      name={isThisAudioPlaying ? "pause" : "play"}
                      size={18}
                      style={{
                        marginLeft: isThisAudioPlaying ? 0 : 2,
                      }}
                      color={isUserMessage ? "#4A6CF7" : "#4A6CF7"}
                    />
                  </TouchableOpacity>

                  {/* Fixed Progress bar and time container */}
                  <View style={ConfidantChatPageStyles.progressAndTimeContainer}>
                    {/* Progress bar with proper spacing */}
                    <View style={ConfidantChatPageStyles.audioProgressContainer}>
                      <View style={[
                        ConfidantChatPageStyles.audioProgressBackground,
                        {
                          backgroundColor: isUserMessage 
                            ? 'rgba(54, 50, 50, 0.3)' 
                            : 'rgba(0, 0, 0, 0.2)',
                        }
                      ]}>
                        <View 
                          style={[
                            ConfidantChatPageStyles.audioProgressFill,
                            { 
                              width: `${currentProgress}%`,
                              backgroundColor: isUserMessage ? "#4f5982ff" : "#4A6CF7",
                            }
                          ]} 
                        />
                      </View>
                    </View>

                    {/* Time display container - compact layout */}
                    <View style={ConfidantChatPageStyles.timeDisplayContainer}>
                      {/* Current time - only show when playing */}
                      {(isThisAudioPlaying || (currentlyPlayingId === item.id && currentTime !== "0:00")) && (
                        <Text
                          style={[
                            ConfidantChatPageStyles.audioCurrentTimeDisplay,
                            isUserMessage
                              ? ConfidantChatPageStyles.userText
                              : ConfidantChatPageStyles.otherText,
                          ]}
                        >
                          {currentTime}
                        </Text>
                      )}
      
                      {/* Separator - only show when current time is visible */}
                      {(isThisAudioPlaying || (currentlyPlayingId === item.id && currentTime !== "0:00")) && (
                        <Text
                          style={[
                            ConfidantChatPageStyles.timeSeparator,
                            isUserMessage
                              ? ConfidantChatPageStyles.userText
                              : ConfidantChatPageStyles.otherText,
                          ]}
                        >
                          /
                        </Text>
                      )}

                      {/* Total duration - always visible */}
                      <Text
                        style={[
                          ConfidantChatPageStyles.audioTimeDisplay,
                          isUserMessage
                            ? ConfidantChatPageStyles.userText
                            : ConfidantChatPageStyles.otherText,
                        ]}
                      >
                        {item.audioDuration || "0:00"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            {/* Message timestamp outside the bubble */}
            <Text
              style={[
                ConfidantChatPageStyles.audioMessageTime,
                isUserMessage
                  ? ConfidantChatPageStyles.userMessageTime
                  : ConfidantChatPageStyles.otherMessageTime,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    } else {
      // Text message
      return (
        <View
          style={[
            ConfidantChatPageStyles.messageContainer,
            isUserMessage
              ? ConfidantChatPageStyles.userMessageContainer
              : ConfidantChatPageStyles.otherMessageContainer,
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/video_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}

          <View
            style={[
              ConfidantChatPageStyles.messageBubble,
              isUserMessage
                ? ConfidantChatPageStyles.userBubble
                : ConfidantChatPageStyles.otherBubble,
            ]}
          >
            <Text
              style={[
                ConfidantChatPageStyles.messageText,
                isUserMessage
                  ? ConfidantChatPageStyles.userText
                  : ConfidantChatPageStyles.otherText,
              ]}
            >
              {item.text}
            </Text>
            <Text
              style={[
                ConfidantChatPageStyles.messageTime,
                isUserMessage
                  ? ConfidantChatPageStyles.userText
                  : ConfidantChatPageStyles.otherText,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/video_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    }
  };

  // Complete main component return (replace your existing return statement)
  if (isLoading) {
    return (
      <View style={ConfidantChatPageStyles.loadingContainer}>
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={ConfidantChatPageStyles.loadingText}>Loading chat...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={ConfidantChatPageStyles.container}>
      {/* Chat header */}
      <LinearGradient
        colors={["#ADD8E6", "#E6E6FA"]}
        style={ConfidantChatPageStyles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <TouchableOpacity
          style={ConfidantChatPageStyles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
  
        <Image
          source={require("./assets/chat_icon.png")}
          style={ConfidantChatPageStyles.headerAvatar}
        />
  
        <View style={ConfidantChatPageStyles.headerInfo}>
          <Text style={ConfidantChatPageStyles.headerTitle}>{chatName}</Text>
          <Text style={ConfidantChatPageStyles.headerSubtitle}>
            {isUploadingVideo
              ? "Processing video..."
              : networkError
              ? "Working offline"
              : ""}
          </Text>
        </View>
      </LinearGradient>

      {/* Network error banner */}
      {networkError && (
        <View style={ConfidantChatPageStyles.errorBanner}>
          <Ionicons name="cloud-offline" size={16} color="#fff" />
          <Text style={ConfidantChatPageStyles.errorText}>
            Working offline. Changes will sync when connection is restored.
          </Text>
        </View>
      )}

      {/* Message list with bottom padding for button */}
      <LinearGradient
        colors={["#E6E6FA", "#FFFFF0", "#FFB6C1"]}
        style={ConfidantChatPageStyles.chatContainer}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessageItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            ConfidantChatPageStyles.messageList,
            { paddingBottom: 140,
              flexGrow: 1
             } // Add padding to make space for half the button
          ]}
          style={{ marginBottom: 70 }}
          inverted={false}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={ConfidantChatPageStyles.emptyChatContainer}>
              <Text style={ConfidantChatPageStyles.emptyChatText}>
                Start a conversation by typing or recording a video message
              </Text>
            </View>
          }
          onContentSizeChange={() => {
            if (messages.length > 0 && flatListRef.current) {
              setTimeout(() => {
                flatListRef.current.scrollToEnd({ animated: true });
              }, 150);
            }
          }}
          onLayout={() => {
            // Auto-scroll to bottom when component mounts with proper delay
            if (messages.length > 0 && flatListRef.current) {
              // Use longer delay on initial mount
              setTimeout(() => {
                flatListRef.current.scrollToEnd({ animated: false });
              }, 300);
            }
          }}
        />
      </LinearGradient>
    
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        {/* Image Preview */}
        {selectedImage && (
          <View style={ConfidantChatPageStyles.imagePreviewContainer}>
            <View style={ConfidantChatPageStyles.imagePreviewWrapper}>
              <TouchableOpacity
                onPress={() => openFullscreenImage({ imageUri: selectedImage.uri })}
                activeOpacity={0.9}
              >
                <Image
                  source={{ uri: selectedImage.uri }}
                  style={ConfidantChatPageStyles.imagePreview}
                  resizeMode="cover"
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={ConfidantChatPageStyles.removeImageButton}
                onPress={removeSelectedImage}
              >
                <Ionicons name="close-circle" size={24} color="#FF6B6B" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Input Area */}
        <View style={ConfidantChatPageStyles.inputContainer}>
          {/* Image Picker */}
          <TouchableOpacity
            style={ConfidantChatPageStyles.imagePickerButton}
            onPress={pickImage}
          >
            <Ionicons name="image" size={24} color="#fff" />
          </TouchableOpacity>

          {/* Text Input */}
          <View style={ConfidantChatPageStyles.textInputWrapper}>
            <TextInput
              style={ConfidantChatPageStyles.textInput}
              value={messageText}
              onChangeText={setMessageText}
              placeholder="Type a message..."
              placeholderTextColor="#999"
              multiline
              maxLength={500}
              onFocus={() => setTimeout(() => scrollToBottom(true), 300)}
            />
          </View>

          {/* Video Button */}
          <TouchableOpacity
            style={ConfidantChatPageStyles.videoButton}
            onPress={navigateToVideoRecording}
            disabled={isUploadingVideo}
          >
            <Ionicons name="videocam" size={24} color="#fff" />
          </TouchableOpacity>

          {/* Send Button */}
          {(messageText.trim() || selectedImage) && (
            <TouchableOpacity
              style={ConfidantChatPageStyles.sendButton}
              onPress={sendTextMessage}
              disabled={isSendingMessage}
            >
              {isSendingMessage ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={24} color="#fff" />
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Video processing overlay */}
      {isUploadingVideo && (
        <View style={ConfidantChatPageStyles.processingOverlay}>
          <View style={ConfidantChatPageStyles.processingContainer}>
            <ActivityIndicator size="large" color="#ADD8E6" />
            <Text style={ConfidantChatPageStyles.processingText}>
              Processing video...
            </Text>
          </View>
        </View>
      )}

      {/* Fullscreen Video Modal */}
      <FullscreenVideoModal
        video={fullscreenVideo}
        visible={isFullscreenVisible}
        onClose={closeFullscreenVideo}
        onVideoEnd={handleVideoEnd}
      />

      {/* Fullscreen Image Modal */}
      <Modal
        visible={isFullscreenImageVisible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={closeFullscreenImage}
      >
        <View style={ConfidantChatPageStyles.fullscreenImageContainer}>
          <StatusBar hidden />
    
          {/* Close Button */}
          <TouchableOpacity
            style={ConfidantChatPageStyles.fullscreenImageCloseButton}
            onPress={closeFullscreenImage}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>

          {/* Fullscreen Image */}
          {fullscreenImage && (
            <>
              <Image
                source={{ uri: fullscreenImage.imageUri }}
                style={ConfidantChatPageStyles.fullscreenImage}
                resizeMode="contain"
              />
            
              {/* Caption if exists */}
              {fullscreenImage.text && (
                <View style={ConfidantChatPageStyles.fullscreenImageCaption}>
                  <Text style={ConfidantChatPageStyles.fullscreenImageCaptionText}>
                    {fullscreenImage.text}
                  </Text>
                </View>
              )}
            </>
          )}
        </View>
      </Modal>

    </SafeAreaView>
  );
};

const ConfidantChatPageStyles = StyleSheet.create({
  // Main container styles
  container: {
    flex: 1,
    //backgroundColor: "#fff",
    backgroundColor: "transparent",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#555",
  },

  // Header styles
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#4A6CF7",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    padding: 5,
  },
  headerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 15,
    marginLeft: 5,
  },
  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    paddingTop: 10
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
  },

  // Error banner
  errorBanner: {
    backgroundColor: "#FF6B6B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  errorText: {
    color: "#fff",
    fontSize: 14,
    marginLeft: 5,
  },

  // Chat container
  chatContainer: {
    flex: 1,
  },
  messageList: {
    paddingVertical: 15,
    paddingHorizontal: 10,
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyChatText: {
    color: "#888",
    fontSize: 16,
    textAlign: "center",
    maxWidth: "80%",
  },

  // Message container styles
  messageContainer: {
    flexDirection: "row",        // ✅ Profile pic and image side-by-side
    alignItems: "flex-start",    // ✅ Align to top
    marginVertical: 5,
    maxWidth: "90%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
    marginLeft: 50,
  },
  otherMessageContainer: {
    alignSelf: "flex-start",
    marginRight: 50,
  },
  chatAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginHorizontal: 5,
    marginTop: 5,  // ✅ ADD THIS - Aligns with top of message
  },
  videoIconAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#4D6D9A",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
  },

  // Message bubble styles
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  // userBubble: {
  //   backgroundColor: "#4A6CF7",
  // },
  otherBubble: {
    backgroundColor: "#b9becb45",
    paddingTop: 5,
    paddingBottom: 5
  },
  messageText: {
    fontSize: 16,
    marginBottom: 2,
  },
  userText: {
    color: "#1C1C1C",
    fontWeight: 'bold',
  },
  otherText: {
    color: "#333",
    fontWeight: 'bold',
  },
  messageTime: {
    fontSize: 12,
    color: "#999",
  },
  videoMessageWrapper: {
    flex: 1,
    maxWidth: '100%',
  },
  videoMessageBubble: {
    borderRadius: 20,
    padding: 15,
    marginVertical: 4,
    maxWidth: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
    // Remove backgroundColor to make it transparent
  },
  videoContainer: {
    position: 'relative',
    width: 200,
    height: 280,
    borderRadius: 14,
    marginVertical: 5,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignSelf: 'flex-end', // This will align to the right for user messages
    // Add subtle border to make video area more defined
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  videoMessageTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    alignSelf: 'flex-end', // This will align the time to match the video
  },
  userVideoMessageTime: {
    textAlign: 'right',
    alignSelf: 'flex-end',
    marginRight: 0, // No extra margin since video is already aligned right
  },
  otherVideoMessageTime: {
    textAlign: 'left',
    alignSelf: 'flex-start',
    marginLeft: 0, // No extra margin since video should align left for others
  },
  videoPlayer: {
    width: 200,
    height: 280, // Portrait aspect ratio like Instagram
    backgroundColor: "#000",
    paddingBottom: 10
  },
  playPauseButton: {
    width: 10,
    height: 10,
    borderRadius: 25,
    backgroundColor: "#4A6CF7",
    justifyContent: "center",
    alignItems: "center",
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },
  uploadingText: {
    color: "white",
    fontSize: 11,
    marginTop: 4,
    fontWeight: "500",
    textAlign: 'center',
  },
  // Fullscreen video modal styles
  fullscreenContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  fullscreenCloseButton: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 1000,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  fullscreenVideoPlayer: {
    width: "100%",
    height: "100%",
  },
  fullscreenVideoInfo: {
    position: "absolute",
    bottom: 60,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fullscreenVideoDuration: {
    color: "white",
    fontSize: 14,
    fontWeight: "500",
  },
  fullscreenVideoTime: {
    color: "white",
    fontSize: 14,
  },

  // Audio message styles
  audioMessageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
    maxWidth: '100%',
    marginBottom: 4,
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    minHeight: 60,
  },

  // New larger play button style
  audioPlayButton: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: Platform.OS === 'android' ? 1 : 0,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  // New container for progress bar and time
  progressAndTimeContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 20,
  },

  audioDuration: {
    fontSize: 15,
    marginLeft: 5,
    
  },
  // Processing overlay
  processingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  processingContainer: {
    //backgroundColor: "#fff",
    backgroundColor: "transparent",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  processingText: {
    fontSize: 16,
    marginTop: 10,
    color: "#333",
  },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)", // Light overlay
    borderRadius: 12,
  },
  playButton: {
    backgroundColor: "rgba(74, 108, 247, 0.9)", // Your brand blue with opacity
    borderRadius: 35,
    width: 70,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#4A6CF7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },

  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(130, 116, 116, 0.4)",
  },
  playButton: {
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 35,
    width: 70,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#4A6CF7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  // Remove fullscreenIndicator style completely

  // New fullscreen control styles
  fullscreenControls: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  fullscreenPlayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  progressContainer: {
    flex: 1,
    marginRight: 15,
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#de7f0aff",
    borderRadius: 2,
  },
  timeDisplay: {
    color: "white",
    fontSize: 14,
    fontWeight: "500",
    minWidth: 80,
    textAlign: "right",
  },
  videoThumbnail: {
    width: '100%',
    height: '100%',
    backgroundColor: "#f0f0f0", // Light gray background as fallback
    borderRadius: 12,
    // Ensure image covers the area properly
  },
  centeredVideoButtonContainer: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
    //borderTopColor: "#e0e0e0",
    paddingVertical: 16,
  },
  largeVideoButton: {
    backgroundColor: "#4682B4",
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    top: -25, // Move button up by half its height so half is outside container
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  bottomButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70, // Container height
    backgroundColor: 'rgba(223, 229, 234, 0.95)', // Slightly transparent white
    borderTopWidth: 1,
    borderTopColor: '#1c1a1aff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  disabledButton: {
    opacity: 0.6,
  },
  audioProgressContainer: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 4,
    height: 20,
  },
  audioProgressBackground: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  audioProgressFill: {
    height: '100%',
    borderRadius: 3,
    minWidth: 1,
    // Color will be set dynamically based on message type
  },
// Add these new styles:
  timeDisplayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 40, // Minimum width for time display
  },
  timeSeparator: {
    fontSize: 12,
    fontWeight: '500',
    marginHorizontal: 2, // Small space around separator
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  audioTimeDisplay: {
    fontSize: 14,
    fontWeight: '500',
    textAlignVertical: 'center',
  },  
  audioCurrentTimeDisplay: {
    fontSize: 14,
    fontWeight: '500',
    textAlignVertical: 'center',
  },
  
  audioMessageWrapper: {
    flex: 1,
  },
  audioMessageTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  userMessageTime: {
    textAlign: 'center',
    paddingRight: 20,
    color: '#333',
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 2, // Small right margin for user messages
  },
  otherMessageTime: {
    textAlign: 'right',
    color: '#333',
    fontSize: 12,
    fontWeight: 'bold',
    paddingRight: 10
  },
  uploadingPlayButton: {
    backgroundColor: "rgba(0, 0, 0, 0.8)", // Dark background for loading
    borderRadius: 35,
    width: 70,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  
  // Failed state for play button
  failedPlayButton: {
    backgroundColor: "rgba(255, 107, 107, 0.9)", // Red background for error
    borderRadius: 35,
    width: 70,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FF6B6B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  uploadProgressIndicator: {
    position: 'absolute',
    zIndex: 10,
    // Position will be set dynamically in the component
  },
  uploadIndicatorBackground: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    padding: 4,
    minWidth: 24,
    minHeight: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingMaskOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },
  maskIcon: {
    width: 80,
    height: 80,
    tintColor: 'white',
  },
  processingMaskText: {
    color: 'white',
    fontSize: 14,
    marginTop: 15,
    fontWeight: '500',
  },
  processingMaskOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.90)', // Darker for better contrast
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    padding: 20,
  },
  
  maskIconContainer: {
    marginBottom: 15,
    padding: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 50,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  
  processingSpinner: {
    marginVertical: 15,
  },
  
  processingMaskText: {
    color: 'white',
    fontSize: 16,
    marginTop: 15,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.5,
    minHeight: 25, // Prevent layout shift
  },
  
  progressDots: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 8,
  },
  
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  
  progressDotActive: {
    backgroundColor: '#4A6CF7',
    width: 24, // Elongated active dot
  },
  completionMaskOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.90)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },

  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#4CAF50', // Green success color
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },

  completionText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 25,
    textAlign: 'center',
    letterSpacing: 0.5,
  },  
  retryOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },
  retryCenteredCard: {
    backgroundColor: 'rgba(30, 20, 20, 0.98)',
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 32,
    alignItems: 'center',
    width: '85%',
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 0, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },

  retryCardTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: 0.3,
  },

  retryCardMessage: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9800',
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 24,
    shadowColor: '#FF9800',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
    minWidth: 160,
    justifyContent: 'center',
  },

  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(223, 229, 234, 0.95)',
    borderTopWidth: 1,
    borderTopColor: '#1c1a1aff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
    gap: 8,
  },

  imagePickerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#9C27B0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#9C27B0',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },

  textInputWrapper: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 44,
    maxHeight: 100,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },

  textInput: {
    fontSize: 16,
    color: '#333',
    maxHeight: 80,
  },

  videoButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#4682B4',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4682B4',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },

  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },

  imagePreviewContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(223, 229, 234, 0.95)',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },

  imagePreviewWrapper: {
    position: 'relative',
    alignSelf: 'flex-start',
  },

  imagePreview: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },

  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },

  imageMessageWrapper: {
    flex: 1,
    maxWidth: '100%',
  },

  imageContainer: {
    position: 'relative',
    width: 250,        // Match video width
    height: 250,       // Square for images
    borderRadius: 14,
    marginVertical: 5,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
    alignSelf: 'flex-end', // Align to right for user messages
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  userImageContainer: {
    alignSelf: 'flex-end',
  },
  otherImageContainer: {
    alignSelf: 'flex-start',
  },

  messageImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f0f0f0',
  },

  imageMessageTime: {
    fontSize: 12,
    color: '#161515ff',
    marginTop: 4,
  },
  userImageMessageTime: {
    textAlign: 'right',
    color: '#0c0b0bff',
    fontSize: 12,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  otherImageMessageTime: {
    textAlign: 'right',
    color: '#0b0a0aff',
    fontSize: 12,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  imageCaptionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  imageCaption: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },

  imageUploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  imageFailedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  uploadingImageText: {
    color: 'white',
    fontSize: 14,
    marginTop: 8,
    fontWeight: '500',
  },

  imageLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(245, 245, 245, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Fullscreen Image Viewer
  fullscreenImageContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },

  fullscreenImageCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 1000,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  fullscreenImage: {
    width: '100%',
    height: '100%',
  },

  fullscreenImageCaption: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 15,
    borderRadius: 12,
  },

  fullscreenImageCaptionText: {
    color: 'white',
    fontSize: 16,
    textAlign: 'center',
  },
  imageDeletedOverlay: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.8)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 20,
},
downloadButton: {
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: 'rgba(255, 255, 255, 0.2)',
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: 10,
  borderWidth: 2,
  borderColor: 'white',
},
downloadButtonText: {
  color: 'white',
  fontSize: 14,
  fontWeight: '500',
  textAlign: 'center',
},
downloadingText: {
  color: 'white',
  fontSize: 14,
  fontWeight: '500',
  marginTop: 10,
  textAlign: 'center',
},
retryButton: {
  marginTop: 15,
  paddingHorizontal: 20,
  paddingVertical: 10,
  backgroundColor: 'rgba(255, 255, 255, 0.2)',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: 'white',
},
retryButtonText: {
  color: 'white',
  fontSize: 14,
  fontWeight: 'bold',
},
imageUploadingOverlay: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  justifyContent: 'center',
  alignItems: 'center',
},

});
export default ConfidantChatPage;