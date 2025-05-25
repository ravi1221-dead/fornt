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
import { theme, globalStyles, ConfidantChatPageStyles } from "./GlobalStyles";
import NetInfo from "@react-native-community/netinfo";
import * as FileSystem from "expo-file-system";
import AudioDebugger from "./AudioDebugger";

// Define your API base URL
const API_BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com//api" // Physical Android device
      : "https://sayit-here.com//api" // Android emulator
    : Constants.isDevice
    ? "http://3.108.227.59:8443/api" // Physical iOS device
    : "http://3.108.227.59:8443/api"; // iOS simulator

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
  const initialAudioUri = route.params?.audioUri;
  const initialAudioDuration = route.params?.audioDuration || "0:00";
  const isNewChat = route.params?.isNewChat || false;
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  const userId = route.params?.userId || "default";

  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [textMessage, setTextMessage] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);

  // Refs
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
      if (networkRetryTimerRef.current) {
        clearInterval(networkRetryTimerRef.current);
      }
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
          "http://3.108.227.59:8443/api/audio/signed-url",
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
  // Audio playback status update callback
  const onPlaybackStatusUpdate = (status) => {
    if (status.didJustFinish) {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === "me";

    if (item.type === "audio") {
      // Audio message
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
              ConfidantChatPageStyles.audioMessageBubble,
              isUserMessage
                ? ConfidantChatPageStyles.userBubble
                : ConfidantChatPageStyles.otherBubble,
            ]}
          >
            <TouchableOpacity
              style={ConfidantChatPageStyles.audioPlayer}
              onPress={async () => {
                if (currentlyPlayingId === item.id) {
                  await stopAudio();
                } else {
                  const signedUrl = await getSignedUrl(item.audioUri); // await the Promise
                  playAudio(signedUrl, item.id);
                }
              }}
            >
              <FontAwesome5
                name={currentlyPlayingId === item.id ? "pause" : "play"}
                size={18}
                color={isUserMessage ? "#fff" : "#333"}
              />
              <View style={ConfidantChatPageStyles.audioWaveform}>
                {/* Simplified waveform visualization */}
                {Array.from({ length: 10 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      ConfidantChatPageStyles.waveformBar,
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
                  ConfidantChatPageStyles.audioDuration,
                  isUserMessage
                    ? ConfidantChatPageStyles.userText
                    : ConfidantChatPageStyles.otherText,
                ]}
              >
                {item.audioDuration}
              </Text>
            </TouchableOpacity>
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
        </View>
      );
    }
  };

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
            {isUploadingAudio
              ? "Processing..."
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
              isUploadingAudio && ConfidantChatPageStyles.disabledButton,
            ]}
            onPress={navigateToVideoRecording}
            disabled={isUploadingAudio}
          >
            <Ionicons name="videocam" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      {/* Audio processing overlay */}
      {isUploadingAudio && (
        <View style={ConfidantChatPageStyles.processingOverlay}>
          <View style={ConfidantChatPageStyles.processingContainer}>
            <ActivityIndicator size="large" color="#ADD8E6" />
            <Text style={ConfidantChatPageStyles.processingText}>
              Processing audio...
            </Text>
          </View>
        </View>
      )}

      {/* Debug Panel - only in development mode */}
      {__DEV__ && (
        <AudioDebugger
          audioState={{
            isPlaying,
            currentlyPlayingId,
            isOffline,
            networkError,
            messageQueue: messageQueue.length,
          }}
        />
      )}
    </SafeAreaView>
  );
};

export default ConfidantChatPage;
