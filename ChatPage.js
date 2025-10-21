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
  Dimensions,
  BackHandler,
} from "react-native";
import { useNavigation, useRoute} from "@react-navigation/native";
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
import * as Device from "expo-device";
import { Video } from "expo-av";
import { webSocketManager } from "./WebSocketManager";
import { TokenManager } from "./TokenManager";
import { RFValue } from "react-native-responsive-fontsize";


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
const { width, height } = Dimensions.get("window");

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
  const recipientId =
    route.params?.recipientId || `confidant-${confidantNumber}`;
  const recipientName = route.params?.recipientName || chatName;

  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [textMessage, setTextMessage] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const [isFullscreenVisible, setIsFullscreenVisible] = useState(false);
  const [videoProgress, setVideoProgress] = useState({});
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recording, setRecording] = useState(null);
  const [audioUri, setAudioUri] = useState(null);
  const [recordingStartTime, setRecordingStartTime] = useState(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isPreparingRecording, setIsPreparingRecording] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [currentRecordingTime, setCurrentRecordingTime] = useState("0:00");
  const [audioProgress, setAudioProgress] = useState({});
  const [audioCurrentTime, setAudioCurrentTime] = useState({});
  const [audioPausedPositions, setAudioPausedPositions] = useState({});
  // Audio Preview Modal States (add these to your existing useState declarations)
const [showAudioConfirmationModal, setShowAudioConfirmationModal] = useState(false);
const [recordingResult, setRecordingResult] = useState(null);

// Audio Preview States (add these to your existing useState declarations)
  const [previewSound, setPreviewSound] = useState(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewPlaybackPosition, setPreviewPlaybackPosition] = useState(0);
  const [previewPlaybackDuration, setPreviewPlaybackDuration] = useState(0);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isPreviewDragging, setIsPreviewDragging] = useState(false);
  
  // Navigation Confirmation Modal State
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [pausedRecordingTime, setPausedRecordingTime] = useState(null);
  const [wasRecording, setWasRecording] = useState(false);
  const [pauseTimestamp, setPauseTimestamp] = useState(null);
  const [totalPausedDuration, setTotalPausedDuration] = useState(0);
  const [messageCorrectedDurations, setMessageCorrectedDurations] = useState({});
  // Refs
  const videoRefs = useRef({});
  const timerRef = useRef(null);
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);
  const formatDurationFromMs = (milliseconds) => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

  const sendTextMessage = async () => {
    if (!textMessage.trim()) return;
    
    try {
      setIsSendingText(true);
      
      // Create unique identifier for the message
      const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      const newMessageId = `text-msg-${Date.now()}`;
      const newMessage = {
        id: newMessageId,
        sender: 'me',
        type: 'text',
        text: textMessage.trim(),
        //text: messageToSend, // Use stored value
        timestamp: timestamp,
        userId: userId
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
      console.error('Error sending text message:', error);
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setIsSendingText(false);
    }
  };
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

  //useEffect to handle proper scrolling after messages update
  useEffect(() => {
    // Scroll to bottom when messages change and component is mounted
    if (messages.length > 0 && !isLoading) {
      setTimeout(() => {
        scrollToBottom(true);
      }, 200);
    }
  }, [messages.length]); 

  // Process offline message queue when coming back online
  useEffect(() => {
    if (!isOffline && messageQueue.length > 0) {
      processMessageQueue();
    }
  }, [isOffline, messageQueue]);

  useEffect(() => {
    // Log the Expo Audio library version
    console.log("Expo Audio version:", Audio.VERSION);

    // Check if the device can play audio
    Audio.getPermissionsAsync().then(({ status }) => {
      console.log("Audio permissions status:", status);
    });
  }, []);

  useEffect(() => {
  let interval = null;
  
  if (isListening && recordingStartTime && !showNavigationModal) {
    // Calculate actual elapsed time minus any paused duration
    const calculateActualDuration = () => {
      const elapsed = new Date() - recordingStartTime;
      const actualElapsed = elapsed - totalPausedDuration;
      return actualElapsed;
    };
    
    // Update immediately
    const initialDuration = calculateActualDuration();
    setCurrentRecordingTime(formatDurationFromMs(initialDuration));
    
    // Then update every second
    interval = setInterval(() => {
      const currentDuration = calculateActualDuration();
      setCurrentRecordingTime(formatDurationFromMs(currentDuration));
    }, 1000);
  } else if (pausedRecordingTime && showNavigationModal) {
    // If modal is showing, display the paused time
    setCurrentRecordingTime(pausedRecordingTime);
  } else {
    setCurrentRecordingTime("0:00");
  }
  
  return () => {
    if (interval) {
      clearInterval(interval);
    }
  };
  }, [isListening, recordingStartTime, showNavigationModal, pausedRecordingTime, totalPausedDuration]);


  // Clean up audio preview when modal closes
useEffect(() => {
  if (!showAudioConfirmationModal) {
    cleanupAudioPreview();
  }
}, [showAudioConfirmationModal]);

  // Replace your existing cancelAndStopRecording function with this:
  const showNavigationConfirmation = async () => {
  console.log("🚨 [NAV_GUARD] Navigation confirmation triggered");

  if (isListening && isRecording) {
    // Stop recording timer if active
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    
    // Calculate the ACTUAL elapsed time up to this point (excluding any previous pauses)
    const elapsed = new Date() - recordingStartTime;
    const actualElapsed = elapsed - totalPausedDuration;
    const elapsedTime = formatDurationFromMs(actualElapsed);
    
    console.log(`⏸️ [NAV_GUARD] Pausing at: ${elapsedTime} (excluding ${totalPausedDuration}ms of previous pauses)`);
    
    setPausedRecordingTime(elapsedTime);
    
    // Store the exact pause moment
    const pauseTime = new Date();
    setPauseTimestamp(pauseTime);
    
    setWasRecording(true);
    
    // Set listening to false to hide recording overlay
    setIsListening(false);
    
    // Show confirmation modal
    setShowNavigationModal(true);
    }
  };


  // Handle navigation confirmation - YES (Cancel Recording)
  const handleNavigationConfirmYes = async () => {
  console.log("✅ [NAV_CONFIRM] User chose to cancel recording");
  
  // Stop recording completely
  if (recording && wasRecording) {
    try {
      await recording.stopAndUnloadAsync();
      setRecording(null);
    } catch (error) {
      console.error("Error stopping recording:", error);
    }
  }
  
  // Reset all recording states
  setIsRecording(false);
  setIsListening(false);
  setRecordingStartTime(null);
  setPausedRecordingTime(null);
  setWasRecording(false);
  setPauseTimestamp(null);
  setTotalPausedDuration(0); // Reset total paused duration
  
  // Close modal
  setShowNavigationModal(false);
  
  // Navigate back or to intended route
  if (pendingNavigation === 'back') {
    navigation.goBack();
  } else if (pendingNavigation) {
    navigation.navigate(pendingNavigation);
  } else {
    navigation.goBack();
  }
  
  setPendingNavigation(null);
  };

// Handle navigation confirmation - NO (Continue Recording)
  const handleNavigationConfirmNo = () => {
  console.log("❌ [NAV_CONFIRM] User chose to continue recording");
  
  // Calculate how much time was spent in the modal
  if (pauseTimestamp) {
    const timeSpentInModal = new Date() - pauseTimestamp;
    console.log(`⏱️ [NAV_CONFIRM] Time spent in modal: ${timeSpentInModal}ms`);
    
    // Add this pause duration to the total paused duration
    setTotalPausedDuration(prev => {
      const newTotal = prev + timeSpentInModal;
      console.log(`⏱️ [NAV_CONFIRM] Total paused duration now: ${newTotal}ms`);
      return newTotal;
    });
  }
  
  // Resume recording state
  setIsListening(true);
  
  // Reset states
  setPausedRecordingTime(null);
  setWasRecording(false);
  setPauseTimestamp(null);
  
  // Close modal
  setShowNavigationModal(false);
  setPendingNavigation(null);
  };

  // Updated back button handler - replace your existing one:
  useEffect(() => {
  const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
    if (isListening && !showNavigationModal && !showAudioConfirmationModal) {
      setPendingNavigation('back');
      showNavigationConfirmation();
      return true; // Block default back action
    }
    return false; // Allow normal back navigation
  });

  return () => backHandler.remove();
  }, [isListening, isRecording, showNavigationModal, showAudioConfirmationModal]);

// Updated navigation listener - replace your existing one:
useEffect(() => {
  const unsubscribe = navigation.addListener("beforeRemove", (e) => {
    if (!isListening || showNavigationModal || showAudioConfirmationModal) {
      return; // Allow normal navigation
    }

    // Prevent default navigation
    e.preventDefault();

    // Show navigation confirmation instead of preview
    showNavigationConfirmation();
  });

  return unsubscribe;
}, [navigation, isListening, isRecording, showNavigationModal, showAudioConfirmationModal]);



