import React, { useState, useEffect, useRef } from "react";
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
import { Video } from 'expo-av';
import { Modal, StatusBar } from 'react-native';

// Define your API base URL
const API_BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com//api" // Physical Android device
      : "https://sayit-here.com//api" // Android emulator
    : Constants.isDevice
    ? "http://3.108.227.59:8443//api" // Physical iOS device
    : "http://3.108.227.59:8443//api"; // iOS simulator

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

const ConfidantChatPage = () => {
  const navigation = useNavigation();
  const route = useRoute();

  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const initialVideoUri = route.params?.videoUri;
  const initialVideoDuration = route.params?.videoDuration || "0:00";
  const isNewChat = route.params?.isNewChat || false;
  const isNewVideo = route.params?.isNewVideo || false;
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  const userId = route.params?.userId || "default";

  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [textMessage, setTextMessage] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const [isFullscreenVisible, setIsFullscreenVisible] = useState(false);
  const [videoProgress, setVideoProgress] = useState({});

  // Refs
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);
  const videoRefs = useRef({});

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

  // Handle new video from VideoRecording page
  useEffect(() => {
    if (isNewVideo && initialVideoUri) {
      console.log('[NEW_VIDEO] Processing new video:', {
        uri: initialVideoUri,
        duration: initialVideoDuration,
        messageId: route.params?.videoMessageId
      });
      
      // Add a small delay to ensure component is fully mounted
      const timer = setTimeout(() => {
        addNewVideoMessage();
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [isNewVideo, initialVideoUri, route.params?.videoMessageId]);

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

  // Add new video message to chat
  const addNewVideoMessage = async () => {
    try {
      console.log('[NEW_VIDEO] Starting to add new video message');
      
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
  
      const messageId = route.params?.videoMessageId || `video-msg-${Date.now()}`;
      const newMessage = {
        id: messageId,
        sender: "me",
        type: "video",
        videoUri: initialVideoUri,
        videoDuration: initialVideoDuration,
        timestamp: timestamp,
        userId: userId,
        uploadStatus: 'uploading' // Add upload status
      };

      console.log('[NEW_VIDEO] Created message object:', newMessage);

      // FIX 3A: Add message to UI immediately for better UX
      setMessages((prevMessages) => {
        const updatedMessages = [...prevMessages, newMessage];
        console.log('[NEW_VIDEO] Added message to UI, total messages:', updatedMessages.length);
        return updatedMessages;
      });

      // FIX 3B: Scroll to bottom after a short delay
      setTimeout(() => {
        if (flatListRef.current && isMountedRef.current) {
          flatListRef.current.scrollToEnd({ animated: true });
        }
      }, 200);

      // FIX 3C: Handle S3 upload in background with proper error handling
      if (initialVideoUri.startsWith("file://")) {
        try {
          console.log('[NEW_VIDEO] Starting S3 upload');
          setIsUploadingVideo(true);
          
          const s3Url = await uploadVideoToS3(initialVideoUri);
          console.log('[NEW_VIDEO] S3 upload completed:', s3Url);
      
          // Update the message with S3 URL and upload status
          if (isMountedRef.current) {
            setMessages((prevMessages) => 
              prevMessages.map(msg => 
                msg.id === messageId 
                  ? { ...msg, videoUri: s3Url, uploadStatus: 'completed' }
                  : msg
              )
            );
          }
      
          newMessage.videoUri = s3Url;
          newMessage.uploadStatus = 'completed';
          
        } catch (uploadError) {
          console.error('[NEW_VIDEO] S3 upload failed:', uploadError);
          
          // Update message with error status
          if (isMountedRef.current) {
            setMessages((prevMessages) => 
              prevMessages.map(msg => 
                msg.id === messageId 
                  ? { ...msg, uploadStatus: 'failed' }
                  : msg
              )
            );
          }
          
          // Show user-friendly error
          Alert.alert(
            "Upload Error", 
            "Failed to upload video. It will be retried when connection improves.",
            [{ text: "OK" }]
          );
        } finally {
          if (isMountedRef.current) {
            setIsUploadingVideo(false);
          }
        }
      }

      // FIX 3D: Send to backend with retry mechanism
      try {
        await createMessageInBackend(newMessage);
        console.log('[NEW_VIDEO] Message sent to backend successfully');
      } catch (backendError) {
        console.error('[NEW_VIDEO] Backend save failed:', backendError);
        // Message will be queued for retry automatically
      }
      
    } catch (error) {
      console.error('[NEW_VIDEO] Critical error in addNewVideoMessage:', error);
      
      if (isMountedRef.current) {
        setIsUploadingVideo(false);
        Alert.alert(
          "Video Error", 
          "Failed to process video message. Please try again.",
          [{ text: "OK" }]
        );
      }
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

        // Transform backend messages to match frontend structure
        const transformedMessages = backendMessages.map((msg) => ({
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
          senderName: msg.senderId === userId ? "You" : chatName,
          profilePic: require("./assets/mic_clean.png"),
          userId: userId,
        }));

        if (isMountedRef.current) {
          setMessages(transformedMessages);
          setIsLoading(false);
          setIsOffline(false);
        }

        // Save locally as backup
        await AsyncStorage.setItem(
          `user_${userId}_chat_messages_${chatId}`,
          JSON.stringify(transformedMessages)
        );

        // Mark all messages as read in the backend
        markMessagesAsReadInBackend();
      } else {
        console.log(
          "No messages found or invalid response format from backend"
        );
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
  const createMessageInBackend = async (message) => {
    if (isOffline) {
      console.log(`Offline: Adding message ${message.id} to queue`);
      setMessageQueue((prev) => [...prev, message]);
      return false;
    }

    try {
      // Transform message to backend format
      const messageData = {
        id: message.id,
        chatId: chatId,
        messageId: message.id,
        senderId: message.sender === "me" ? userId : `confidant-auto`,
        messageContent: message.text || "",
        timestamp: new Date().toISOString(),
        readBy: [],
        messageType: message.type || "text",
        mediaUrl: message.videoUri || message.audioUri || null,
        mediaStatus: (message.videoUri || message.audioUri) ? "completed" : null,
        audioDuration: message.videoDuration || message.audioDuration || null,
      };

      // If it's a video message and we need to upload the file
      if (
        message.type === "video" &&
        message.videoUri &&
        message.videoUri.startsWith("file://")
      ) {
        const s3Url = await uploadVideoToS3(message.videoUri);
        messageData.mediaUrl = s3Url;
      }

      // Send request to backend API
      const response = await api.post("/messages", messageData);

      if (response.data && response.data.success) {
        console.log(`Message ${message.id} created successfully in backend`);
        return true;
      } else {
        console.log(`Failed to create message ${message.id} in backend`);
        throw new Error("Backend reported failure");
      }
    } catch (error) {
      console.error(`Error creating message ${message.id} in backend:`, error);
      setIsOffline(true);
      setNetworkError(true);
      startNetworkRetryTimer();

      // Queue the message for retry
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
      // Set a timeout for the upload
      const uploadTimeout = setTimeout(() => {
        reject(new Error('Upload timeout - please check your connection'));
      }, 60000); // 60 second timeout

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
        const fileName = fileUri.split("/").pop() || `video_${Date.now()}.mp4`;

        formData.append("video", {
          uri: fileUri,
          name: fileName,
          type: "video/mp4",
        });

        console.log(`[S3_UPLOAD] Uploading file: ${fileName}`);

        // Upload with timeout and progress tracking
        const response = await fetch(`${API_BASE_URL}/upload-video`, {
          method: "POST",
          body: formData,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });

        clearTimeout(uploadTimeout);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Upload failed: ${response.status} - ${errorText}`);
        }

        const videoUrl = await response.text();
        console.log('[S3_UPLOAD] Upload successful:', videoUrl);
        
        resolve(videoUrl);
        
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

  // Initialize by loading chat messages
  useEffect(() => {
    // Try to load from backend first
    loadChatMessagesFromBackend();
  }, [chatId, initialVideoUri, isNewChat, userId]);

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

  // Send text message
  const sendTextMessage = async () => {
    if (!textMessage.trim()) return;

    try {
      setIsSendingText(true);

      // Create unique identifier for the message
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const newMessageId = `text-msg-${Date.now()}`;
      const newMessage = {
        id: newMessageId,
        sender: "me",
        type: "text",
        text: textMessage.trim(),
        timestamp: timestamp,
        userId: userId,
      };

      // Add message to the list
      setMessages((prevMessages) => [...prevMessages, newMessage]);

      // Clear input
      setTextMessage("");

      // Send to backend
      await createMessageInBackend(newMessage);

      // Scroll to bottom after sending
      if (flatListRef.current) {
        setTimeout(() => {
          flatListRef.current.scrollToEnd({ animated: true });
        }, 100);
      }
    } catch (error) {
      console.error("Error sending text message:", error);
      Alert.alert("Error", "Failed to send message");
    } finally {
      setIsSendingText(false);
    }
  };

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

      // Stop current audio if playing
      if (soundRef.current) {
        console.log("[AUDIO] Stopping current audio before playing new one");
        await stopAudio();
      }

      // Set audio mode for playback
      console.log("[AUDIO] Setting audio mode...");
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: 1,
        interruptionModeAndroid: 1,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      // Determine final playback URI
      let playbackUri = audioUri;

      // If S3 URL, use directly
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
          if (status.didJustFinish) {
            console.log("[AUDIO] Playback finished normally");
            cleanupSound(soundObject);
          } else if (status.isPlaying) {
            // Optional: Track playback progress
            if (status.positionMillis % 5000 < 1000) {
              console.log(
                `[AUDIO] Playing: ${Math.round(
                  status.positionMillis / 1000
                )}s / ${Math.round(status.durationMillis / 1000)}s`
              );
            }
          }
        } else if (status.error) {
          console.error(
            "[AUDIO] Playback error in status update:",
            status.error
          );
          cleanupSound(soundObject);
        }
      });

      // Store reference immediately to prevent race conditions
      soundRef.current = soundObject;

      // Update UI state immediately for better feedback
      setIsPlaying(true);
      setCurrentlyPlayingId(messageId);

      try {
        // Load with optimized options
        const loadOptions = {
          progressUpdateIntervalMillis: 1000,
          shouldPlay: true,
        };

        // Load and play in one operation for faster response
        await soundObject.loadAsync({ uri: playbackUri }, loadOptions);

        console.log("[AUDIO] Audio loaded and playing");
      } catch (playError) {
        console.error(
          "[AUDIO] Error during audio loading or playback:",
          playError
        );

        // Clean up on error
        cleanupSound(soundObject);
        throw playError;
      }
    } catch (error) {
      console.error(
        `[AUDIO] Critical error playing audio (${audioUri}):`,
        error
      );

      // Show user-friendly error messages
      if (
        error.message.includes("403") ||
        error.message.includes("Forbidden")
      ) {
        Alert.alert(
          "Access Denied",
          "You don't have permission to access this audio file."
        );
      } else if (
        error.message.includes("network") ||
        error.message.includes("timeout") ||
        error.message.includes("ENOTFOUND")
      ) {
        Alert.alert(
          "Network Error",
          "Please check your internet connection and try again."
        );
      } else if (error.message.includes("file does not exist")) {
        Alert.alert(
          "File Not Found",
          "The audio file could not be found on your device."
        );
      } else if (error.message.includes("Unable to resolve host")) {
        Alert.alert(
          "Connection Error",
          "Could not connect to audio server. Please check your internet connection."
        );
      } else {
        Alert.alert(
          "Playback Error",
          `Could not play this audio: ${error.message}`
        );
      }

      // Ensure cleanup
      if (soundRef.current) {
        cleanupSound(soundRef.current);
      } else {
        // Reset state if no sound reference exists
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }
    }
  };

  // Define the cleanupSound function
  const cleanupSound = async (sound) => {
    try {
      if (sound) {
        // Stop and unload the sound
        await sound.stopAsync();
        await sound.unloadAsync();
        console.log("[AUDIO] Sound cleaned up successfully");
      }
      // Reset state
      soundRef.current = null;
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    } catch (error) {
      console.error("[AUDIO] Error during sound cleanup:", error);
      // Force reset state even on error
      soundRef.current = null;
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };

  // Stop audio function with improved error handling
  const stopAudio = async () => {
    if (!soundRef.current) return;

    try {
      console.log("[AUDIO] Stopping audio playback");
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
        const bucketName = "sayithereuploadvideos";
        
        // More robust key extraction
        let s3Key;
        const bucketUrl = `${bucketName}.s3.ap-south-1.amazonaws.com/`;
        const keyStartIndex = videoUri.indexOf(bucketUrl);
        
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
  
  // Enhanced video playback functions with debugging
  const playVideo = async (videoUri, messageId) => {
    try {
      // Clean the URI
      videoUri = String(videoUri).trim().replace(/['"{}]/g, '');
      console.log(`[VIDEO_PLAY] Starting playback: ${videoUri}`);

      if (!videoUri) {
        throw new Error('No video URI provided');
      }

      // Get signed URL for S3 videos
      let playbackUri = videoUri;
      if (videoUri.includes("s3.ap-south-1.amazonaws.com")) {
        try {
          playbackUri = await getVideoSignedUrl(videoUri);
          console.log('[VIDEO_PLAY] Got signed URL');
        } catch (signedUrlError) {
          console.error('[VIDEO_PLAY] Signed URL error:', signedUrlError);
          throw new Error('Could not access video file');
        }
      }

      // Verify local files exist
      if (playbackUri.startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(playbackUri);
        if (!fileInfo.exists) {
          throw new Error('Video file not found');
        }
      }

      // Stop other videos
      Object.keys(videoRefs.current).forEach(id => {
        if (id !== messageId && videoRefs.current[id]) {
          videoRefs.current[id].pauseAsync().catch(console.error);
        }
      });

      // Stop audio
      if (soundRef.current) {
        await stopAudio();
      }

      // Check video ref exists
      if (!videoRefs.current[messageId]) {
        throw new Error('Video player not ready');
      }

      // Play video
      if (videoUri.includes("s3.ap-south-1.amazonaws.com")) {
        // Reload with signed URL for S3 videos
        await videoRefs.current[messageId].unloadAsync();
        await videoRefs.current[messageId].loadAsync(
          { uri: playbackUri },
          { shouldPlay: true }
        );
      } else {
        await videoRefs.current[messageId].playAsync();
      }

      setIsPlaying(true);
      setCurrentlyPlayingId(messageId);
      console.log('[VIDEO_PLAY] Playback started successfully');

    } catch (error) {
      console.error('[VIDEO_PLAY] Playback error:', error);
      
      // Show appropriate error message
      if (error.message.includes('403') || error.message.includes('Forbidden')) {
        Alert.alert("Access Denied", "You don't have permission to access this video.");
      } else if (error.message.includes('network') || error.message.includes('timeout')) {
        Alert.alert("Network Error", "Please check your internet connection.");
      } else if (error.message.includes('not found')) {
        Alert.alert("Video Not Found", "The video file could not be found.");
      } else {
        Alert.alert("Video Error", `Could not play video: ${error.message}`);
      }
      
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };


  const pauseVideo = async (messageId) => {
    try {
      if (videoRefs.current[messageId]) {
        await videoRefs.current[messageId].pauseAsync();
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }
    } catch (error) {
      console.error(`[VIDEO] Error pausing video:`, error);
    }
  };

  // Enhanced video status update with debugging
  const onVideoPlaybackStatusUpdate = (status, messageId) => {
    // Only log important status changes to reduce noise
    if (status.error || status.didJustFinish || (status.isLoaded && !status.hasStatusBeenLogged)) {
      console.log(`[VIDEO_STATUS] ${messageId}:`, {
        isLoaded: status.isLoaded,
        isPlaying: status.isPlaying,
        didJustFinish: status.didJustFinish,
        error: status.error
      });
      status.hasStatusBeenLogged = true;
    }

    if (status.error) {
      console.error(`[VIDEO_STATUS] Error for ${messageId}:`, status.error);
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }

    // Update progress
    if (status.isLoaded && status.durationMillis) {
      const progress = {
        position: Math.floor((status.positionMillis || 0) / 1000),
        duration: Math.floor(status.durationMillis / 1000),
        isPlaying: status.isPlaying
      };
    
      setVideoProgress(prev => ({
        ...prev,
        [messageId]: progress
      }));
    }

    if (status.didJustFinish) {
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
      setVideoProgress(prev => ({
        ...prev,
        [messageId]: { 
          position: 0, 
          duration: prev[messageId]?.duration || 0, 
          isPlaying: false 
        }
      }));
    }
  };

  // Helper function to format time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };


  const openFullscreenVideo = (videoItem) => {
    setFullscreenVideo(videoItem);
    setIsFullscreenVisible(true);
    // Pause any currently playing video in chat
    if (currentlyPlayingId) {
      pauseVideo(currentlyPlayingId);
    }
  };

  const closeFullscreenVideo = () => {
    setIsFullscreenVisible(false);
    setFullscreenVideo(null);
  };

  const handleVideoEnd = () => {
    // Auto close when video ends
    closeFullscreenVideo();
  };

  // Fullscreen Video Modal Component
  const FullscreenVideoModal = ({ video, visible, onClose, onVideoEnd }) => {
    const [fullscreenVideoRef, setFullscreenVideoRef] = useState(null);
  
    // Auto-play when modal opens
    useEffect(() => {
      if (visible && fullscreenVideoRef && video) {
        setTimeout(() => {
          fullscreenVideoRef.playAsync();
        }, 500);
      }
    }, [visible, fullscreenVideoRef, video]);

    if (!visible || !video) return null;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <View style={ConfidantChatPageStyles.fullscreenContainer}>
          <StatusBar hidden />
      
          {/* Close button */}
          <TouchableOpacity
            style={ConfidantChatPageStyles.fullscreenCloseButton}
            onPress={onClose}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>

          {/* Fullscreen video */}
          <Video
            ref={setFullscreenVideoRef}
            source={{ 
              uri: video.videoUri,
              headers: video.videoUri.includes('amazonaws.com') ? {
                 'Cache-Control': 'no-cache'
              } :   undefined
            }}
            style={ConfidantChatPageStyles.fullscreenVideoPlayer}
            resizeMode="contain"
            shouldPlay={true}
            isLooping={false}
            useNativeControls={true}
            onPlaybackStatusUpdate={(status) => {
              if (status.didJustFinish) {
                onVideoEnd();
              }
            }}
            onLoad={(status) => {
              console.log('Fullscreen video loaded:', status);
              // Auto-play after load
              if (fullscreenVideoRef) {
                fullscreenVideoRef.playAsync();
              }
            }}
            onError={(error) => {
              console.error('Fullscreen video error:', error);
              Alert.alert("Video Error", "Could not load video in fullscreen mode");
            }}
          />

          {/* Video info at bottom */}
          <View style={ConfidantChatPageStyles.fullscreenVideoInfo}>
            <Text style={ConfidantChatPageStyles.fullscreenVideoDuration}>
              {video.videoDuration}
            </Text>
            <Text style={ConfidantChatPageStyles.fullscreenVideoTime}>
              {video.timestamp}
            </Text>
          </View>
        </View>
      </Modal>
    );
  };

  // Updated renderMessageItem function
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === "me";

    if (item.type === "video") {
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
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}

          <View
            style={[
              ConfidantChatPageStyles.videoMessageBubble,
              isUserMessage
                ? ConfidantChatPageStyles.userBubble
                : ConfidantChatPageStyles.otherBubble,
            ]}
          > 
            <TouchableOpacity
              style={ConfidantChatPageStyles.videoContainer}
              onPress={() => {
                if (item.uploadStatus === 'uploading') {
                  Alert.alert("Processing", "Video is still being processed. Please wait.");
                  return;
                }
                
                if (currentlyPlayingId === item.id && isPlaying) {
                  pauseVideo(item.id);
                }
                openFullscreenVideo(item);
              }}
              activeOpacity={0.9}
            >
              <Video
                ref={(ref) => {
                  if (ref) {
                    videoRefs.current[item.id] = ref;
                    console.log(`[VIDEO_REF] Set for message: ${item.id}`);
                  }
                }}
                source={{ 
                  uri: item.videoUri,
                  headers: item.videoUri.includes('amazonaws.com') ? {
                      'Cache-Control': 'no-cache'
                  } : undefined
                }}
                style={[
                  ConfidantChatPageStyles.videoPlayer,
                  item.uploadStatus === 'uploading' && { opacity: 0.7 }
                ]}
                resizeMode="cover"
                shouldPlay={currentlyPlayingId === item.id && isPlaying}
                isLooping={false}
                useNativeControls={false}
                progressUpdateIntervalMillis={1000}
                onPlaybackStatusUpdate={(status) => {
                  onVideoPlaybackStatusUpdate(status, item.id);
                }}
                onError={(error) => {
                  console.error(`[VIDEO_ERROR] ${item.id}:`, error);
                }}
                onLoad={(status) => {
                  console.log(`[VIDEO_LOAD] ${item.id} loaded successfully`);
                  if (status.durationMillis) {
                    setVideoProgress(prev => ({
                      ...prev,
                      [item.id]: {
                        position: 0,
                        duration: Math.floor(status.durationMillis / 1000),
                        isPlaying: false
                      }
                    }));
                  }
                }}
                onLoadStart={() => {
                  console.log(`[VIDEO_LOAD] Started loading: ${item.id}`);
                }}
              />
            
              {/* Upload status overlay */}
              {item.uploadStatus === 'uploading' && (
                <View style={ConfidantChatPageStyles.uploadingOverlay}>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={ConfidantChatPageStyles.uploadingText}>Processing...</Text>
                </View>
              )}
              
              {/* Play/Pause overlay */}
              {item.uploadStatus !== 'uploading' && (
                <View style={ConfidantChatPageStyles.videoOverlay}>
                  <TouchableOpacity
                    style={ConfidantChatPageStyles.playPauseButton}
                    onPress={async (e) => {
                      e.stopPropagation();
                      if (currentlyPlayingId === item.id && isPlaying) {
                        await pauseVideo(item.id);
                      } else {
                        await playVideo(item.videoUri, item.id);
                      }
                    }}
                  >
                    <Ionicons
                      name={
                        currentlyPlayingId === item.id && isPlaying
                          ? "pause"
                          : "play"
                      }
                      size={24}
                      color="white"
                    />
                  </TouchableOpacity>
              
                  <View style={ConfidantChatPageStyles.fullscreenIndicator}>
                    <Ionicons name="expand" size={16} color="white" />
                  </View>
                </View>
              )}
            </TouchableOpacity>
        
            <View style={ConfidantChatPageStyles.videoInfo}>
              <Text style={ConfidantChatPageStyles.videoDuration}>
                {item.uploadStatus === 'uploading' ? 'Processing...' :
                 item.uploadStatus === 'failed' ? 'Upload failed' :
                 videoProgress[item.id] 
                  ? `${formatTime(videoProgress[item.id].position)}/${formatTime(videoProgress[item.id].duration)}`
                  : item.videoDuration
                }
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
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}
         </View>
     );
    } else if (item.type === "audio") {
      // Audio message
      return (
        <View
          style={[
            ConfidantChatPageStyles.messageContainer,
            ConfidantChatPageStyles.otherMessageContainer,
          ]}
        >
          <Image
            source={item.profilePic || require("./assets/mic_clean.png")}
            style={ConfidantChatPageStyles.chatAvatar}
          />

          <View
            style={[
              ConfidantChatPageStyles.audioMessageBubble,
              ConfidantChatPageStyles.otherBubble,
            ]}
          >
            <TouchableOpacity
              style={ConfidantChatPageStyles.audioPlayer}
              onPress={async () => {
                if (currentlyPlayingId === item.id) {
                  await stopAudio();
                } else {
                  const signedUrl = await getSignedUrl(item.audioUri);
                  playAudio(signedUrl, item.id);
                }
              }}
            >
              <FontAwesome5
                name={currentlyPlayingId === item.id ? "pause" : "play"}
                size={18}
                color="#333"
              />
              <View style={ConfidantChatPageStyles.audioWaveform}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      ConfidantChatPageStyles.waveformBar,
                      {
                        height: 5 + Math.random() * 15,
                        backgroundColor: "#333",
                      },
                    ]}
                  />
                ))}
              </View>
              <Text
                style={[
                  ConfidantChatPageStyles.audioDuration,
                  ConfidantChatPageStyles.otherText,
                ]}
              >
                {item.audioDuration}
              </Text>
            </TouchableOpacity>
            <Text
              style={[
                ConfidantChatPageStyles.messageTime,
                ConfidantChatPageStyles.otherText,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>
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
              source={item.profilePic || require("./assets/mic_clean.png")}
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
              source={item.profilePic || require("./assets/mic_clean.png")}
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
          source={require("./assets/mic_clean.png")}
          style={ConfidantChatPageStyles.headerAvatar}
        />

        <View style={ConfidantChatPageStyles.headerInfo}>
          <Text style={ConfidantChatPageStyles.headerTitle}>{chatName}</Text>
          <Text style={ConfidantChatPageStyles.headerSubtitle}>
            {isUploadingVideo
              ? "Processing video..."
              : networkError
              ? "Working offline"
              : "Online"}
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

      {/* Message list */}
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
          contentContainerStyle={ConfidantChatPageStyles.messageList}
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
              flatListRef.current.scrollToEnd({ animated: true });
            }
          }}
        />
      </LinearGradient>

      {/* Message input container */}
      <View style={ConfidantChatPageStyles.inputContainer}>
        <TextInput
          style={ConfidantChatPageStyles.textInput}
          placeholder="Type a message..."
          value={textMessage}
          onChangeText={setTextMessage}
          multiline={true}
          maxLength={500}
          onSubmitEditing={Keyboard.dismiss}
          returnKeyType="done"
          blurOnSubmit={true}
          editable={!isSendingText}
        />

        {textMessage.trim() ? (
          <TouchableOpacity
            style={[
              ConfidantChatPageStyles.sendButton,
              isSendingText && ConfidantChatPageStyles.disabledButton,
            ]}
            onPress={sendTextMessage}
            disabled={isSendingText || !textMessage.trim()}
          >
            {isSendingText ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="send" size={24} color="#fff" />
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              ConfidantChatPageStyles.videoButtonSmall,
              isUploadingVideo && ConfidantChatPageStyles.disabledButton,
            ]}
            onPress={navigateToVideoRecording}
            disabled={isUploadingVideo}
          >
            <Ionicons name="videocam" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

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
    </SafeAreaView>
  );
};

const ConfidantChatPageStyles = StyleSheet.create({
  // Main container styles
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#555',
  },

  // Header styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    padding: 5,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 5,
  },
  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },

  // Error banner
  errorBanner: {
    backgroundColor: '#FF6B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  errorText: {
    color: '#fff',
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyChatText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
    maxWidth: '80%',
  },

  // Message container styles
  messageContainer: {
    flexDirection: 'row',
    marginVertical: 5,
    maxWidth: '90%',
  },
  userMessageContainer: {
    alignSelf: 'flex-end',
    marginLeft: 50,
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
    marginRight: 50,
  },
  chatAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginHorizontal: 5,
  },

  // Message bubble styles
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  userBubble: {
    backgroundColor: '#0084FF',
  },
  otherBubble: {
    backgroundColor: '#E4E6EB',
  },
  messageText: {
    fontSize: 16,
    marginBottom: 2,
  },
  userText: {
    color: '#fff',
  },
  otherText: {
    color: '#333',
  },
  messageTime: {
    fontSize: 12,
    color: '#999',
  },

  // Video message styles - Instagram-like
  videoMessageBubble: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 8,
    marginVertical: 4,
    maxWidth: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  videoContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  videoPlayer: {
    width: 200,
    height: 280, // Portrait aspect ratio like Instagram
    backgroundColor: '#000',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenIndicator: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  videoDuration: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  uploadingText: {
    color: 'white',
    fontSize: 12,
    marginTop: 5,
    fontWeight: '500',
  },

  // Fullscreen video modal styles
  fullscreenContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenCloseButton: {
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
  fullscreenVideoPlayer: {
    width: '100%',
    height: '100%',
  },
  fullscreenVideoInfo: {
    position: 'absolute',
    bottom: 60,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fullscreenVideoDuration: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  fullscreenVideoTime: {
    color: 'white',
    fontSize: 14,
  },

  // Audio message styles
  audioMessageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  audioPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  audioWaveform: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    height: 20,
  },
  waveformBar: {
    width: 3,
    marginHorizontal: 2,
    borderRadius: 3,
  },
  audioDuration: {
    fontSize: 14,
    marginLeft: 5,
  },

  // Input container styles
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 16,
    backgroundColor: '#f8f8f8',
  },
  sendButton: {
    backgroundColor: '#0084FF',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  videoButtonSmall: {
    backgroundColor: '#4682B4',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },

  // Processing overlay
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  processingContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  processingText: {
    fontSize: 16,
    marginTop: 10,
    color: '#333',
  },
});

export default ConfidantChatPage;