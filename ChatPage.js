import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  SafeAreaView,
  Alert,
  StyleSheet,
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
// import { theme, globalStyles, ChatPageStyles } from "./GlobalStyles";
import NetInfo from "@react-native-community/netinfo";
import * as FileSystem from "expo-file-system";
import { Modal, StatusBar } from 'react-native';

import { Video } from "expo-av";
// import { Audio } from 'expo-av';  // If using Expo
// import { Audio } from 'react-native-sound';  // If using react-native-sound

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

const ChatPage = () => {
  const navigation = useNavigation();
  const route = useRoute();

  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const initialAudioUri = route.params?.audioUri;
  const initialAudioDuration = route.params?.audioDuration || "0:00";
  const isNewChat = route.params?.isNewChat || false;
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  const userId = route.params?.userId || "default";

  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingInstance, setRecordingInstance] = useState(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [textMessage, setTextMessage] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);
  const [currentlyPlayingVideoId, setCurrentlyPlayingVideoId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const [isFullscreenVisible, setIsFullscreenVisible] = useState(false);
  const [videoProgress, setVideoProgress] = useState({});
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  

  // Refs
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      stopRecording();
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (networkRetryTimerRef.current) {
        clearInterval(networkRetryTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      console.log('[CLEANUP] Unmounting video functionality');
      isMountedRef.current = false;
    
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

  useEffect(() => {
    // Log the Expo Audio library version
    console.log("Expo Audio version:", Audio.VERSION);

    // Check if the device can play audio
    Audio.getPermissionsAsync().then(({ status }) => {
      console.log("Audio permissions status:", status);
    });
  }, []);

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
          audioUri: msg.mediaUrl || null,
          audioDuration: msg.audioDuration || "0:00",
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
      } else if (isNewChat && initialAudioUri) {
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
          conversationType: "audio",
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

    // Add initial audio message if provided
    if (initialAudioUri) {
      // If it's a local URI, upload to S3 first
      let finalAudioUri = initialAudioUri;
      if (initialAudioUri.startsWith("file://")) {
        try {
          finalAudioUri = await uploadAudioToS3(initialAudioUri);
        } catch (error) {
          console.error("Error uploading initial audio to S3:", error);
          // Continue with local URI as fallback
        }
      }

      initialMessages.push({
        id: `msg-initial-audio-${Date.now() + 2}`,
        sender: "me",
        type: "audio",
        audioUri: finalAudioUri,
        audioDuration: initialAudioDuration,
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
        id: message.id, // Added id field for DynamoDB primary key
        chatId: chatId,
        messageId: message.id,
        senderId: message.sender === "me" ? userId : `confidant-auto`,
        messageContent: message.text || "",
        timestamp: new Date().toISOString(),
        readBy: [],
        messageType: message.type || "text",
        mediaUrl: message.audioUri || null,
        mediaStatus: message.audioUri ? "completed" : null,
        audioDuration: message.audioDuration || null,
      };

      // If it's an audio message and we need to upload the file
      if (
        message.type === "audio" &&
        message.audioUri &&
        message.audioUri.startsWith("file://")
      ) {
        const s3Url = await uploadAudioToS3(message.audioUri);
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
  const getSignedUrl = async (audioUri) => {
    // Check if this is an S3 URL
    console.log("started pre signedurl");

    audioUri = String(audioUri);

    if (audioUri.includes("s3.ap-south-1.amazonaws.com")) {
      try {
        console.log("Getting presigned URL for S3 audio:", audioUri);

        // Extract the key from the S3 URL - everything after the bucket name
        const bucketName = "sayithereuploadaudio";
        const s3Key = audioUri.split(
          bucketName + ".s3.ap-south-1.amazonaws.com/"
        )[1];
        console.log(s3Key);
        if (!s3Key) {
          console.error("Could not extract S3 key from URI:", audioUri);
          return audioUri; // Return original URI if we can't parse it
        }

        // Call your backend API to get a signed URL
        console.log();
        const response = await axios.get(
          "https://sayit-here.com//api/audio/signed-url",
          {
            params: { key: s3Key },
          }
        );
        console.log("response.data:", JSON.stringify(response.data, null, 2));

        if (response.data && response.data.signedUrl) {
          console.log("Got presigned URL:", response.data.signedUrl);
          return response.data.signedUrl;
        } else {
          console.error("Failed to get presigned URL:", response.data);
          return audioUri; // Return original URI as fallback
        }
      } catch (error) {
        console.error("Error getting signed URL:", error);
        return audioUri; // Return original URI as fallback
      }
    }
    console.log("ended");

    // Return original URI if it's not an S3 URL
    return audioUri;
  };
  // Function to get a signed URL for videos (similar to your audio function)
  const getSignedVideoUrl = async (videoUri) => {
    // Check if this is an S3 URL
    videoUri = String(videoUri);

    if (videoUri.includes("s3.ap-south-1.amazonaws.com")) {
      try {
        console.log("Getting presigned URL for S3 video:", videoUri);

        // Extract the key from the S3 URL - everything after the bucket name
        const bucketName = "sayithereuploadaudio"; // Update with your bucket name if different for videos
        const s3Key = videoUri.split(
          bucketName + ".s3.ap-south-1.amazonaws.com/"
        )[1];

        if (!s3Key) {
          console.error("Could not extract S3 key from URI:", videoUri);
          return videoUri; // Return original URI if we can't parse it
        }

        // Call your backend API to get a signed URL
        const response = await axios.get(`${API_BASE_URL}/video/signed-url`, {
          params: { key: s3Key },
        });

        if (response.data && response.data.signedUrl) {
          console.log("Got presigned URL for video:", response.data.signedUrl);
          return response.data.signedUrl;
        } else {
          console.error(
            "Failed to get presigned URL for video:",
            response.data
          );
          return videoUri; // Return original URI as fallback
        }
      } catch (error) {
        console.error("Error getting signed URL for video:", error);
        return videoUri; // Return original URI as fallback
      }
    }

    // Return original URI if it's not an S3 URL
    return videoUri;
  };

  // Upload audio to S3 via backend API
  const uploadAudioToS3 = async (fileUri) => {
    try {
      console.log(`Uploading audio file to S3: ${fileUri}`);
      setIsUploadingAudio(true);

      // Create form data for the file upload
      const formData = new FormData();

      // Get file name from URI
      const fileName = fileUri.split("/").pop();

      // Append the file to the form data
      formData.append("file", {
        uri: fileUri,
        name: fileName || `audio_${Date.now()}.m4a`,
        type: "audio/m4a",
      });

      // Send the file to the audio controller endpoint
      const response = await fetch(`${API_BASE_URL}/audio/upload`, {
        method: "POST",
        body: formData,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (!response.ok) {
        throw new Error(`Upload failed with status: ${response.status}`);
      }

      // Get the S3 URL from the response
      const audioUrl = await response.text();
      console.log("Audio uploaded to S3:", audioUrl);

      return audioUrl;
    } catch (error) {
      console.error("Error uploading audio to S3:", error);
      throw error;
    } finally {
      setIsUploadingAudio(false);
    }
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
  }, [chatId, initialAudioUri, isNewChat, userId]);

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

  // Format recording duration as MM:SS
  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
  };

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

  // Request microphone permissions
  const getPermissions = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Microphone access is needed to record audio"
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error("Error requesting permissions:", error);
      return false;
    }
  };

  // Start recording function
  const startRecording = async () => {
    // Don't start new recording if one is already in progress
    if (isRecording || recordingInstance) return;

    const hasPermission = await getPermissions();
    if (!hasPermission) return;

    try {
      // Configure audio mode for recording
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      // Stop any playing audio
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }

      // Clear any existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // Reset recording state
      setRecordingDuration(0);

      // Create recording
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await recording.startAsync();

      // Set recording state and start duration timer
      setRecordingInstance(recording);
      setIsRecording(true);

      // Start timer to track recording duration
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error("Error starting recording:", error);
      Alert.alert("Recording Error", "Failed to start recording");
      // Reset state in case of error
      setIsRecording(false);
      setRecordingDuration(0);
      setRecordingInstance(null);
    }
  };

  // Stop recording function
  const stopRecording = async () => {
    if (!recordingInstance || !isRecording) return; // Prevent multiple calls

    // Immediately set recording state to false to prevent multiple calls
    setIsRecording(false);

    try {
      // Clear duration timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // Capture the duration before stopping
      const finalDuration = recordingDuration;

      // Skip if duration is 0 or very short (< 0.5 second)
      if (finalDuration <= 0.5) {
        console.log("Skipping too short recording");
        setRecordingDuration(0);
        setRecordingInstance(null);
        return;
      }

      // Stop recording
      await recordingInstance.stopAndUnloadAsync();

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });

      // Get recording URI (local)
      const localUri = recordingInstance.getURI();

      // Only proceed if we have a valid URI and duration
      if (localUri && finalDuration > 0) {
        const duration = formatDuration(finalDuration);

        // Show uploading indicator
        setIsUploadingAudio(true);

        // Create temporary message with local URI first
        const timestamp = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        const newMessageId = `audio-msg-${Date.now()}`;
        const tempMessage = {
          id: newMessageId,
          sender: "me",
          type: "audio",
          audioUri: localUri, // Local URI initially
          audioDuration: duration,
          timestamp: timestamp,
          isUploading: true,
          userId: userId,
        };

        // Add temporary message to the list
        setMessages((prevMessages) => [...prevMessages, tempMessage]);

        try {
          // Upload to S3 via our API
          const s3Uri = await uploadAudioToS3(localUri);

          // Update message with S3 URI
          const finalMessage = {
            ...tempMessage,
            audioUri: s3Uri,
            isUploading: false,
          };

          // Update the message in the list
          setMessages((prevMessages) =>
            prevMessages.map((msg) =>
              msg.id === newMessageId ? finalMessage : msg
            )
          );

          // Send message to backend
          await createMessageInBackend(finalMessage);
        } catch (error) {
          console.error("Error processing audio:", error);
          Alert.alert("Upload Error", "Failed to upload audio recording");

          // Keep the local version of the message
          setMessages((prevMessages) =>
            prevMessages.map((msg) =>
              msg.id === newMessageId
                ? { ...tempMessage, isUploading: false }
                : msg
            )
          );
        }

        // Scroll to bottom after recording
        if (flatListRef.current) {
          setTimeout(() => {
            flatListRef.current.scrollToEnd({ animated: true });
          }, 100);
        }
      } else {
        console.log("Invalid recording: ", {
          uri: localUri,
          duration: finalDuration,
        });
      }
    } catch (error) {
      console.error("Error stopping recording:", error);
      Alert.alert("Recording Error", "Failed to save recording");
    } finally {
      // Reset recording state
      setRecordingDuration(0);
      setRecordingInstance(null);
      setIsUploadingAudio(false);
    }
  };

  const playAudio = async (audioUri, messageId) => {
    try {
      console.log(`[AUDIO] Starting playback for: ${audioUri}`);

      // Stop current audio if playing
      if (soundRef.current) {
        console.log("[AUDIO] Stopping current audio before playing new one");
        await stopAudio();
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
          if (status.didJustFinish) {
            console.log("[AUDIO] Playback finished normally");
            cleanupSound(soundObject);
          } else if (status.isPlaying) {
            // Optional: Track playback progress (reduce logging frequency)
            if (status.positionMillis % 5000 < 1000) {
              // Log every ~5 seconds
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
          shouldPlay: true, // Auto-play immediately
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

  // Define the missing cleanupSound function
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

  // Add this to your cleanup useEffect
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      stopRecording();

      // Clean up any playing audio
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (networkRetryTimerRef.current) {
        clearInterval(networkRetryTimerRef.current);
      }
    };
  }, []);

  // Helper function to format time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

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
        <View style={styles.fullscreenContainer}>
          <StatusBar hidden />
    
          {/* Close button */}
          <TouchableOpacity
            style={styles.fullscreenCloseButton}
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
            style={styles.fullscreenVideoPlayer}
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
          <View style={styles.fullscreenVideoInfo}>
            <Text style={styles.fullscreenVideoDuration}>
              {video.videoDuration}
            </Text>
            <Text style={styles.fullscreenVideoTime}>
              {video.timestamp}
            </Text>
          </View>
        </View>
      </Modal>
    );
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
x
  const handleVideoEnd = () => {
    // Auto close when video ends
    closeFullscreenVideo();
  };


  // Render message item
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === "me";
    if (item.type === "video") {
      debugVideoMessage(item);
    }
  
    if (item.type === "video") {
      // Video message
      return (
        <View
          style={[
            ChatPageStyles.messageContainer,
            isUserMessage
              ? ChatPageStyles.userMessageContainer
              : ChatPageStyles.otherMessageContainer,
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}

          <View
            style={[
              ChatPageStyles.videoMessageBubble,
              isUserMessage
                ? ChatPageStyles.userBubble
                : ChatPageStyles.otherBubble,
            ]}
          > 
            <TouchableOpacity
              style={ChatPageStyles.videoContainer}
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
                  ChatPageStyles.videoPlayer,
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
                <View style={ChatPageStyles.uploadingOverlay}>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={ChatPageStyles.uploadingText}>Processing...</Text>
                </View>
              )}
            
              {/* Play/Pause overlay */}
              {item.uploadStatus !== 'uploading' && (
                <View style={ChatPageStyles.videoOverlay}>
                  <TouchableOpacity
                    style={ChatPageStyles.playPauseButton}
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
            
                  <View style={ChatPageStyles.fullscreenIndicator}>
                    <Ionicons name="expand" size={16} color="white" />
                  </View>
                </View>
              )}
            </TouchableOpacity>
      
            <View style={ChatPageStyles.videoInfo}>
              <Text style={ChatPageStyles.videoDuration}>
                {item.uploadStatus === 'uploading' ? 'Processing...' :
                 item.uploadStatus === 'failed' ? 'Upload failed' :
                  videoProgress[item.id] 
                  ? `${formatTime(videoProgress[item.id].position)}/${formatTime(videoProgress[item.id].duration)}`
                  : item.videoDuration
                }
              </Text>
              <Text
                style={[
                  ChatPageStyles.messageTime,
                  isUserMessage
                    ? ChatPageStyles.userText
                    : ChatPageStyles.otherText,
                ]}
              >
                {item.timestamp}
              </Text>
            </View>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}
         </View>
      );
    } else if (item.type === "audio") {
      // Audio message (existing code)
      return (
        <View
          style={[
            ChatPageStyles.messageContainer,
            isUserMessage
              ? ChatPageStyles.userMessageContainer
              : ChatPageStyles.otherMessageContainer,
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}

          <View
            style={[
              ChatPageStyles.audioMessageBubble,
              isUserMessage
                ? ChatPageStyles.userBubble
                : ChatPageStyles.otherBubble,
            ]}
          >
            <TouchableOpacity
              style={ChatPageStyles.audioPlayer}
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
                color={isUserMessage ? "#fff" : "#333"}
              />
              <View style={ChatPageStyles.audioWaveform}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      ChatPageStyles.waveformBar,
                      {
                        height: 5 + Math.random() * 15,
                        backgroundColor: isUserMessage ? "#fff" : "#333",
                      },
                    ]}
                  />
                ))}
              </View>
              <Text
                style={[
                  ChatPageStyles.audioDuration,
                  isUserMessage
                    ? ChatPageStyles.userText
                    : ChatPageStyles.otherText,
                ]}
              >
                {item.audioDuration}
              </Text>
            </TouchableOpacity>
            <Text
              style={[
                ChatPageStyles.messageTime,
                isUserMessage
                  ? ChatPageStyles.userText
                  : ChatPageStyles.otherText,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    } else {
      // Text message (existing code)
      return (
        <View
          style={[
            ChatPageStyles.messageContainer,
            isUserMessage
              ? ChatPageStyles.userMessageContainer
              : ChatPageStyles.otherMessageContainer,
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}

          <View
            style={[
              ChatPageStyles.messageBubble,
              isUserMessage
                ? ChatPageStyles.userBubble
                : ChatPageStyles.otherBubble,
            ]}
          >
            <Text
              style={[
                ChatPageStyles.messageText,
                isUserMessage
                  ? ChatPageStyles.userText
                  : ChatPageStyles.otherText,
              ]}
            >
              {item.text}
            </Text>
            <Text
              style={[
                ChatPageStyles.messageTime,
                isUserMessage
                  ? ChatPageStyles.userText
                  : ChatPageStyles.otherText,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    }
  };
  if (isLoading) {
    return (
      <View style={ChatPageStyles.loadingContainer}>
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={ChatPageStyles.loadingText}>Loading chat...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={ChatPageStyles.container}>
      {/* Chat header */}
      <LinearGradient
        colors={["#ADD8E6", "#E6E6FA"]}
        style={ChatPageStyles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <TouchableOpacity
          style={ChatPageStyles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>

        <Image
          source={require("./assets/mic_clean.png")}
          style={ChatPageStyles.headerAvatar}
        />

        <View style={ChatPageStyles.headerInfo}>
          <Text style={ChatPageStyles.headerTitle}>{chatName}</Text>
          <Text style={ChatPageStyles.headerSubtitle}>
            {isRecording
              ? `Recording... ${formatDuration(recordingDuration)}`
              : isUploadingAudio
              ? "Processing..."
              : networkError
              ? "Working offline"
              : "Online"}
          </Text>
        </View>
      </LinearGradient>

      {/* Network error banner */}
      {networkError && (
        <View style={ChatPageStyles.errorBanner}>
          <Ionicons name="cloud-offline" size={16} color="#fff" />
          <Text style={ChatPageStyles.errorText}>
            Working offline. Changes will sync when connection is restored.
          </Text>
        </View>
      )}

      {/* Message list */}
      <LinearGradient
        colors={["#E6E6FA", "#FFFFF0", "#FFB6C1"]}
        style={ChatPageStyles.chatContainer}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessageItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={ChatPageStyles.messageList}
          inverted={false}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={ChatPageStyles.emptyChatContainer}>
              <Text style={ChatPageStyles.emptyChatText}>
                Start a conversation by typing or recording a message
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
      <View style={ChatPageStyles.inputContainer}>
        <TextInput
          style={ChatPageStyles.textInput}
          placeholder="Type a message..."
          value={textMessage}
          onChangeText={setTextMessage}
          multiline={true}
          maxLength={500}
          onSubmitEditing={Keyboard.dismiss}
          returnKeyType="done"
          blurOnSubmit={true}
          editable={!isRecording && !isSendingText}
        />

        {textMessage.trim() ? (
          <TouchableOpacity
            style={[
              ChatPageStyles.sendButton,
              isSendingText && ChatPageStyles.disabledButton,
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
              ChatPageStyles.micButtonSmall,
              (isRecording || isUploadingAudio) &&
                ChatPageStyles.disabledButton,
            ]}
            onPress={startRecording}
            disabled={isRecording || isUploadingAudio}
          >
            <Ionicons name="mic" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      {/* Fullscreen Video Modal */}
      <FullscreenVideoModal
        video={fullscreenVideo}
        visible={isFullscreenVisible}
        onClose={closeFullscreenVideo}
        onVideoEnd={handleVideoEnd}
      />

      {/* Video processing overlay */}
      {isUploadingVideo && (
        <View style={ChatPageStyles.processingOverlay}>
          <View style={ChatPageStyles.processingContainer}>
            <ActivityIndicator size="large" color="#ADD8E6" />
            <Text style={ChatPageStyles.processingText}>
              Processing video...
            </Text>
          </View>
        </View>
      )}


      {/* Recording overlay */}
      {isRecording && (
        <View style={ChatPageStyles.recordingOverlay}>
          <View style={ChatPageStyles.recordingContainer}>
            <Text style={ChatPageStyles.recordingText}>
              Recording... {formatDuration(recordingDuration)}
            </Text>
            <TouchableOpacity
              style={ChatPageStyles.stopRecordingButton}
              onPress={stopRecording}
            >
              <Ionicons name="stop-circle" size={48} color="#FF0000" />
            </TouchableOpacity>
            <Text style={ChatPageStyles.recordingHint}>
              Tap to stop recording
            </Text>
          </View>
        </View>
      )}

      {/* Audio processing overlay */}
      {isUploadingAudio && (
        <View style={ChatPageStyles.processingOverlay}>
          <View style={ChatPageStyles.processingContainer}>
            <ActivityIndicator size="large" color="#ADD8E6" />
            <Text style={ChatPageStyles.processingText}>
              Processing audio...
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const ChatPageStyles = StyleSheet.create ({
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
    marginRight: 5,
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  audioMessageBubble: {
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
  micButtonSmall: {
    backgroundColor: '#0084FF',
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
  recordingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  recordingContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  recordingText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },
  stopRecordingButton: {
    marginVertical: 10,
  },
  recordingHint: {
    fontSize: 14,
    color: '#666',
    marginTop: 10,
  },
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
  // Missing video message styles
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

  // Missing fullscreen video modal styles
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

  stopRecordingButton: {
    marginVertical: 10,
  },
  
  recordingHint: {
    fontSize: 14,
    color: '#666',
    marginTop: 10,
  },

  // Missing video button style (referenced in first document)
  videoButtonSmall: {
    backgroundColor: '#4682B4',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },

})

export default ChatPage;