// Audio Preview Functions
const cleanupAudioPreview = async () => {
  try {
    console.log("[PREVIEW] Cleanup audio preview - Starting cleanup");
  
    if (previewSound) {
      console.log("[PREVIEW] Stopping and unloading preview sound");
    
      // Stop playback first if playing
      const status = await previewSound.getStatusAsync().catch(() => null);
      if (status && status.isPlaying) {
        await previewSound.stopAsync().catch((err) => 
          console.warn("[PREVIEW] Error stopping during cleanup", err)
        );
      }
    
      // Then unload
      await previewSound.unloadAsync().catch((err) => 
        console.warn("[PREVIEW] Error unloading during cleanup", err)
      );
      setPreviewSound(null);
    }

    // Reset all preview states
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
    setPreviewPlaybackDuration(0);
    setIsPreviewLoading(false);
    setIsPreviewDragging(false);

    console.log("[PREVIEW] Audio preview cleanup complete");
  } catch (error) {
    console.error("[PREVIEW] Error cleaning up audio preview", error);
    // Force reset states even if cleanup fails
    setPreviewSound(null);
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
    setPreviewPlaybackDuration(0);
    setIsPreviewLoading(false);
    setIsPreviewDragging(false);
  }
};

  // Updated scroll-to-bottom function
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

  // WebSocket connection and real-time message handling
  useEffect(() => {
    const initializeWebSocket = async () => {
      try {
        // Set current chat ID to filter notifications
        webSocketManager.setCurrentChatId(chatId);
      
        // Register callback for chat page updates
        webSocketManager.registerMessageCallback('chatpage', (data, callbackId) => {
          console.log("📨 Real-time message received in chat page:", data);

          if (data.type === "new_message" && data.chatId === chatId) {
            const isIncomingMessage = data.senderId !== userId;
          
            // Only process incoming messages in the chat page
            // (outgoing messages are handled by the send functions directly)
            if (isIncomingMessage) {
              console.log(`📨 Incoming message in active chat from ${data.senderId}`);
            
              const newMessage = {
                id: data.messageId || `msg-${Date.now()}`,
                sender: "other", // Always "other" since it's incoming
                type: data.messageType || "text",
                text: data.messageContent || "",
                audioUri: data.messageType === "audio" ? data.mediaUrl : null,
                videoUri: data.messageType === "video" ? data.mediaUrl : null,
                audioDuration: data.messageType === "audio" ? data.duration || "0:00" : null,
                videoDuration: data.messageType === "video" ? data.duration || "0:00" : null,
                timestamp: new Date(data.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                profilePic:
                  data.messageType === "audio"
                    ? require("./assets/mic_clean.png")
                    : data.messageType === "video"
                    ? require("./assets/video.png")
                    : require("./assets/chat_icon.png"),
                userId: userId,
                uploadStatus: 'completed'
              };

              // Add message to chat with duplicate prevention
              setMessages((prevMessages) => {
                const exists = prevMessages.some((msg) => msg.id === newMessage.id);
                if (!exists) {
                  console.log("✅ Adding new real-time message:", newMessage.id);
                  const updatedMessages = [...prevMessages, newMessage];
              
                  // Auto-scroll to bottom for new messages
                  setTimeout(() => {
                    scrollToBottom(true);
                  }, 150);
              
                  return updatedMessages;
                } else {
                  console.log("⚠️ Duplicate message ignored:", newMessage.id);
                  return prevMessages;
                }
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
    console.log(`Loading messages for chat ${chatId} and user ${userId} from backend`);

    const response = await api.get("/messages", {
      params: { chatId, userId },
    });

    if (response.data && response.data.messages) {
      const backendMessages = response.data.messages;
      console.log(`Loaded ${backendMessages.length} messages from backend for chat ${chatId}`);

      // Extract corrected durations
      const correctedDurations = {};
      
      const transformedMessages = backendMessages.map((msg) => {
        // Store corrected duration if available
        if (msg.correctedDurationMs) {
          console.log(`[LOAD] Found corrected duration for ${msg.messageId}: ${msg.correctedDurationMs}ms`);
          correctedDurations[msg.messageId] = msg.correctedDurationMs;
        }

        let profilePic;
        if (msg.messageType === "video") {
          profilePic = require("./assets/video.png");
        } else if (msg.messageType === "audio") {
          profilePic = require("./assets/mic_clean.png");
        } else {
          profilePic = require("./assets/chat_icon.png");
        }

        return {
          id: msg.messageId || Date.now().toString(),
          sender: msg.senderId === userId ? "me" : "other",
          text: msg.messageContent || "",
          type: msg.messageType || "text",
          audioUri: msg.messageType === "audio" ? msg.mediaUrl : null,
          audioDuration: msg.messageType === "audio" ? msg.audioDuration : "0:00",
          correctedDurationMs: msg.correctedDurationMs || null,
          videoUri: msg.messageType === "video" ? msg.mediaUrl : null,
          videoDuration: msg.messageType === "video" ? msg.audioDuration : "0:00",
          timestamp: new Date(msg.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          senderName: msg.senderId === userId ? "You" : chatName,
          profilePic: profilePic,
          userId: userId,
          uploadStatus: 'completed'
        };
      });

      console.log(`[LOAD] Extracted corrected durations:`, correctedDurations);

      if (isMountedRef.current) {
        setMessages(transformedMessages);
        setMessageCorrectedDurations(correctedDurations);
        setIsLoading(false);
        setIsOffline(false);
      }

      await AsyncStorage.setItem(
        `user_${userId}_chat_messages_${chatId}`,
        JSON.stringify(transformedMessages)
      );

      markMessagesAsReadInBackend();
    } else {
      console.log("No messages found or invalid response format from backend");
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
      console.log(`Loaded ${parsedMessages.length} messages from local storage for chat ${chatId}`);

      // Extract corrected durations from saved messages
      const correctedDurations = {};
      parsedMessages.forEach(msg => {
        if (msg.correctedDurationMs) {
          console.log(`[STORAGE] Found corrected duration for ${msg.id}: ${msg.correctedDurationMs}ms`);
          correctedDurations[msg.id] = msg.correctedDurationMs;
        }
      });

      if (isMountedRef.current) {
        setMessages(parsedMessages);
        setMessageCorrectedDurations(correctedDurations);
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
    const token = await TokenManager.getToken();
    
    // Transform message to backend format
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
      mediaUrl: message.audioUri || message.videoUri || null,
      mediaStatus: (message.audioUri || message.videoUri) ? "completed" : null,
      audioDuration: message.audioDuration || message.videoDuration || null,
      // ADD THIS: Store corrected duration in milliseconds for playback limiting
      correctedDurationMs: message.correctedDurationMs || null,
    };

    // Upload media if needed
    if (message.type === "audio" && message.audioUri && message.audioUri.startsWith("file://")) {
      const s3Url = await uploadAudioToS3(message.audioUri);
      messageData.mediaUrl = s3Url;
    }

    if (message.type === "video" && message.videoUri && message.videoUri.startsWith("file://")) {
      const s3Url = await uploadVideoToS3(message.videoUri);
      messageData.mediaUrl = s3Url;
    }

    // Send to backend API
    const response = await api.post("/messages", messageData, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    console.log("✅ Message saved to backend:", response.data);
    return true;
    } catch (error) {
    console.error(`❌ Error creating message ${message.id} in backend:`, error);
    setIsOffline(true);
    setNetworkError(true);
    setMessageQueue((prev) => [...prev, message]);
    return false;
    }
  };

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

  // Upload audio file to S3 via the backend API
  const uploadAudioToS3 = async (audioUri) => {
    console.log(`Uploading audio to S3: ${audioUri}`);
    try {
      const formData = new FormData();
    
      const uriParts = audioUri.split('/');
      const fileName = uriParts[uriParts.length - 1];
    
      // Send the M4A file - backend will handle conversion
      formData.append('file', {
        uri: Platform.OS === 'ios' ? audioUri.replace('file://', '') : audioUri,
        type: 'audio/m4a', // Keep this as M4A
        name: fileName
      });
    
      console.log('Sending M4A file to backend for conversion', { 
        fileName,
        endpoint: `${API_BASE_URL}/audio/upload` 
      });
    
      const response = await axios.post(`${API_BASE_URL}/audio/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000 // Increase timeout for conversion process (60 seconds)
      });
    
      if (response.status === 200 && response.data.url) {
        console.log('Audio converted and uploaded successfully', { 
          originalFormat: 'M4A',
          convertedFormat: 'MP3',
          s3Url: response.data.url 
        });
        return response.data.url; // This will now be the MP3 URL
      } else {
        throw new Error('Unexpected response from server');
      }
    } catch (error) {
      console.error('Error uploading and converting audio', error);
      throw error;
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
        console.log(`Saved ${messages.length} messages locally for chat ${chatId}`);
        
        // Also save corrected durations separately for reliability
        //if (Object.keys(messageCorrectedDurations).length > 0) {
          await AsyncStorage.setItem(
            `user_${userId}_chat_${chatId}_corrected_durations`,
            JSON.stringify(messageCorrectedDurations)
          );
          console.log(`Saved corrected durations:`, messageCorrectedDurations);
        //}
      } catch (error) {
        console.error(`Error saving chat messages locally:`, error);
      }
    }
  };

  if (!isLoading && messages.length > 0) {
    saveChatMessages();
  }
}, [messages, messageCorrectedDurations, chatId, isLoading, userId]);
   
    useEffect(() => {
  const loadCorrectedDurations = async () => {
    try {
      const saved = await AsyncStorage.getItem(
        `user_${userId}_chat_${chatId}_corrected_durations`
      );
      if (saved) {
        const durations = JSON.parse(saved);
        console.log(`[MOUNT] Loaded corrected durations from storage:`, durations);
        setMessageCorrectedDurations(durations);
      }
    } catch (error) {
      console.error(`Error loading corrected durations:`, error);
    }
  };

  loadCorrectedDurations();
}, [chatId, userId]);

  const playAudio = async (audioUri, messageId) => {
  try {
    console.log(`[AUDIO] Starting playback for: ${audioUri}`);
    console.log(`[AUDIO] Message ID: ${messageId}`);
    console.log(`[AUDIO] All corrected durations:`, messageCorrectedDurations);

    // If clicking on the same audio that's currently playing, pause it
    if (currentlyPlayingId === messageId && isPlaying && soundRef.current) {
      console.log("[AUDIO] Pausing current audio");
      await soundRef.current.pauseAsync();
      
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

    // Stop current audio if playing
    if (soundRef.current) {
      console.log("[AUDIO] Stopping current audio before playing new one");
      await stopAudio();
    }

    // Set audio mode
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

    let playbackUri = audioUri;

    if (audioUri.includes("s3.ap-south-1.amazonaws.com")) {
      console.log("[AUDIO] Using S3 URL directly");
      playbackUri = audioUri;
    }

    if (playbackUri.startsWith("file://")) {
      const fileInfo = await FileSystem.getInfoAsync(playbackUri);
      if (!fileInfo.exists) {
        throw new Error(`Local audio file does not exist: ${playbackUri}`);
      }
      console.log("[AUDIO] Local file exists, size:", fileInfo.size);
    }

    console.log("[AUDIO] Creating sound object with URI:", playbackUri);

    const soundObject = new Audio.Sound();

    // Get corrected duration for this message (if available)
    const correctedDurationMs = messageCorrectedDurations[messageId];
    console.log(`[AUDIO] Corrected duration for ${messageId}:`, correctedDurationMs);

    if (correctedDurationMs) {
      console.log(`[AUDIO] ✅ Will limit playback to ${correctedDurationMs}ms (${Math.floor(correctedDurationMs/1000)}s)`);
    } else {
      console.log(`[AUDIO] ⚠️ No corrected duration found, will use device duration`);
    }

    // Set up status update with duration limiting
    soundObject.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded) {
        const currentPos = status.positionMillis || 0;
        const deviceDuration = status.durationMillis || 1;
        
        // Use corrected duration if available, otherwise use device duration
        const effectiveDuration = correctedDurationMs || deviceDuration;
        
        // Limit current position to corrected duration
        const limitedPos = Math.min(currentPos, effectiveDuration);
        
        const currentTimeSeconds = Math.floor(limitedPos / 1000);
        const totalDurationSeconds = Math.floor(effectiveDuration / 1000);
        const progressPercentage = Math.min((limitedPos / effectiveDuration) * 100, 100);

        setAudioProgress(prev => ({
          ...prev,
          [messageId]: progressPercentage
        }));
        
        setAudioCurrentTime(prev => ({
          ...prev,
          [messageId]: `${Math.floor(currentTimeSeconds / 60)}:${(currentTimeSeconds % 60).toString().padStart(2, '0')}`
        }));

        // Check if we've reached the corrected duration
        const hasReachedEnd = correctedDurationMs 
          ? currentPos >= (correctedDurationMs - 100)
          : status.didJustFinish;

        if (hasReachedEnd || status.didJustFinish) {
          console.log("[AUDIO] Playback finished (corrected duration reached)");
          setAudioProgress(prev => ({
            ...prev,
            [messageId]: 0
          }));
          setAudioCurrentTime(prev => ({
            ...prev,
            [messageId]: "0:00"
          }));
          setAudioPausedPositions(prev => ({
            ...prev,
            [messageId]: 0
          }));
          cleanupSound(soundObject);
        }
      } else if (status.error) {
        console.error("[AUDIO] Playback error in status update:", status.error);
        cleanupSound(soundObject);
      }
    });

    soundRef.current = soundObject;
    setIsPlaying(true);
    setCurrentlyPlayingId(messageId);

    try {
      const loadOptions = {
        progressUpdateIntervalMillis: 100,
        shouldPlay: false,
      };

      await soundObject.loadAsync({ uri: playbackUri }, loadOptions);

      const pausedPosition = audioPausedPositions[messageId] || 0;
      
      if (pausedPosition > 0) {
        console.log(`[AUDIO] Resuming from position: ${pausedPosition}ms`);
        await soundObject.setPositionAsync(pausedPosition);
      }

      await soundObject.playAsync();

      console.log("[AUDIO] Audio loaded and playing");
    } catch (playError) {
      console.error("[AUDIO] Error during audio loading or playback:", playError);
      cleanupSound(soundObject);
      throw playError;
    }
  } catch (error) {
    console.error(`[AUDIO] Critical error playing audio (${audioUri}):`, error);

    if (error.message.includes("403") || error.message.includes("Forbidden")) {
      Alert.alert("Access Denied", "You don't have permission to access this audio file.");
    } else if (error.message.includes("network") || error.message.includes("timeout")) {
      Alert.alert("Network Error", "Please check your internet connection and try again.");
    } else if (error.message.includes("file does not exist")) {
      Alert.alert("File Not Found", "The audio file could not be found on your device.");
    } else {
      Alert.alert("Playback Error", `Could not play this audio: ${error.message}`);
    }

    if (soundRef.current) {
      cleanupSound(soundRef.current);
    } else {
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
   }
  };


  // Define the missing cleanupSound function
  const cleanupSound = async (sound) => {
    try {
      if (sound) {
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
      soundRef.current = null;
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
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

  // Add this to your cleanup useEffect
  useEffect(() => {
    return () => {
      isMountedRef.current = false;

      // Clean up any playing audio
      if (soundRef.current) {
        soundRef.current.unloadAsync();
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

  const RECORDING_OPTIONS = {
    android: {
      extension: ".m4a",
      outputFormat: Audio.RECORDING_OPTION_ANDROID_OUTPUT_FORMAT_MPEG_4,
      audioEncoder: Audio.RECORDING_OPTION_ANDROID_AUDIO_ENCODER_AAC,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
    },
    ios: {
      extension: ".m4a",
      outputFormat: Audio.RECORDING_OPTION_IOS_OUTPUT_FORMAT_MPEG4AAC,
      audioQuality: Audio.RECORDING_OPTION_IOS_AUDIO_QUALITY_MEDIUM,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
  };


  useEffect(() => {
    console.log("🎙️ [AUDIO] Component initialized - requesting permissions");
    const requestPermissions = async () => {
      try {
        console.log("🎙️ [AUDIO] Requesting audio recording permissions");
        const { status } = await Audio.requestPermissionsAsync();
        console.log("🎙️ [AUDIO] Permission request result:", status);

        setHasPermission(status === "granted");

        if (status !== "granted") {
          console.warn("⚠️ [AUDIO] Permission denied for microphone access");
          Alert.alert("Permission Required", "Permission to access microphone is required!");
        } else {
          console.log("✅ [AUDIO] Microphone permission granted");
        }
      } catch (error) {
        console.error("❌ [AUDIO] Error requesting permissions:", error);
      }
    };

    requestPermissions();

    // Clean up any existing recordings when component mounts
    return () => {
      console.log("🧹 [AUDIO] Component mount useEffect cleanup");
      cleanupRecording();
    };
  }, []);

  useEffect(() => {
    console.log("📁 [AUDIO] Setting up recordings directory");
    const setupRecordingsDirectory = async () => {
      try {
        const dirInfo = await FileSystem.getInfoAsync(
          FileSystem.documentDirectory + "recordings/"
        );
        console.log("📁 [AUDIO] Recordings directory info:", dirInfo);

        if (!dirInfo.exists) {
          console.log("📁 [AUDIO] Recordings directory doesn't exist, creating it");
          await FileSystem.makeDirectoryAsync(
            FileSystem.documentDirectory + "recordings/",
            { intermediates: true }
          );
          console.log("✅ [AUDIO] Created recordings directory successfully");
        } else {
          console.log("📁 [AUDIO] Recordings directory already exists");
        }
      } catch (error) {
        console.error("❌ [AUDIO] Error setting up recordings directory:", error);
      }
    };

    setupRecordingsDirectory();
  }, []);

  // Function to safely check recording status
  const isRecordingActive = async (rec) => {
    if (!rec) {
      console.log("🔍 [AUDIO] isRecordingActive: No recording object provided");
      return false;
    }

    try {
      const status = await rec.getStatusAsync();
      console.log("🔍 [AUDIO] Recording status check:", status);
      return status && status.isRecording && status.canRecord;
    } catch (error) {
      console.error("❌ [AUDIO] Error checking recording status:", error);
      return false;
    }
  };

  // Safe cleanup recording function
  const cleanupRecording = async () => {
    try {
      console.log("🧹 [AUDIO] Cleaning up recording");
      if (recording) {
        console.log("🧹 [AUDIO] Recording object exists, checking status");
        const status = await recording.getStatusAsync().catch(() => {
          console.warn("⚠️ [AUDIO] Failed to get recording status");
          return null;
        });

        // Only try to stop if we got a valid status and it's recording
        if (status && status.isRecording) {
          console.log("🛑 [AUDIO] Stopping active recording during cleanup");
          await recording.stopAndUnloadAsync();
          console.log("✅ [AUDIO] Recording stopped and unloaded");
        } else {
          console.log("ℹ️ [AUDIO] Recording not active, no need to stop");
        }
        console.log("🧹 [AUDIO] Setting recording state to null");
        setRecording(null);
      } else {
        console.log("🧹 [AUDIO] No recording to clean up");
      }
    } catch (error) {
      console.error("❌ [AUDIO] Safe recording cleanup error:", error);
      setRecording(null);
    }
  };

  const loadAudioForPreview = async (audioPath, correctedDurationMs) => {
  try {
    console.log("[PREVIEW] Loading audio for preview", { 
      audioPath, 
      correctedDurationMs 
    });
    setIsPreviewLoading(true);

    await cleanupAudioPreview();

    const { sound } = await Audio.Sound.createAsync(
      { uri: audioPath },
      { 
        shouldPlay: false,
        progressUpdateIntervalMillis: 100,
        positionMillis: 0,
        volume: 1.0,
        rate: 1.0,
        shouldCorrectPitch: true,
        isLooping: false,
      }
    );

    const initialStatus = await sound.getStatusAsync();
    if (!initialStatus.isLoaded) {
      throw new Error("Audio file failed to load properly");
    }

    // Use corrected duration if provided, otherwise use device duration
    const previewDuration = correctedDurationMs || initialStatus.durationMillis;

    console.log("[PREVIEW] Audio loaded successfully", { 
      deviceDuration: initialStatus.durationMillis,
      correctedDuration: correctedDurationMs,
      usingDuration: previewDuration,
      isLoaded: initialStatus.isLoaded 
    });

    setPreviewSound(sound);
    setPreviewPlaybackDuration(previewDuration); // Use corrected duration
    setPreviewPlaybackPosition(0);
    setIsPreviewPlaying(false);

    // Enhanced status update with duration limiting
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded) {
        const currentPos = status.positionMillis || 0;
        
        // Only update position if we're not manually seeking
        if (!isPreviewDragging) {
          // Limit position to corrected duration
          const limitedPos = Math.min(currentPos, previewDuration);
          setPreviewPlaybackPosition(limitedPos);
        }
      
        setIsPreviewPlaying(status.isPlaying || false);
      
        // Check for completion using corrected duration
        const isNearEnd = previewDuration > 0 && currentPos >= (previewDuration - 100);
        const hasFinished = status.didJustFinish;
        
        if (hasFinished || isNearEnd) {
          console.log("[PREVIEW] Playback completion detected (corrected duration)");
          handleAudioPreviewCompletion(sound);
        }
      } else if (status.error) {
        console.error("[PREVIEW] Audio playback error", status.error);
        setIsPreviewPlaying(false);
      }
    });

    setIsPreviewLoading(false);
    console.log("[PREVIEW] Audio preview setup complete with corrected duration");

    } catch (error) {
    console.error("[PREVIEW] Error loading audio for preview", error);
    setIsPreviewLoading(false);
    await cleanupAudioPreview();
    Alert.alert("Error", "Unable to load audio preview.");
    }
  };

const handleAudioPreviewCompletion = async (sound) => {
  try {
    console.log("[PREVIEW] Handling audio completion");
    
    // Immediately stop playback to prevent any looping
    await sound.stopAsync();
    
    // Reset position to beginning
    await sound.setPositionAsync(0);
    
    // Update UI states
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
    
    console.log("[PREVIEW] Audio completion handled");
  } catch (error) {
    console.error("[PREVIEW] Error handling audio completion", error);
    // Force UI reset even if audio operations fail
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
  }
};

// Enhanced audio preview functions
const seekToPreviewPosition = async (percentage) => {
  try {
    if (!previewSound || !previewPlaybackDuration) return;
  
    const newPosition = Math.max(0, Math.min(previewPlaybackDuration, (percentage / 100) * previewPlaybackDuration));
    console.log("[PREVIEW] Seeking to position", { percentage, newPosition, duration: previewPlaybackDuration });

    await previewSound.setPositionAsync(newPosition);
    setPreviewPlaybackPosition(newPosition);
  } catch (error) {
    console.error("[PREVIEW] Error seeking audio position", error);
  }
};

const handlePreviewProgressBarPress = (event) => {
  if (!previewPlaybackDuration || isPreviewDragging) return;

  const { locationX } = event.nativeEvent;
  const progressBarWidth = width * 0.6; // Adjust based on your progress bar width
  const percentage = (locationX / progressBarWidth) * 100;

  seekToPreviewPosition(Math.max(0, Math.min(100, percentage)));
};

const togglePreviewPlayback = async () => {
  try {
    if (!previewSound) {
      console.warn("[PREVIEW] No preview sound available");
      return;
    }

    const status = await previewSound.getStatusAsync();
    console.log("[PREVIEW] Toggle playback - Current status", { 
      isPlaying: status.isPlaying,
      position: status.positionMillis,
      duration: status.durationMillis,
      didJustFinish: status.didJustFinish 
    });

    // Better completion detection for mobile
    const currentPosition = status.positionMillis || 0;
    const duration = status.durationMillis || 0;
    const isAtEnd = duration > 0 && currentPosition >= (duration - 50);

    // If audio finished or is at the end, reset to beginning
    if (status.didJustFinish || isAtEnd) {
      console.log("[PREVIEW] Audio at end, resetting to beginning");
      
      await previewSound.stopAsync();
      await previewSound.setPositionAsync(0);
      setPreviewPlaybackPosition(0);
      setIsPreviewPlaying(false);
    
      // Wait a moment for the position to be set
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const updatedStatus = await previewSound.getStatusAsync();
  
    if (updatedStatus.isPlaying) {
      // Pause playback
      console.log("[PREVIEW] Pausing playback");
      await previewSound.pauseAsync();
      setIsPreviewPlaying(false);
    } else {
      // Start/resume playback with explicit loop prevention
      console.log("[PREVIEW] Starting/resuming playback");
      
      // Ensure we're not at the end before playing
      const currentPos = updatedStatus.positionMillis || 0;
      const dur = updatedStatus.durationMillis || 0;
      
      if (dur > 0 && currentPos >= (dur - 50)) {
        // Reset to beginning if we're too close to the end
        await previewSound.setPositionAsync(0);
        setPreviewPlaybackPosition(0);
      }
      
      await previewSound.playAsync();
      setIsPreviewPlaying(true);
    }
  } catch (error) {
    console.error("[PREVIEW] Error toggling playback", error);
    // Reset states on error
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
  }
};

const stopPreviewPlayback = async () => {
  try {
    if (!previewSound) return;

    console.log("[PREVIEW] Stopping playback");
    await previewSound.stopAsync();
    await previewSound.setPositionAsync(0);
    setPreviewPlaybackPosition(0);
    setIsPreviewPlaying(false);
    console.log("[PREVIEW] Playback stopped and reset");
  } catch (error) {
    console.error("[PREVIEW] Error stopping playback", error);
    // Ensure states are reset even if stop fails
    setIsPreviewPlaying(false);
    setPreviewPlaybackPosition(0);
  }
};

// Format playback time for display
const formatPreviewPlaybackTime = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};
// Handle Send button in confirmation modal

  const handleSendRecording = async () => {
  console.log("[PREVIEW] Send button pressed in confirmation modal");

  if (recordingResult) {
    console.log("[PREVIEW] Processing recording result for sending");
    
    // Clean up audio preview FIRST
    await cleanupAudioPreview();
    
    // Close modal
    setShowAudioConfirmationModal(false);
    
    // Show uploading state
    setIsUploadingAudio(true);
    
    try {
      // Upload to S3
      const s3Url = await uploadAudioToS3(recordingResult.path);
      
      // Create message with corrected duration
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const newMessageId = `audio-msg-${Date.now()}`;
      
      // IMPORTANT: Store corrected duration immediately in state
      if (recordingResult.durationMs) {
        console.log(`[SEND] Storing corrected duration for ${newMessageId}: ${recordingResult.durationMs}ms`);
        setMessageCorrectedDurations(prev => ({
          ...prev,
          [newMessageId]: recordingResult.durationMs
        }));
      }
      
      const newMessage = {
        id: newMessageId,
        sender: "me",
        type: "audio",
        audioUri: s3Url,
        audioDuration: recordingResult.duration || "0:00",
        correctedDurationMs: recordingResult.durationMs || null,
        timestamp: timestamp,
        userId: userId,
      };

      // Add to messages and send to backend
      setMessages((prevMessages) => [...prevMessages, newMessage]);
      await createMessageInBackend(newMessage);

      // Scroll to bottom
      if (flatListRef.current) {
        setTimeout(() => {
          flatListRef.current.scrollToEnd({ animated: true });
        }, 100);
      }

      // Clean up local file
      try {
        await FileSystem.deleteAsync(recordingResult.path);
      } catch (cleanupError) {
        console.warn("[PREVIEW] Could not clean up local file:", cleanupError);
      }
      
    } catch (error) {
      console.error("[PREVIEW] Error uploading audio:", error);
      Alert.alert("Upload Error", "Failed to upload audio. Please try again.");
    } finally {
      setIsUploadingAudio(false);
      setRecordingResult(null);
    }
    }
  };

// Handle Cancel button in confirmation modal
const handleCancelRecording = async () => {
  console.log("[PREVIEW] Cancel button pressed in confirmation modal");
  
  // Clean up audio preview first
  await cleanupAudioPreview();
  
  if (recordingResult) {
    // Delete the recording file
    try {
      await FileSystem.deleteAsync(recordingResult.path);
      console.log("[PREVIEW] Recording cancelled and deleted");
    } catch (error) {
      console.error("[PREVIEW] Error deleting cancelled recording:", error);
    }
  }
  
  // Close modal and reset
  setShowAudioConfirmationModal(false);
  setRecordingResult(null);
};


  // Function to format recording duration
  const formatDuration = (startTime) => {
    if (!startTime) {
      console.log("⏱️ [AUDIO] formatDuration: No start time provided");
      return "0:00";
    }
    const durationMs = new Date() - startTime;
    const seconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    const formattedTime = `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
    console.log("⏱️ [AUDIO] Formatted recording duration:", {
      formattedTime,
      durationMs,
      seconds,
      minutes,
      remainingSeconds,
    });
    return formattedTime;
  };

  // Start Recording Function
  async function startRecording() {
    console.log("startRecording - Function called");
    try {
      if (!hasPermission) {
        console.warn("No permission to record audio");
        return;
      }

      if (isPreparingRecording || isStoppingRecording) {
        console.warn("Recording operation already in progress", {
          isPreparingRecording,
          isStoppingRecording,
        });
        return;
      }

      console.log("Setting isPreparingRecording to true");
      setIsPreparingRecording(true);
      // Reset pause tracking for new recording
      setTotalPausedDuration(0);
      setPausedRecordingTime(null);
      setPauseTimestamp(null);


      // Clean up any existing recording first
      console.log("Cleaning up any existing recording");
      await cleanupRecording();

      if (__DEV__) {
        console.log("Adding development mode safety delay", {
          delay: "300ms",
        });
        await new Promise((resolve) => setTimeout(resolve, 300));
      }

      // Ensure we release and re-acquire audio mode
      console.log("Setting audio mode", {
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });
      console.log("Audio mode set successfully", { success: true });

      // Create recording object with cross-platform options
      console.log("Creating new recording object", { platform: Platform.OS });
      const newRecording = new Audio.Recording();
      console.log("New recording object created", { object: "initialized" });

      try {
        const deviceInfo =
          Platform.OS === "ios"
            ? {
                brand: "Apple",
                model:
                  Device.modelName ||
                  Platform.constants?.deviceName ||
                  "iOS Device",
                version: Platform.Version,
                systemVersion:
                  Device.osVersion || Platform.constants?.systemVersion,
              }
            : {
                brand:
                  Device.manufacturer || Platform.constants?.Brand || "Unknown",
                model:
                  Device.modelName || Platform.constants?.Model || "Unknown",
                version: Platform.Version,
                systemVersion: Device.osVersion,
              };

        console.log("Preparing to record", {
          platform: Platform.OS,
          options: RECORDING_OPTIONS[Platform.OS],
          deviceInfo,
        });

        await newRecording.prepareToRecordAsync(RECORDING_OPTIONS);
        console.log("Recording prepared", { status: "ready" });

        console.log("Starting recording", { action: "start" });
        await newRecording.startAsync();
        console.log("Recording started successfully", { status: "recording" });

        // Set recording start time
        const now = new Date();
        console.log("Setting recording start time", {
          time: now.toISOString(),
        });
        setRecordingStartTime(now);

        console.log("Updating recording state", {
          isRecording: true,
          hasRecordingObject: true,
        });
        setRecording(newRecording);
        setIsRecording(true);
        console.log("Recording successfully started", {
          platform: Platform.OS,
          time: now.toISOString(),
        });
      } catch (prepareError) {
        console.error("Error preparing recording", prepareError);

        // Additional cleanup if preparation fails
        console.log("Attempting cleanup after failed preparation");
        try {
          if (newRecording) {
            console.log("Checking new recording status");
            const status = await newRecording.getStatusAsync();
            console.log("New recording status", status);
            if (status.canRecord) {
              console.log("Stopping recording after preparation failure", {
                cleanup: true,
              });
              await newRecording.stopAndUnloadAsync();
              console.log("Recording stopped successfully", {
                cleanup: "complete",
              });
            }
          }
        } catch (cleanupError) {
          console.error("Cleanup after failed preparation", cleanupError);
        }

        throw prepareError;
      }
    } catch (err) {
      console.error("Failed to start recording", err);
      alert(`Recording error: ${err.message}`);
      // Reset state on error
      console.log("Resetting state after recording error");
      setIsRecording(false);
      setIsListening(false);
      resetMicAnimations();
    } finally {
      console.log("Setting isPreparingRecording to false");
      setIsPreparingRecording(false);
    }
  }

  // Stop Recording Function
  async function stopRecording() {
  console.log("🛑 [AUDIO] stopRecording function called");
  try {
    if (!recording || isStoppingRecording) {
      console.warn("⚠️ [AUDIO] No recording to stop or already stopping");
      return null;
    }

    setIsStoppingRecording(true);

    const isActive = await isRecordingActive(recording);
    if (!isActive) {
      console.warn("⚠️ [AUDIO] Recording is not active");
      setRecording(null);
      setIsRecording(false);
      setIsStoppingRecording(false);
      return null;
    }

    // Calculate ACTUAL recording duration (excluding pause time)
    const now = new Date();
    const totalElapsed = now - recordingStartTime;
    const actualRecordingTime = totalElapsed - totalPausedDuration;
    
    const displayDuration = formatDurationFromMs(actualRecordingTime);
    const actualRecordingTimeSeconds = Math.floor(actualRecordingTime / 1000);
    
    console.log(`⏱️ [AUDIO] Recording duration:`, {
      totalElapsed: `${totalElapsed}ms`,
      pausedDuration: `${totalPausedDuration}ms`,
      actualRecording: `${actualRecordingTime}ms`,
      displayDuration: displayDuration,
      actualSeconds: actualRecordingTimeSeconds
    });

    const currentRecording = recording;
    setRecording(null);

    await currentRecording.stopAndUnloadAsync();
    
    const originalUri = currentRecording.getURI();
    if (!originalUri) {
      console.error("❌ [AUDIO] No URI available");
      setIsRecording(false);
      setIsStoppingRecording(false);
      return null;
    }

    // Get the actual device recording duration
    const { sound: tempSound } = await Audio.Sound.createAsync(
      { uri: originalUri },
      { shouldPlay: false }
    );
    const status = await tempSound.getStatusAsync();
    const deviceDurationMs = status.isLoaded ? status.durationMillis : totalElapsed;
    await tempSound.unloadAsync();

    const timestamp = new Date().getTime();
    const platform = Platform.OS;
    const fileExtension = RECORDING_OPTIONS[platform].extension || ".m4a";
    const fileName = `recording_${timestamp}_${platform}${fileExtension}`;
    const standardizedPath = FileSystem.documentDirectory + "recordings/" + fileName;

    await FileSystem.moveAsync({
      from: originalUri,
      to: standardizedPath,
    });

    // Create metadata with BOTH durations
    const metadata = {
      platform: platform,
      timestamp: timestamp,
      duration: displayDuration, // Display duration (correct, excluding pauses)
      durationMs: actualRecordingTime, // Duration in milliseconds (excluding pauses)
      deviceDurationMs: deviceDurationMs, // Actual file duration from device
      totalPausedMs: totalPausedDuration, // Time spent in pauses
      originalFormat: fileExtension,
      path: standardizedPath,
    };

    const metadataPath = FileSystem.documentDirectory + "recordings/" + `metadata_${timestamp}.json`;
    await FileSystem.writeAsStringAsync(metadataPath, JSON.stringify(metadata));

    setAudioUri(standardizedPath);
    setIsRecording(false);
    setRecordingStartTime(null);
    setPausedRecordingTime(null);
    setPauseTimestamp(null);
    setTotalPausedDuration(0);

    console.log("🎉 [AUDIO] Stop recording complete:", {
      path: standardizedPath,
      displayDuration: displayDuration,
      actualRecordingMs: actualRecordingTime,
      deviceDurationMs: deviceDurationMs,
      pausedMs: totalPausedDuration,
    });

    // Return with corrected duration
    return { 
      path: standardizedPath, 
      duration: displayDuration,
      durationMs: actualRecordingTime, // This is the corrected duration
      metadata 
    };

  } catch (err) {
    console.error("❌ [AUDIO] Failed to stop recording:", err);
    setIsRecording(false);
    setRecording(null);
    setTotalPausedDuration(0);
    return null;
  } finally {
    setIsStoppingRecording(false);
  }
}

  const startListening = async () => {
    console.log("🎧 [AUDIO] startListening called");
    // Prevent multiple calls when already processing
    if (isPreparingRecording || isStoppingRecording) {
      console.warn("⚠️ [AUDIO] Recording operation in progress");
      return;
    }

    // Start listening state immediately
     setIsListening(true);

    try {
      // Start recording audio
      console.log("🎙️ [AUDIO] Start listening - Starting audio recording");
      await startRecording();
    } catch (error) {
      console.error("❌ [AUDIO] Error in startListening:", error);
      setIsListening(false);
    }
  };

  const stopListening = async () => {
    console.log("🛑 [AUDIO] stopListening called");
    // Prevent multiple calls when already processing
    if (isStoppingRecording) {
      console.warn("⚠️ [AUDIO] Already stopping recording");
      return;
    }

    console.log("🔄 [AUDIO] Setting isListening to false");
    setIsListening(false);

    try {
      // Stop recording audio and get results
      console.log("🛑 [AUDIO] Stop listening - Stopping recording and waiting for results");
      const result = await stopRecording();
      console.log("📊 [AUDIO] Recording stopped with result:", !!result);

      // Return result for further processing
      if (result) {
        console.log("✅ [AUDIO] Valid recording result:", result);
        return result;
      } else {
        console.warn("⚠️ [AUDIO] No valid recording result");
        return null;
      }
    } catch (error) {
      console.error("❌ [AUDIO] Error in stopListening:", error);
      return null;
    }
  };

  //Main toggle function for recording
  const handleRecordingToggle = async () => {
    console.log("🔄 [AUDIO] Recording toggle pressed");
    // Prevent rapid toggle and overlapping operations
    if (isPreparingRecording || isStoppingRecording) {
      console.warn("⚠️ [AUDIO] Recording operation in progress", {
        isPreparingRecording,
        isStoppingRecording,
      });
      return;
    }

    console.log("🔄 [AUDIO] Current listening state:", isListening);
    if (isListening) {
      console.log("🛑 [AUDIO] Currently listening, will stop");
      const result = await stopListening();
      return result; // Return the recording result
    } else {
      console.log("▶️ [AUDIO] Not listening, will start");
      await startListening();
      return null;
    }
  };

  useEffect(() => {
    let interval = null;
  
    if (isListening && recordingStartTime) {
      // Update timer every second while recording
      interval = setInterval(() => {
        // This will trigger a re-render and update the timer display
        setRecordingStartTime(prev => prev); // Force re-render without changing the start time
      }, 1000);
    }
  
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isListening, recordingStartTime]);

  useEffect(() => {
    console.log("🧹 [AUDIO] Component unmount useEffect setup");
    return () => {
      console.log("🧹 [AUDIO] Component unmounting, cleaning up resources");
    
      // Safely clean up recording
      console.log("🧹 [AUDIO] Final recording cleanup");
      cleanupRecording().catch((err) =>
        console.log("⚠️ [AUDIO] Final cleanup error (ignorable):", err)
      );

      if (__DEV__) {
        console.log("🔧 [AUDIO] Development mode detected, performing extra Audio cleanup");
        if (Audio._cleanupForUnloadedRecorders) {
          Audio._cleanupForUnloadedRecorders();
          console.log("✅ [AUDIO] Extra Audio cleanup performed");
        } else {
          console.log("ℹ️ [AUDIO] _cleanupForUnloadedRecorders not available");
        }
      }

      console.log("✅ [AUDIO] All cleanup complete");
    };
  }, []);


  // const debugVideoMessage = (message) => {
  //   console.log('[VIDEO_DEBUG] Message data:', {
  //     id: message.id,
  //     type: message.type,
  //     videoUri: message.videoUri,
  //     videoDuration: message.videoDuration,
  //     sender: message.sender,
  //     timestamp: message.timestamp
  //   });

  //   // Check if video URI is accessible
  //   if (message.videoUri && message.videoUri.startsWith('file://')) {
  //     FileSystem.getInfoAsync(message.videoUri)
  //       .then(info => {
  //         console.log('[VIDEO_DEBUG] File info:', info);
  //       })
  //       .catch(error => {
  //         console.error('[VIDEO_DEBUG] File access error:', error);
  //       });
  //   }
  // };
   const handleRecordingToggleWithPreview = async () => {
  console.log("🎙️ [MIC_BUTTON] Mic button pressed with preview");

  if (!hasPermission) {
    Alert.alert("Permission Required", "Microphone permission is required.");
    return;
  }

  try {
    if (isListening) {
      console.log("🛑 [MIC_BUTTON] Stopping recording");
      const result = await handleRecordingToggle();

      if (result && result.path) {
        console.log("📋 [MIC_BUTTON] Recording completed, showing preview modal");
        
        setRecordingResult(result);
        setShowAudioConfirmationModal(true);
        
        // Load audio with corrected duration
        await loadAudioForPreview(result.path, result.durationMs);
      }
    } else {
      console.log("▶️ [MIC_BUTTON] Starting recording");
      await handleRecordingToggle();
    }
    } catch (error) {
    console.error("❌ Mic error:", error);
    Alert.alert("Recording Error", "Failed to record audio.");
    setIsListening(false);
    setIsUploadingAudio(false);
  }
};
const getVideoSignedUrl = async (videoUri) => {
  console.log("Getting signed URL for video:", videoUri);

  // Ensure videoUri is a clean string
  videoUri = String(videoUri).trim();
  
  // Remove any potential JSON artifacts or extra characters
  videoUri = videoUri.replace(/['"{}]/g, '');
  
  console.log("Cleaned video URI:", videoUri);

  // NEW: Check if it's already a CloudFront signed URL
  if (videoUri.includes("d2p5yyd8grteo3.cloudfront.net") || 
      videoUri.includes("d141x16dkloeek.cloudfront.net")) {
    console.log("Already a CloudFront signed URL, using directly:", videoUri);
    return videoUri; // Use it directly!
  }

  // Check if it's an S3 URL from the OLD bucket (for backward compatibility)
  if (videoUri.includes("sayithereuploadvideos.s3.ap-south-1.amazonaws.com")) {
    try {
      console.log("Getting presigned URL for OLD bucket S3 video:", videoUri);

      const bucketName = "sayithereuploadvideos";
      const bucketUrl = `${bucketName}.s3.ap-south-1.amazonaws.com/`;
      const keyStartIndex = videoUri.indexOf(bucketUrl);

      let s3Key;
      if (keyStartIndex !== -1) {
        s3Key = videoUri.substring(keyStartIndex + bucketUrl.length);
        s3Key = s3Key.trim().replace(/['"{}]/g, '');
        
        const queryIndex = s3Key.indexOf('?');
        if (queryIndex !== -1) {
          s3Key = s3Key.substring(0, queryIndex);
        }
        
        console.log("Extracted S3 key from OLD bucket:", s3Key);
      }
      
      if (!s3Key || s3Key === '') {
        console.error("Could not extract S3 key from video URI:", videoUri);
        return videoUri;
      }

      console.log("Making request to backend with key:", s3Key);

      const response = await axios.get(
        "https://sayit-here.com/api/video/signed-url",
        {
          params: { key: s3Key },
          timeout: 10000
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

  // Check if it's an S3 URL from the NEW BLURRED bucket
  if (videoUri.includes("sayithereblurredvideos.s3.ap-south-1.amazonaws.com")) {
    try {
      console.log("Getting presigned URL for BLURRED bucket S3 video:", videoUri);

      const bucketName = "sayithereblurredvideos";
      const bucketUrl = `${bucketName}.s3.ap-south-1.amazonaws.com/`;
      const keyStartIndex = videoUri.indexOf(bucketUrl);

      let s3Key;
      if (keyStartIndex !== -1) {
        s3Key = videoUri.substring(keyStartIndex + bucketUrl.length);
        s3Key = s3Key.trim().replace(/['"{}]/g, '');
        
        const queryIndex = s3Key.indexOf('?');
        if (queryIndex !== -1) {
          s3Key = s3Key.substring(0, queryIndex);
        }
        
        console.log("Extracted S3 key from BLURRED bucket:", s3Key);
      }
      
      if (!s3Key || s3Key === '') {
        console.error("Could not extract S3 key from video URI:", videoUri);
        return videoUri;
      }

      // Validate the key format
      if (!s3Key.match(/\.(mp4|mov|avi|wmv|flv|webm|mkv)$/i)) {
        console.warn("S3 key doesn't appear to have a valid video extension:", s3Key);
      }

      console.log("Making request to backend with key:", s3Key);

      const response = await axios.get(
        "https://sayit-here.com/api/video/signed-url",
        {
          params: { key: s3Key },
          timeout: 10000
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

  // If none of the above conditions match, return as-is
  console.log("URI doesn't match any known pattern, returning as-is:", videoUri);
  return videoUri;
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


  const FullscreenVideoModal = ({ video, visible, onClose, onVideoEnd }) => {
    const [fullscreenVideoRef, setFullscreenVideoRef] = useState(null);
    const [isFullscreenLoaded, setIsFullscreenLoaded] = useState(false);
    const [fullscreenUri, setFullscreenUri] = useState(null);
    const [videoStatus, setVideoStatus] = useState({
      position: 0,
      duration: 0,
      isPlaying: false
    });

    // Prepare video URI when modal opens
    useEffect(() => {
      const prepareVideo = async () => {
        if (visible && video) {
          try {
            let uri = video.videoUri;
        
            // Get signed URL if needed
            if (uri.includes("s3.ap-south-1.amazonaws.com")) {
              uri = await getVideoSignedUrl(uri);
            }
        
            setFullscreenUri(uri);
            setIsFullscreenLoaded(false);
            setVideoStatus({ position: 0, duration: 0, isPlaying: false });
          } catch (error) {
            console.error('Error preparing fullscreen video:', error);
            Alert.alert("Video Error", "Could not load video");
            onClose();
          }
        } else {
          setFullscreenUri(null);
          setIsFullscreenLoaded(false);
          setVideoStatus({ position: 0, duration: 0, isPlaying: false });
        }
      };

      prepareVideo();
    }, [visible, video]);

    // Auto-play when video is loaded
    useEffect(() => {
      if (isFullscreenLoaded && fullscreenVideoRef) {
        setTimeout(() => {
          fullscreenVideoRef.playAsync().catch(console.error);
        }, 300);
      }  
    }, [isFullscreenLoaded, fullscreenVideoRef]);

    // Format time helper
    const formatTime = (seconds) => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (!visible || !video || !fullscreenUri) return null;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <View style={ChatPageStyles.fullscreenContainer}>
          <StatusBar hidden />
  
          {/* Close button */}
          <TouchableOpacity
            style={ChatPageStyles.fullscreenCloseButton}
            onPress={onClose}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>

          {/* Fullscreen video */}
          <Video
            ref={setFullscreenVideoRef}
            source={{ 
              uri: fullscreenUri,
              headers: fullscreenUri.includes('amazonaws.com') ? {
                 'Cache-Control': 'no-cache'
              } : undefined
            }}
            style={ChatPageStyles.fullscreenVideoPlayer}
            resizeMode="contain"
            shouldPlay={false} // Don't auto-play, wait for onLoad
            isLooping={false}
            useNativeControls={false} // We'll create custom controls
            progressUpdateIntervalMillis={1000} // Update every second
            onPlaybackStatusUpdate={(status) => {
              if (status.error) {
                console.error('Fullscreen video error:', status.error);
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
              console.log('Fullscreen video loaded:', status);
              setIsFullscreenLoaded(true);
              if (status.durationMillis) {
                setVideoStatus(prev => ({
                  ...prev,
                  duration: Math.floor(status.durationMillis / 1000),
                  durationMillis: status.durationMillis
                }));
              }
            }}
            onError={(error) => {
              console.error('Fullscreen video error:', error);
              Alert.alert("Video Error", "Could not load video in fullscreen mode");
              onClose();
            }}
          />

          {/* Loading indicator */}
          {!isFullscreenLoaded && (
            <View style={[ChatPageStyles.fullscreenVideoPlayer, {
              position: 'absolute',
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: 'rgba(0,0,0,0.8)'
            }]}>
              <ActivityIndicator size="large" color="white" />
              <Text style={{ color: 'white', marginTop: 10 }}>Loading video...</Text>
            </View>
          )}

          {/* Custom video controls */}
          {isFullscreenLoaded && (
            <View style={ChatPageStyles.fullscreenControls}>
              {/* Play/Pause button */}
              <TouchableOpacity
                style={ChatPageStyles.fullscreenPlayButton}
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

              {/* Progress bar */}
              <View style={ChatPageStyles.progressContainer}>
                <View style={ChatPageStyles.progressBarBackground}>
                  <View 
                    style={[
                      ChatPageStyles.progressBarFill,
                      { 
                        width: videoStatus.duration > 0 
                          ? `${(videoStatus.position / videoStatus.duration) * 100}%` 
                          : '0%'
                      }
                    ]} 
                  />
                </View>
              </View>

              {/* Time display */}
              <Text style={ChatPageStyles.timeDisplay}>
                {formatTime(videoStatus.position)} / {formatTime(videoStatus.duration)}
              </Text>
            </View>
          )}
        </View>
      </Modal>
    );
  };

  const openFullscreenVideo = (videoItem) => {
    // Pause any currently playing video in chat
    if (currentlyPlayingId) {
      pauseVideo(currentlyPlayingId);
    }
  
    setFullscreenVideo(videoItem);
    setIsFullscreenVisible(true);
  };

  const closeFullscreenVideo = () => {
    setIsFullscreenVisible(false);
    // Small delay to ensure modal closes before clearing video
    setTimeout(() => {
      setFullscreenVideo(null);
    }, 300);
  };

  const handleVideoEnd = () => {
    // Auto close when video ends
    closeFullscreenVideo();
  };


  // Render message item
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === "me";

    if (item.type === "video") {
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
              source={item.profilePic || require("./assets/video.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}

          <View style={ChatPageStyles.videoMessageWrapper}>
            {/* Video container with fixed dimensions */}
            <TouchableOpacity
              onPress={() => {
                if (item.uploadStatus === "uploading") {
                  Alert.alert(
                    "Processing",
                    "Video is still being processed. Please wait."
                  );
                  return;
                }
                // Always open fullscreen on tap
                openFullscreenVideo(item);
              }}
              activeOpacity={0.9}
              style={ChatPageStyles.videoContainer}
            >
              {/* Static image instead of video thumbnail */}
              <Image
                source={require("./assets/chat_icon.png")} // Update this path to your image
                style={[
                  ChatPageStyles.videoThumbnail,
                  item.uploadStatus === "uploading" && { opacity: 0.7 },
                ]}
                resizeMode="cover"
              />

              {/* Upload status overlay */}
              {item.uploadStatus === "uploading" && (
                <View style={ChatPageStyles.uploadingOverlay}>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={ChatPageStyles.uploadingText}>
                    Processing...
                  </Text>
                </View>
              )}

              {/* Play button overlay - Always visible when not uploading */}
              {item.uploadStatus !== "uploading" && (
                <View style={ChatPageStyles.videoOverlay}>
                  <TouchableOpacity
                    style={ChatPageStyles.playButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      openFullscreenVideo(item);
                    }}
                  >
                    <Ionicons name="play" size={30} color="white" />
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>

            {/* Message timestamp outside the video container - similar to audio */}
            <Text
              style={[
                ChatPageStyles.videoMessageTime,
                isUserMessage
                  ? ChatPageStyles.userMessageTime
                  : ChatPageStyles.otherMessageTime,
              ]}
            >
              {item.timestamp}
            </Text>
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/video.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}
        </View>
      );
    } if (item.type === "audio") {
      const currentProgress = audioProgress[item.id] || 0;
      const currentTime = audioCurrentTime[item.id] || "0:00";
      const isThisAudioPlaying = currentlyPlayingId === item.id && isPlaying;

      // Audio message
      return (
        <View
          style={[
            ChatPageStyles.messageContainer,
            isUserMessage
              ? [ChatPageStyles.userMessageContainer, { maxWidth: '75%' }]
              : [ChatPageStyles.otherMessageContainer, { maxWidth: '75%' }],
          ]}
        >
          {!isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/mic_clean.png")}
              style={ChatPageStyles.chatAvatar}
            />
          )}

          <View style={ChatPageStyles.audioMessageWrapper}>
            <View
              style={[
                ChatPageStyles.audioMessageBubble,
                isUserMessage
                  ? ChatPageStyles.userBubble
                  : ChatPageStyles.otherBubble,
              ]}
            >
              <View style={ChatPageStyles.audioPlayer}>
                {/* Centered Play/Pause Button */}
                <TouchableOpacity
                  style={[
                    ChatPageStyles.audioPlayButton,
                    {
                      backgroundColor: isUserMessage ? '#a6abec75' : '#00FF00', // Red for user, Green for other
                    }
                  ]}
                  onPress={async () => {
                    console.log("🎵 [AUDIO_PLAY] Audio play button pressed for:", item.id);
      
                    try {
                      // Get signed URL for S3 files if needed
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
                      marginLeft: isThisAudioPlaying ? 0 : 2, // Slight adjustment for play icon centering
                    }}
                    color={isUserMessage ? "#4A6CF7" : "#4A6CF7"}
                  />
                </TouchableOpacity>
    
                {/* Fixed Progress bar and time container */}
                  <View style={ChatPageStyles.progressAndTimeContainer}>
                    {/* Progress bar with proper spacing */}
                    <View style={ChatPageStyles.audioProgressContainer}>
                      <View style={[
                        ChatPageStyles.audioProgressBackground,
                        {
                          backgroundColor: isUserMessage 
                            ? 'rgba(54, 50, 50, 0.3)' 
                            : 'rgba(0, 0, 0, 0.2)',
                        }
                      ]}>
                        <View 
                          style={[
                            ChatPageStyles.audioProgressFill,
                            { 
                              width: `${currentProgress}%`,
                              backgroundColor: isUserMessage ? "#4f5982ff" : "#4A6CF7",
                            }
                          ]} 
                        />
                      </View>
                    </View>

                    {/* Time display container - compact layout */}
                    <View style={ChatPageStyles.timeDisplayContainer}>
                      {/* Current time - only show when playing */}
                      {(isThisAudioPlaying || (currentlyPlayingId === item.id && currentTime !== "0:00")) && (
                        <Text
                          style={[
                            ChatPageStyles.audioCurrentTimeDisplay,
                            isUserMessage
                              ? ChatPageStyles.userText
                              : ChatPageStyles.otherText,
                          ]}                
                        >
                          {currentTime}
                        </Text>
                      )}
      
                      {/* Separator - only show when current time is visible */}
                      {(isThisAudioPlaying || (currentlyPlayingId === item.id && currentTime !== "0:00")) && (
                        <Text
                          style={[
                            ChatPageStyles.timeSeparator,
                            isUserMessage
                              ? ChatPageStyles.userText
                              : ChatPageStyles.otherText,
                          ]}
                        >
                          /
                        </Text>
                      )}

                      {/* Total duration - always visible */}
                      <Text
                        style={[
                          ChatPageStyles.audioTimeDisplay,
                          isUserMessage
                            ? ChatPageStyles.userText
                            : ChatPageStyles.otherText,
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
                ChatPageStyles.audioMessageTime,
                isUserMessage
                  ? ChatPageStyles.userMessageTime
                  : ChatPageStyles.otherMessageTime,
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
    }  else {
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
              source={item.profilePic || require("./assets/chat_icon.png")}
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
              source={item.profilePic || require("./assets/chat_icon.png")}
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
      onPress={async () => {
      if (isListening && !showNavigationModal && !showAudioConfirmationModal) {
      // Show navigation confirmation instead of direct back
      setPendingNavigation('back');
      showNavigationConfirmation();
      return;
      }

      // Normal back navigation if not recording
      navigation.goBack();
      }}
      >
    <Ionicons name="arrow-back" size={24} color="#333" />
    </TouchableOpacity>
        <Image
          source={require("./assets/chat_icon.png")}
          style={ChatPageStyles.headerAvatar}
        />

        <View style={ChatPageStyles.headerInfo}>
          <Text style={ChatPageStyles.headerTitle}>{chatName}</Text>
          <Text style={ChatPageStyles.headerSubtitle}>
            {isListening
              ? `Recording... ${recordingStartTime ? formatDuration(recordingStartTime) : "0:00"}`
              : isUploadingAudio
              ? "Processing audio..."
              : isUploadingVideo
              ? "Processing video..."
              : networkError
              ? "Working offline"
              : ""}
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

      {/* Message list with proper bottom spacing */}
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
          contentContainerStyle={[
            ChatPageStyles.messageList,
            { paddingBottom: 140, 
              flexGrow: 1,
            }
             // Add bottom padding for mic container
          ]}
          style={{ marginBottom: 70 }}
          inverted={false}
          showsVerticalScrollIndicator={false}
          maintainVisibleContentPosition={{
            minIndexForVisible: 0,
          }}
          ListEmptyComponent={
            <View style={ChatPageStyles.emptyChatContainer}>
              <Text style={ChatPageStyles.emptyChatText}>
                Start a conversation by typing or recording a message
              </Text>
            </View>
          }
          onContentSizeChange={() => {
            // Auto-scroll to bottom when content changes
            if (messages.length > 0 && flatListRef.current) {
              setTimeout(() => {
                flatListRef.current.scrollToEnd({ animated: true });
              }, 150);
            }
          }}
          onLayout={() => {
            // Auto-scroll to bottom when component mounts
            if (messages.length > 0 && flatListRef.current) {
              setTimeout(() => {
                flatListRef.current.scrollToEnd({ animated: false });
              }, 300);
          }
          }}
        />
      </LinearGradient>

      {/* New bottom container for mic button */}
      <View style={ChatPageStyles.bottomContainer}>
        <View style={ChatPageStyles.micContainer}>
          <TouchableOpacity
            style={[
              ChatPageStyles.micButtonAnimated,
              isListening && ChatPageStyles.micButtonPulse,
              (isUploadingAudio || isPreparingRecording || isStoppingRecording) &&
                ChatPageStyles.disabledButton,
            ]}
            onPress={handleRecordingToggleWithPreview}
            disabled={
              isUploadingAudio ||
              isPreparingRecording ||
              isStoppingRecording ||
              !hasPermission
            }
          >
            {isPreparingRecording || isStoppingRecording || isUploadingAudio ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons
                name={isListening ? "stop" : "mic"}
                size={36}
                color="#fff"
              />
            )}
          </TouchableOpacity>
        </View>
      </View>
      
{/* Navigation Confirmation Modal */}
<Modal
  animationType="fade"
  transparent={true}
  visible={showNavigationModal}
  onRequestClose={() => setShowNavigationModal(false)}
>
  <View style={ChatPageStyles.modalOverlay}>
    <View style={ChatPageStyles.navigationModalContainer}>
      <LinearGradient
        colors={["#fff0f0", "#ffe6e6"]}
        style={ChatPageStyles.navigationModalContent}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={ChatPageStyles.warningIconContainer}>
          <Ionicons name="warning-outline" size={50} color="#FF6B6B" />
        </View>
        
        <Text style={ChatPageStyles.navigationModalTitle}>
          Do you want to cancel the recording?
        </Text>

        <View style={ChatPageStyles.navigationModalButtonContainer}>
          <TouchableOpacity
            style={[ChatPageStyles.navigationModalButton, ChatPageStyles.navigationNoButton]}
            onPress={handleNavigationConfirmNo}
            activeOpacity={0.8}
          >
            <Text style={ChatPageStyles.navigationNoButtonText}>No, Continue</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[ChatPageStyles.navigationModalButton, ChatPageStyles.navigationYesButton]}
            onPress={handleNavigationConfirmYes}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["#FF6B6B", "#FF5252"]}
              style={ChatPageStyles.navigationYesButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={ChatPageStyles.navigationYesButtonText}>Yes, Cancel</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  </View>
</Modal>


{/* Audio Confirmation Modal with Preview */}
<Modal
  animationType="fade"
  transparent={true}
  visible={showAudioConfirmationModal}
  onRequestClose={() => setShowAudioConfirmationModal(false)}
>
  <View style={ChatPageStyles.modalOverlay}>
    <View style={ChatPageStyles.modalContainer}>
      <LinearGradient
        colors={["#f0f8ff", "#e6f3ff"]}
        style={ChatPageStyles.modalContent}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={ChatPageStyles.modalTitle}>Recording Complete!</Text>
  
        {/* Audio Preview Section */}
        {recordingResult && (
          <View style={ChatPageStyles.audioPreviewSection}>
            {/* Main Audio Controls Row */}
            <View style={ChatPageStyles.audioControlsRow}>
              {/* Play/Pause Button */}
              <TouchableOpacity
                style={[ChatPageStyles.primaryAudioButton, isPreviewPlaying && ChatPageStyles.primaryAudioButtonPlaying]}
                onPress={togglePreviewPlayback}
                disabled={isPreviewLoading}
                activeOpacity={0.7}
              >
                <Ionicons 
                  name={isPreviewLoading ? "hourglass-outline" : (isPreviewPlaying ? "pause" : "play")} 
                  size={28} 
                  color="#fff" 
                />
              </TouchableOpacity>

              {/* Progress Section */}
              <View style={ChatPageStyles.progressSection}>
                {/* Time Display Row - Above Progress Bar */}
                <View style={ChatPageStyles.timeRow}>
                  <Text style={ChatPageStyles.currentTimeText}>
                    {formatPreviewPlaybackTime(previewPlaybackPosition)}
                  </Text>
                  <Text style={ChatPageStyles.totalTimeText}>
                    {formatPreviewPlaybackTime(previewPlaybackDuration)}
                  </Text>
                </View>

                {/* Progress Bar */}
                <View style={ChatPageStyles.progressBarContainer}>
                  <TouchableOpacity
                    style={ChatPageStyles.progressBarTouchArea}
                    onPress={handlePreviewProgressBarPress}
                    activeOpacity={1}
                  >
                    <View style={ChatPageStyles.progressBarTrack}>
                      {/* Progress Fill */}
                      <View 
                        style={[
                          ChatPageStyles.progressBarFill, 
                          { 
                            width: previewPlaybackDuration > 0 
                              ? `${(previewPlaybackPosition / previewPlaybackDuration) * 100}%` 
                              : '0%' 
                          }
                        ]} 
                      />
            
                      {/* Progress Thumb */}
                      <View 
                        style={[
                          ChatPageStyles.progressThumb,
                          {
                            left: previewPlaybackDuration > 0 
                              ? `${(previewPlaybackPosition / previewPlaybackDuration) * 100}%` 
                              : '0%',
                            transform: [{ translateX: -8 }]
                          }
                        ]}
                      >
                        <View style={ChatPageStyles.thumbInner} />
                      </View>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
  
        <View style={ChatPageStyles.modalButtonContainer}>
          <TouchableOpacity
            style={[ChatPageStyles.modalButton, ChatPageStyles.cancelButton]}
            onPress={handleCancelRecording}
            activeOpacity={0.8}
          >
            <Text style={ChatPageStyles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
    
          <TouchableOpacity
            style={[ChatPageStyles.modalButton, ChatPageStyles.sendButton]}
            onPress={handleSendRecording}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["#4CAF50", "#45a049"]}
              style={ChatPageStyles.sendButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={ChatPageStyles.sendButtonText}>Send</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  </View>
</Modal>

      {/* Rest of your modals and overlays remain the same */}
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
      {isListening && (
        <View style={ChatPageStyles.recordingOverlay}>
          <View style={ChatPageStyles.recordingContainer}>
            <View style={ChatPageStyles.recordingIndicator}>
              <Text style={ChatPageStyles.recordingText}>
                Recording... {currentRecordingTime}
              </Text>
            </View>
    
            <TouchableOpacity
              style={[
                ChatPageStyles.stopRecordingButton,
                (isStoppingRecording || isPreparingRecording) && ChatPageStyles.disabledButton
              ]}
              
              onPress={async () => {
              console.log("🛑 [OVERLAY] Stop recording button pressed");
  
              if (isStoppingRecording || isPreparingRecording) {
              console.log("⚠️ [OVERLAY] Recording operation in progress, ignoring");
              return;
              }

              try {
              const result = await handleRecordingToggle();
    
              if (result && result.path) {
              console.log("📋 [OVERLAY] Recording completed, showing preview modal");
      
              // Show confirmation modal with preview
              setRecordingResult(result);
              setShowAudioConfirmationModal(true);
      
                // Load audio for preview when modal opens
              await loadAudioForPreview(result.path,result.durationMs);
    }
  } catch (error) {
    console.error("Error stopping recording:", error);
    Alert.alert("Recording Error", "Failed to stop recording. Please try again.");
  }
}}
              disabled={isStoppingRecording || isPreparingRecording}
            >
              {isStoppingRecording ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="stop-circle" size={48} color="#FF0000" />
              )}
            </TouchableOpacity>
    
            <Text style={ChatPageStyles.recordingHint}>
              {isStoppingRecording ? "Stopping..." : "Tap to stop recording"}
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
    marginTop: RFValue(7), // 10 × 0.65
    fontSize: RFValue(10), // 16 × 0.65
    color: '#555',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: RFValue(8), // 12 × 0.65
    paddingHorizontal: RFValue(10), // 15 × 0.65
    borderBottomWidth: RFValue(1),
    borderBottomColor: '#e0e0e0',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: RFValue(1) }, // 2 × 0.65
    shadowOpacity: 0.1,
    shadowRadius: RFValue(1), // 2 × 0.65
  },
  backButton: {
    padding: RFValue(3), // 5 × 0.65
  },
  headerAvatar: {
    width: RFValue(33), // 50 × 0.65
    height: RFValue(33), // 50 × 0.65
    borderRadius: RFValue(10), // 15 × 0.65
    marginLeft: RFValue(3), // 5 × 0.65
  },
  headerInfo: {
    marginLeft: RFValue(7), // 10 × 0.65
    flex: 1,
  },
  headerTitle: {
    fontSize: RFValue(13), // 20 × 0.65
    fontWeight: 'bold',
    color: '#333',
    paddingTop: RFValue(7) // 10 × 0.65
  },
  headerSubtitle: {
    fontSize: RFValue(9), // 14 × 0.65
    color: '#666',
  },
  errorBanner: {
    backgroundColor: '#FF6B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: RFValue(5), // 8 × 0.65
    paddingHorizontal: RFValue(10), // 15 × 0.65
  },
  errorText: {
    color: '#fff',
    fontSize: RFValue(9), // 14 × 0.65
    marginLeft: RFValue(3), // 5 × 0.65
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: RFValue(65), // 100 × 0.65
  },
  emptyChatText: {
    color: '#888',
    fontSize: RFValue(10), // 16 × 0.65
    textAlign: 'center',
    maxWidth: '80%',
  },
  messageContainer: {
    flexDirection: 'row',
    marginVertical: RFValue(3), // 5 × 0.65
    maxWidth: '90%',
  },
  userMessageContainer: {
    alignSelf: 'flex-end',
    marginLeft: RFValue(33), // 50 × 0.65
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
    marginRight: RFValue(33), // 50 × 0.65
  },
  chatAvatar: {
    width: RFValue(20), // 30 × 0.65
    height: RFValue(20), // 30 × 0.65
    borderRadius: RFValue(10), // 15 × 0.65
    marginRight: RFValue(3), // 5 × 0.65
  },
  messageBubble: {
    borderRadius: RFValue(12), // 18 × 0.65
    paddingHorizontal: RFValue(8), // 12 × 0.65
    paddingVertical: RFValue(5), // 8 × 0.65
    maxWidth: '100%',
  },
  audioMessageBubble: {
    borderRadius: RFValue(12), // 18 × 0.65
    paddingHorizontal: RFValue(8), // 12 × 0.65
    paddingVertical: RFValue(8), // 12 × 0.65
    maxWidth: '100%',
    marginBottom: RFValue(3), // 4 × 0.65
  },
  userBubble: {
    backgroundColor: '#b8a9ae2f',
    paddingBottom: RFValue(3), // 5 × 0.65
    paddingTop: RFValue(3) // 5 × 0.65
  },
  otherBubble: {
    backgroundColor: '#c9d0e1ff',
  },
  messageText: {
    fontSize: RFValue(10), // 16 × 0.65
    marginBottom: RFValue(1), // 2 × 0.65
  },
  userText: {
    color: '#333',
    fontWeight: 'bold',
  },
  otherText: {
    color: '#333',
    fontWeight: 'bold',
    fontSize: RFValue(8), // 13 × 0.65
  },
  messageTime: {
    fontSize: RFValue(8), // 12 × 0.65
    color: '#999',
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: RFValue(5), // 8 × 0.65
    paddingHorizontal: RFValue(3), // 4 × 0.65
    minHeight: RFValue(26), // 40 × 0.65
  },
  audioPlayButton: {
    width: RFValue(33), // 50 × 0.65
    height: RFValue(33), // 50 × 0.65
    borderRadius: RFValue(16), // 25 × 0.65
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: RFValue(7), // 10 × 0.65
    borderWidth: Platform.OS === 'android' ? RFValue(1) : 0,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  progressAndTimeContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: RFValue(13), // 20 × 0.65
  },
  audioDuration: {
    fontSize: RFValue(9), // 14 × 0.65
    marginLeft: RFValue(3), // 5 × 0.65
  },
  textInput: {
    flex: 1,
    borderWidth: RFValue(1),
    borderColor: '#e0e0e0',
    borderRadius: RFValue(13), // 20 × 0.65
    paddingHorizontal: RFValue(10), // 15 × 0.65
    paddingVertical: RFValue(5), // 8 × 0.65
    maxHeight: RFValue(65), // 100 × 0.65
    fontSize: RFValue(10), // 16 × 0.65
    backgroundColor: '#f8f8f8',
  },
  sendButton: {
    backgroundColor: '#0084FF',
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: RFValue(5), // 8 × 0.65
  },
  micButtonSmall: {
    backgroundColor: '#0084FF',
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: RFValue(5), // 8 × 0.65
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
    borderRadius: RFValue(8), // 12 × 0.65
    padding: RFValue(13), // 20 × 0.65
    width: '80%',
    alignItems: 'center',
  },
  recordingText: {
    fontSize: RFValue(12), // 18 × 0.65
    fontWeight: 'bold',
    marginBottom: RFValue(13), // 20 × 0.65
    color: '#333',
  },
  stopRecordingButton: {
    marginVertical: RFValue(7), // 10 × 0.65
  },
  recordingHint: {
    fontSize: RFValue(9), // 14 × 0.65
    color: '#666',
    marginTop: RFValue(7), // 10 × 0.65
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
    borderRadius: RFValue(8), // 12 × 0.65
    padding: RFValue(13), // 20 × 0.65
    alignItems: 'center',
  },
  processingText: {
    fontSize: RFValue(10), // 16 × 0.65
    marginTop: RFValue(7), // 10 × 0.65
    color: '#333',
  },
  videoMessageWrapper: {
    flex: 1,
    maxWidth: '100%',
  },
  videoMessageBubble: {
    borderRadius: RFValue(13), // 20 × 0.65
    padding: RFValue(10), // 15 × 0.65
    marginVertical: RFValue(3), // 4 × 0.65
    maxWidth: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1) }, // 2 × 0.65
    shadowOpacity: 0.1,
    shadowRadius: RFValue(7), // 10 × 0.65
    elevation: 3,
  },
  videoContainer: {
    position: 'relative',
    width: RFValue(130), // 200 × 0.65
    height: RFValue(182), // 280 × 0.65
    borderRadius: RFValue(8), // 12 × 0.65
    marginVertical: RFValue(3), // 5 × 0.65
    overflow: 'hidden',
    backgroundColor: '#000',
    alignSelf: 'flex-start',
  },
  videoPlayer: {
    width: RFValue(130), // 200 × 0.65
    height: RFValue(182), // 280 × 0.65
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
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  videoMessageTime: {
    fontSize: RFValue(8), // 12 × 0.65
    color: '#999',
    marginTop: RFValue(3), // 4 × 0.65
    marginLeft: RFValue(1), // 2 × 0.65
  },
  playPauseButton: {
    width: RFValue(33), // 50 × 0.65
    height: RFValue(33), // 50 × 0.65
    borderRadius: RFValue(16), // 25 × 0.65
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoDuration: {
    fontSize: RFValue(8), // 12 × 0.65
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
    borderRadius: RFValue(8), // 12 × 0.65
  },
  uploadingText: {
    color: 'white',
    fontSize: RFValue(8), // 12 × 0.65
    marginTop: RFValue(3), // 5 × 0.65
    fontWeight: '500',
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenCloseButton: {
    position: 'absolute',
    top: RFValue(33), // 50 × 0.65
    right: RFValue(13), // 20 × 0.65
    zIndex: 1000,
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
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
    bottom: RFValue(39), // 60 × 0.65
    left: RFValue(13), // 20 × 0.65
    right: RFValue(13), // 20 × 0.65
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fullscreenVideoDuration: {
    color: 'white',
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: '500',
  },
  fullscreenVideoTime: {
    color: 'white',
    fontSize: RFValue(9), // 14 × 0.65
  },
  videoButtonSmall: {
    backgroundColor: '#4682B4',
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: RFValue(5), // 8 × 0.65
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: RFValue(13), // 20 × 0.65
  },
  recordingDot: {
    width: RFValue(5), // 8 × 0.65
    height: RFValue(5), // 8 × 0.65
    borderRadius: RFValue(3), // 4 × 0.65
    marginRight: RFValue(5), // 8 × 0.65
  },
  playButton: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: RFValue(23), // 35 × 0.65
    width: RFValue(46), // 70 × 0.65
    height: RFValue(46), // 70 × 0.65
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: RFValue(1) }, // 2 × 0.65
    shadowOpacity: 0.25,
    shadowRadius: RFValue(2.5), // 3.84 × 0.65
    elevation: 5,
  },
  fullscreenControls: {
    position: 'absolute',
    bottom: RFValue(20), // 30 × 0.65
    left: RFValue(13), // 20 × 0.65
    right: RFValue(13), // 20 × 0.65
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: RFValue(16), // 25 × 0.65
    paddingHorizontal: RFValue(10), // 15 × 0.65
    paddingVertical: RFValue(7), // 10 × 0.65
  },
  fullscreenPlayButton: {
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: RFValue(10), // 15 × 0.65
  },
  progressContainer: {
    flex: 1,
    marginRight: RFValue(10), // 15 × 0.65
  },
  progressBarBackground: {
    height: RFValue(3), // 4 × 0.65
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: RFValue(1), // 2 × 0.65
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#16acdeff',
    borderRadius: RFValue(1), // 2 × 0.65
  },
  timeDisplay: {
    color: 'white',
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: '500',
    minWidth: RFValue(52), // 80 × 0.65
    textAlign: 'right',
  },
  videoThumbnail: {
    width: '100%',
    height: '100%',
    backgroundColor: "#000",
    borderRadius: RFValue(8), // 12 × 0.65
  },
  audioProgressContainer: {
    flex: 1,
    justifyContent: 'center',
    marginRight: RFValue(3), // 4 × 0.65
    height: RFValue(13), // 20 × 0.65
  },
  audioProgressBackground: {
    height: RFValue(4), // 6 × 0.65
    borderRadius: RFValue(3), // 5 × 0.65
    overflow: 'hidden',
  },
  audioProgressFill: {
    height: '100%',
    borderRadius: RFValue(1), // 1.5 × 0.65
    minWidth: RFValue(1),
  },
  audioTimeDisplay: {
    fontSize: RFValue(8), // 13 × 0.65
    fontWeight: '500',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  timeDisplayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: RFValue(26), // 40 × 0.65
  },
  timeSeparator: {
    fontSize: RFValue(8), // 12 × 0.65
    fontWeight: '500',
    marginHorizontal: RFValue(1), // 2 × 0.65
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  audioCurrentTimeDisplay: {
    fontSize: RFValue(8), // 13 × 0.65
    fontWeight: '500',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  audioMessageWrapper: {
    flex: 1,
  },
  audioMessageTime: {
    fontSize: RFValue(8), // 12 × 0.65
    color: '#999',
    marginTop: RFValue(1), // 2 × 0.65
  },
  userMessageTime: {
    textAlign: 'left',
    paddingLeft: RFValue(7), // 10 × 0.65
    color: '#333',
    fontSize: RFValue(8), // 12 × 0.65
    fontWeight: 'bold',
    marginRight: RFValue(1), // 2 × 0.65
  },
  otherMessageTime: {
    textAlign: 'left',
    color: '#333',
    fontSize: RFValue(8), // 12 × 0.65
    fontWeight: 'bold'
  },
  micButtonAnimated: {
    backgroundColor: "#0084FF",
    width: RFValue(52), // 80 × 0.65
    height: RFValue(52), // 80 × 0.65
    borderRadius: RFValue(26), // 40 × 0.65
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#0084FF",
    shadowOffset: { width: 0, height: RFValue(1) }, // 2 × 0.65
    shadowOpacity: 0.3,
    shadowRadius: RFValue(5), // 8 × 0.65
    elevation: 8,
  },
  micButtonPulse: {
    shadowColor: "#0084FF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: RFValue(13), // 20 × 0.65
    elevation: 15,
    transform: [{ scale: 1.1 }],
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: RFValue(46), // 70 × 0.65
    backgroundColor: 'rgba(223, 229, 234, 0.95)',
    borderTopWidth: RFValue(1),
    borderTopColor: '#1c1a1aff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: RFValue(-1) }, // -2 × 0.65
    shadowOpacity: 0.1,
    shadowRadius: RFValue(3), // 4 × 0.65
    elevation: 5,
    zIndex: 1000
  },
  micContainer: {
    position: 'absolute',
    top: RFValue(-20), // -30 × 0.65
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: RFValue(7), // 10 × 0.65
    paddingVertical: RFValue(5), // 8 × 0.65
    backgroundColor: "black",
  },
  chatContainer: {
    flex: 1,
    marginBottom: 0,
  },
  messageList: {
    paddingVertical: RFValue(10), // 15 × 0.65
    paddingHorizontal: RFValue(7), // 10 × 0.65
    paddingBottom: RFValue(78), // 120 × 0.65
    flexGrow: 1,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: width * 0.85,
    borderRadius: RFValue(13), // 20 × 0.65
    overflow: "hidden",
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(7) }, // 10 × 0.65
    shadowOpacity: 0.3,
    shadowRadius: RFValue(7), // 10 × 0.65
  },
  modalContent: {
    padding: RFValue(20), // 30 × 0.65
    alignItems: "center",
  },
  modalTitle: {
    fontSize: RFValue(13), // 20 × 0.65
    fontFamily: "fredoka",
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: RFValue(10), // 15 × 0.65
    textAlign: "center",
  },
  audioPreviewSection: {
    width: "100%",
    marginBottom: RFValue(13), // 20 × 0.65
    padding: RFValue(10), // 16 × 0.65
    alignItems: "center",
    shadowOffset: { width: 0, height: RFValue(3) }, // 4 × 0.65
    shadowOpacity: 0.1,
    shadowRadius: RFValue(5), // 8 × 0.65
    elevation: 5,
    backgroundColor: "transparent",
    borderRadius: 0,
    shadowColor: "transparent",
  },
  audioControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: RFValue(10), // 16 × 0.65
    paddingBottom: 0
  },
  primaryAudioButton: {
    width: RFValue(33), // 50 × 0.65
    height: RFValue(33), // 50 × 0.65
    borderRadius: RFValue(16), // 25 × 0.65
    backgroundColor: "#3498db",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#3498db",
    shadowOffset: { width: 0, height: RFValue(3) }, // 4 × 0.65
    shadowOpacity: 0.5,
    shadowRadius: RFValue(5), // 8 × 0.65
  },
  primaryAudioButtonPlaying: {
    backgroundColor: "#e74c3c",
    shadowColor: "#e74c3c",
  },
  progressSection: {
    flex: 1,
    justifyContent: "center",
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: RFValue(5), // 8 × 0.65
    paddingHorizontal: RFValue(3), // 4 × 0.65
  },
  currentTimeText: {
    fontSize: RFValue(9), // 14 × 0.65
    color: "#2c3e50",
    fontWeight: "600",
    fontFamily: "monospace",
    textAlign: "left",
    paddingTop: RFValue(20) // 30 × 0.65
  },
  totalTimeText: {
    fontSize: RFValue(9), // 14 × 0.65
    color: "#7f8c8d",
    fontWeight: "500",
    fontFamily: "monospace",
    textAlign: "right",
    paddingTop: RFValue(20) // 30 × 0.65
  },
  progressBarContainer: {
    width: "100%",
    alignItems: "center",
    paddingBottom: RFValue(13) // 20 × 0.65
  },
  progressBarTouchArea: {
    width: "100%",
    paddingVertical: RFValue(8), // 12 × 0.65
  },
  progressBarTrack: {
    width: "100%",
    height: RFValue(4), // 6 × 0.65
    backgroundColor: "#9ca2a3ff",
    borderRadius: RFValue(2), // 3 × 0.65
    position: "relative",
    overflow: "visible",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#3498db",
    borderRadius: RFValue(2), // 3 × 0.65
    position: "absolute",
    top: 0,
    left: 0,
  },
  progressThumb: {
    position: "absolute",
    top: RFValue(-4), // -6 × 0.65
    width: RFValue(10), // 16 × 0.65
    height: RFValue(10), // 16 × 0.65
    borderRadius: RFValue(5), // 8 × 0.65
    backgroundColor: "#3498db",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: "#3498db",
    shadowOffset: { width: 0, height: RFValue(2) }, // 3 × 0.65
    shadowOpacity: 0.4,
    shadowRadius: RFValue(4), // 6 × 0.65
  },
  thumbInner: {
    width: RFValue(5), // 8 × 0.65
    height: RFValue(5), // 8 × 0.65
    borderRadius: RFValue(3), // 4 × 0.65
    backgroundColor: "#fff",
  },
  modalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: RFValue(16), // 25 × 0.65
  },
  modalButton: {
    flex: 1,
    borderRadius: RFValue(8), // 12 × 0.65
    overflow: "hidden",
  },
  cancelButton: {
    backgroundColor: "#95a5a6",
    paddingVertical: RFValue(8), // 12 × 0.65
    paddingHorizontal: 0,
  },
  cancelButtonText: {
    color: "#fff",
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: "600",
    textAlign: "center",
  },
  sendButton: {
    borderRadius: RFValue(8), // 12 × 0.65
    overflow: "hidden",
  },
  sendButtonGradient: {
    paddingVertical: RFValue(8), // 12 × 0.65
    paddingHorizontal: RFValue(7), // 10 × 0.65
    borderRadius: RFValue(8), // 12 × 0.65
  },
  sendButtonText: {
    color: "#fff",
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: "600",
    textAlign: "center",
  },
  // Navigation Modal Styles
  navigationModalContainer: {
    width: width * 0.85,
    borderRadius: RFValue(13), // 20 × 0.65
    overflow: "hidden",
    elevation: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(8) }, // 12 × 0.65
    shadowOpacity: 0.4,
    shadowRadius: RFValue(10), // 15 × 0.65
  },
  navigationModalContent: {
    padding: RFValue(20), // 30 × 0.65
    alignItems: "center",
  },
  warningIconContainer: {
    marginBottom: RFValue(13), // 20 × 0.65
    padding: RFValue(10), // 15 × 0.65
    borderRadius: RFValue(33), // 50 × 0.65
    backgroundColor: "rgba(255, 107, 107, 0.1)",
  },
  navigationModalTitle: {
    fontSize: RFValue(12), // 18 × 0.65
    fontFamily: "fredoka",
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: RFValue(10), // 15 × 0.65
    textAlign: "center",
  },
  navigationModalMessage: {
    fontSize: RFValue(9), // 14 × 0.65
    color: "#555",
    textAlign: "center",
    marginBottom: RFValue(16), // 25 × 0.65
    lineHeight: RFValue(13), // 20 × 0.65
    fontWeight: "400",
  },
  navigationModalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: RFValue(10), // 15 × 0.65
  },
  navigationModalButton: {
    flex: 1,
    borderRadius: RFValue(8), // 12 × 0.65
    overflow: "hidden",
  },
  navigationNoButton: {
    backgroundColor: "#95a5a6",
    paddingVertical: RFValue(9), // 14 × 0.65
    paddingHorizontal: 0,
  },
  navigationNoButtonText: {
    color: "#fff",
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: "600",
    textAlign: "center",
  },
  navigationYesButton: {
    borderRadius: RFValue(8), // 12 × 0.65
    overflow: "hidden",
  },
  navigationYesButtonGradient: {
    paddingVertical: RFValue(9), // 14 × 0.65
    paddingHorizontal: RFValue(7), // 10 × 0.65
    borderRadius: RFValue(8), // 12 × 0.65
  },
  navigationYesButtonText: {
    color: "#fff",
    fontSize: RFValue(9), // 14 × 0.65
    fontWeight: "600",
    textAlign: "center",
  }, 

})

export default ChatPage;