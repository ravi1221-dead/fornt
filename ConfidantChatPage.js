<<<<<<< HEAD
import React, { useState, useEffect, useRef } from "react";
=======
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
>>>>>>> 78d3292 (recreated entire video component)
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
import { Video } from "expo-av";
import { Modal, StatusBar } from "react-native";
import { webSocketManager } from "./WebSocketManager";
import { TokenManager } from "./TokenManager";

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
  const [isProcessingNewVideo, setIsProcessingNewVideo] = useState(false);
  const [activeVideoPlaying, setActiveVideoPlaying] = useState(null);

  // Refs
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const networkRetryTimerRef = useRef(null);
  const flatListRef = useRef(null);
  const videoRefs = useRef({});
<<<<<<< HEAD
=======
  const processedVideos = useRef(new Set());
  const activeSessionsRef = useRef(new Set());
  const pendingUpdatesRef = useRef({});
>>>>>>> 78d3292 (recreated entire video component)

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      console.log("[CLEANUP] Unmounting ConfidantChatPage");
      isMountedRef.current = false;

<<<<<<< HEAD
=======
      // Clear all sessions
      activeSessionsRef.current.clear();

>>>>>>> 78d3292 (recreated entire video component)
      // Clean up audio
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(console.error);
      }

      // Clean up network timer
      if (networkRetryTimerRef.current) {
        clearInterval(networkRetryTimerRef.current);
      }

      // Clean up all video refs
      Object.values(videoRefs.current).forEach((ref) => {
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

  //useEffect to handle proper scrolling after messages update
  useEffect(() => {
    // Scroll to bottom when messages change and component is mounted
    if (messages.length > 0 && !isLoading && !isProcessingNewVideo) {
      setTimeout(() => {
        scrollToBottom(true);
      }, 200);
    }
  }, [messages.length, isProcessingNewVideo]); 
  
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
    if (isNewVideo && initialVideoUri) {
      console.log("[NEW_VIDEO] Processing new video:", {
        uri: initialVideoUri,
        duration: initialVideoDuration,
        messageId: route.params?.videoMessageId,
      });

      // Add a small delay to ensure component is fully mounted
      const timer = setTimeout(() => {
        addNewVideoMessage();
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [isNewVideo, initialVideoUri, route.params?.videoMessageId]);
  // WebSocket connection and real-time message handling
  useEffect(() => {
    const initializeWebSocket = async () => {
      try {
        // Set current chat ID to filter notifications
        webSocketManager.setCurrentChatId(chatId);

        // Register callback for chat page updates
        webSocketManager.registerMessageCallback(
          "chatpage",
          (data, callbackId) => {
            console.log("📨 Real-time message received in chat page:", data);

            if (data.type === "new_message" && data.chatId === chatId) {
              const isIncomingMessage = data.senderId !== userId;

<<<<<<< HEAD
              // Only process incoming messages in the chat page
              // (outgoing messages are handled by the send functions directly)
              if (isIncomingMessage) {
                console.log(
                  `📨 Incoming message in active chat from ${data.senderId}`
                );

                const newMessage = {
                  id: data.messageId || `msg-${Date.now()}`,
                  sender: "other", // Always "other" since it's incoming
                  type: data.messageType || "text",
                  text: data.messageContent || "",
                  audioUri: data.messageType === "audio" ? data.mediaUrl : null,
                  videoUri: data.messageType === "video" ? data.mediaUrl : null,
                  audioDuration:
                    data.messageType === "audio"
                      ? data.duration || "0:00"
                      : null,
                  videoDuration:
                    data.messageType === "video"
                      ? data.duration || "0:00"
                      : null,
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
                  uploadStatus: "completed",
                };

                // Add message to chat with duplicate prevention
                setMessages((prevMessages) => {
                  const exists = prevMessages.some(
                    (msg) => msg.id === newMessage.id
                  );
                  if (!exists) {
                    console.log(
                      "✅ Adding new real-time message:",
                      newMessage.id
                    );
                    const updatedMessages = [...prevMessages, newMessage];

                    // Auto-scroll to bottom for new messages
                    setTimeout(() => {
                      if (flatListRef.current) {
                        flatListRef.current.scrollToEnd({ animated: true });
                      }
                    }, 100);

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
=======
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
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
            }
          }
        );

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
          timestamp: new Date().toISOString(),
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
      webSocketManager.unregisterMessageCallback("chatpage");

      // Leave chat room before unmounting
      if (webSocketManager.isSocketConnected()) {
        webSocketManager.sendMessage({
          type: "leave_chat",
          chatId: chatId,
          userId: userId,
          timestamp: new Date().toISOString(),
        });
      }

      // Clear current chat ID
      webSocketManager.setCurrentChatId(null);
    };
  }, [chatId, userId, recipientId]);

  useEffect(() => {
    if (messages.length > 0) {
      console.log("[VIDEO_DEBUG] Current messages:", messages.length);
      messages.forEach((msg) => {
        if (msg.type === "video") {
          debugVideoMessage(msg);
        }
      });
    }
  }, [messages]);

<<<<<<< HEAD
<<<<<<< HEAD
  // Add new video message to chat
  const addNewVideoMessage = async () => {
    try {
      console.log("[NEW_VIDEO] Starting to add new video message");
=======
=======
>>>>>>> dfb2406 (optimization in video uploading)
  // Add new video message to chat  
  const addNewVideoMessage = useCallback(async () => {
    if (!initialVideoUri) return;

    const messageId = route.params?.videoMessageId || `video-msg-${Date.now()}`;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    // IMMEDIATE UI UPDATE - Show video with local URI right away
    const immediateMessage = {
      id: messageId,
      sender: "me",
      type: "video",
      videoUri: initialVideoUri, // Use local URI for immediate playback
      videoDuration: initialVideoDuration,
      timestamp: timestamp,
      userId: userId,
      uploadStatus: 'local', // New status: locally available
      isLocal: true, // Flag to track local vs cloud
      profilePic: require("./assets/video_icon.png")
    };

    console.log('[IMMEDIATE] Adding video to UI instantly:', messageId);

    // Add to UI STATE IMMEDIATELY - MERGE with existing messages
    setMessages(prevMessages => {
      const exists = prevMessages.some(msg => msg.id === messageId);
      if (exists) {
        return prevMessages.map(msg => 
          msg.id === messageId ? { ...msg, ...immediateMessage } : msg
        );
      }

      const updated = [...prevMessages, immediateMessage];
      console.log(`[IMMEDIATE] New message count: ${updated.length}`);

      // Immediate scroll
      setTimeout(() => {
        if (flatListRef.current && isMountedRef.current) {
          flatListRef.current.scrollToEnd({ animated: true });
        }
      }, 100);

      return updated;
    });

    // STEP 2: Background processing (don't await this)
    processVideoInBackground(messageId, initialVideoUri);

    // STEP 3: Clear navigation params immediately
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

  // Background processing function - runs independently
  const processVideoInBackground = async (messageId, localVideoUri) => {
    try {
<<<<<<< HEAD
      console.log('[NEW_VIDEO] Starting to add new video message');
<<<<<<< HEAD
>>>>>>> dfb2406 (optimization in video uploading)
=======
>>>>>>> dfb2406 (optimization in video uploading)
=======
      console.log('[BACKGROUND] Starting video processing for:', messageId);
>>>>>>> 78d3292 (recreated entire video component)

      const hasActiveSession = activeSessionsRef.current.has(messageId);
      console.log('[BACKGROUND] Session check (SYNC):', {
        messageId,
        hasActiveSession,
        allActiveSessions: Array.from(activeSessionsRef.current)
      });
<<<<<<< HEAD

<<<<<<< HEAD
      const messageId =
        route.params?.videoMessageId || `video-msg-${Date.now()}`;
=======
      const messageId = route.params?.videoMessageId || `video-msg-${Date.now()}`;

      // Create message with local URI and show it IMMEDIATELY
<<<<<<< HEAD
>>>>>>> dfb2406 (optimization in video uploading)
=======
>>>>>>> dfb2406 (optimization in video uploading)
      const newMessage = {
        id: messageId,
        sender: "me",
        type: "video",
        videoUri: initialVideoUri, // Keep local URI for immediate display
        videoDuration: initialVideoDuration,
        timestamp: timestamp,
        userId: userId,
<<<<<<< HEAD
<<<<<<< HEAD
        uploadStatus: "uploading", // Add upload status
=======
        uploadStatus: 'uploading' // Start with uploading status
>>>>>>> dfb2406 (optimization in video uploading)
=======
        uploadStatus: 'uploading' // Start with uploading status
>>>>>>> dfb2406 (optimization in video uploading)
      };

      console.log("[NEW_VIDEO] Created message object:", newMessage);

<<<<<<< HEAD
<<<<<<< HEAD
      // FIX 3A: Add message to UI immediately for better UX
      setMessages((prevMessages) => {
        const updatedMessages = [...prevMessages, newMessage];
        console.log(
          "[NEW_VIDEO] Added message to UI, total messages:",
          updatedMessages.length
        );
=======
=======
>>>>>>> dfb2406 (optimization in video uploading)
      // Add message to UI state FIRST for instant display
      setMessages(prevMessages => {
        // Check for duplicates
        const exists = prevMessages.some(msg => msg.id === messageId);
        if (exists) {
          console.log('[NEW_VIDEO] Message already exists, updating existing');
          return prevMessages.map(msg => 
            msg.id === messageId 
              ? { ...msg, ...newMessage }
              : msg
          );
        }
  
        const updatedMessages = [...prevMessages, newMessage];
        console.log('[NEW_VIDEO] Message added to UI, total messages:', updatedMessages.length);
    
        // Force scroll to bottom immediately
        setTimeout(() => {
          if (flatListRef.current && isMountedRef.current) {
            flatListRef.current.scrollToEnd({ animated: true });
          }
        }, 50);
  
<<<<<<< HEAD
>>>>>>> dfb2406 (optimization in video uploading)
=======
>>>>>>> dfb2406 (optimization in video uploading)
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
          console.log("[NEW_VIDEO] Starting S3 upload");
          setIsUploadingVideo(true);
<<<<<<< HEAD
<<<<<<< HEAD

          const s3Url = await uploadVideoToS3(initialVideoUri);
          console.log("[NEW_VIDEO] S3 upload completed:", s3Url);

          // Update the message with S3 URL and upload status
          if (isMountedRef.current) {
            setMessages((prevMessages) =>
              prevMessages.map((msg) =>
                msg.id === messageId
                  ? { ...msg, videoUri: s3Url, uploadStatus: "completed" }
=======
=======
>>>>>>> dfb2406 (optimization in video uploading)
    
          const s3Url = await uploadVideoToS3(initialVideoUri);
          console.log('[NEW_VIDEO] S3 upload completed:', s3Url);

          // Update the existing message with S3 URL and mark as ready to play
          if (isMountedRef.current) {
            setMessages(prevMessages => {
              const updatedMessages = prevMessages.map(msg => {
                if (msg.id === messageId) {
                  console.log('[NEW_VIDEO] Updating message with S3 URL:', s3Url);
                  return { 
                    ...msg, 
                    videoUri: s3Url, 
                    uploadStatus: 'ready' // Changed from 'completed' to 'ready'
                  };
                }
                return msg;
              });
              return updatedMessages;
            });
          }

          // Send to backend with S3 URL
          await createMessageInBackend({
            ...newMessage,
            videoUri: s3Url,
            uploadStatus: 'ready'
          });
    
        } catch (uploadError) {
          console.error('[NEW_VIDEO] S3 upload failed:', uploadError);
    
          // Update message with error status but keep it visible
          if (isMountedRef.current) {
            setMessages(prevMessages => 
              prevMessages.map(msg => 
                msg.id === messageId 
                  ? { ...msg, uploadStatus: 'failed' }
>>>>>>> dfb2406 (optimization in video uploading)
                  : msg
              )
            );
          }
<<<<<<< HEAD
<<<<<<< HEAD

          newMessage.videoUri = s3Url;
          newMessage.uploadStatus = "completed";
        } catch (uploadError) {
          console.error("[NEW_VIDEO] S3 upload failed:", uploadError);

          // Update message with error status
          if (isMountedRef.current) {
            setMessages((prevMessages) =>
              prevMessages.map((msg) =>
                msg.id === messageId ? { ...msg, uploadStatus: "failed" } : msg
              )
            );
          }

          // Show user-friendly error
=======
=======
>>>>>>> dfb2406 (optimization in video uploading)
    
          // Show user-friendly error but don't remove message
>>>>>>> dfb2406 (optimization in video uploading)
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
<<<<<<< HEAD
      }

      // FIX 3D: Send to backend with retry mechanism
      try {
        await createMessageInBackend(newMessage);
        console.log("[NEW_VIDEO] Message sent to backend successfully");
      } catch (backendError) {
        console.error("[NEW_VIDEO] Backend save failed:", backendError);
        // Message will be queued for retry automatically
      }
    } catch (error) {
      console.error("[NEW_VIDEO] Critical error in addNewVideoMessage:", error);

=======
      } else {
        // If it's already an S3 URL, mark as ready immediately
=======
  
      // Only update UI if no active session
      if (!hasActiveSession) {
        console.log('[BACKGROUND] No active session - updating upload status');
>>>>>>> 78d3292 (recreated entire video component)
        setMessages(prevMessages => 
          prevMessages.map(msg => 
            msg.id === messageId 
              ? { ...msg, uploadStatus: 'uploading' }
              : msg
          )
        );
      }

      const s3Url = await uploadVideoToS3(localVideoUri);
      console.log('[BACKGROUND] S3 upload complete:', s3Url);

      const stillHasActiveSession = activeSessionsRef.current.has(messageId);
      console.log('[BACKGROUND] Post-upload session check (SYNC):', {
        stillHasActiveSession,
        currentSessions: Array.from(activeSessionsRef.current)
      });

      if (stillHasActiveSession) {
        console.log('[BACKGROUND] Active session - storing in REF (no state updates)');
      
        // CRITICAL: Store in ref, NOT state - no re-renders!
        pendingUpdatesRef.current[messageId] = {
          videoUri: s3Url,
          cloudVideoUri: s3Url,
          uploadStatus: 'completed',
          isLocal: false,
          localUriToCleanup: localVideoUri
        };

      } else {
        console.log('[BACKGROUND] No active session - safe to update immediately');
      
        setMessages(prevMessages => 
          prevMessages.map(msg => 
            msg.id === messageId 
              ? { 
                  ...msg, 
                  uploadStatus: 'completed',
                  cloudVideoUri: s3Url
                }
                : msg
          )
        );

        cleanupLocalVideoFile(localVideoUri);
      }

      // Save to backend (this won't trigger UI re-renders)
      const messageForBackend = {
        id: messageId,
        sender: "me",
        type: "video", 
        videoUri: s3Url,
        videoDuration: initialVideoDuration,
        timestamp: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}),
        userId: userId
      };

      await createMessageInBackend(messageForBackend);
      setIsProcessingNewVideo(false);
  
    } catch (error) {
<<<<<<< HEAD
      console.error('[NEW_VIDEO] Critical error in addNewVideoMessage:', error);
  
<<<<<<< HEAD
>>>>>>> dfb2406 (optimization in video uploading)
=======
>>>>>>> dfb2406 (optimization in video uploading)
      if (isMountedRef.current) {
        setIsUploadingVideo(false);
        Alert.alert(
          "Video Error",
          "Failed to process video message. Please try again.",
          [{ text: "OK" }]
        );
      }
<<<<<<< HEAD
<<<<<<< HEAD
    }
  };
=======
=======
>>>>>>> dfb2406 (optimization in video uploading)
=======
      console.error('[BACKGROUND] Processing failed:', error);
      setIsProcessingNewVideo(false);
>>>>>>> 78d3292 (recreated entire video component)

      const hasActiveSession = activeSessionsRef.current.has(messageId);
  
      if (!hasActiveSession) {
        setMessages(prevMessages => 
          prevMessages.map(msg => 
            msg.id === messageId 
              ? { ...msg, uploadStatus: 'failed' }
              : msg
          )
        );
      } else {
        // Store error in ref, not state
        pendingUpdatesRef.current[messageId] = { uploadStatus: 'failed' };
      }
    }
<<<<<<< HEAD
  }, [initialVideoUri, initialVideoDuration, route.params?.videoMessageId, userId, chatId, navigation]);
<<<<<<< HEAD
>>>>>>> dfb2406 (optimization in video uploading)
=======
>>>>>>> dfb2406 (optimization in video uploading)
=======
  };
>>>>>>> 78d3292 (recreated entire video component)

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
    // EXTRA PROTECTION - Don't load if processing video
    if (isProcessingNewVideo) {
      console.log('[BACKEND] BLOCKED load - processing new video');
      return;
    }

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

<<<<<<< HEAD
        // Transform backend messages to match frontend structure
        //const transformedMessages = backendMessages.map((msg) => ({
        //id: msg.messageId || Date.now().toString(),
        //sender: msg.senderId === userId ? "me" : "other",
        //text: msg.messageContent || "",
        //type: msg.messageType || "text",
        //audioUri: msg.messageType === "audio" ? msg.mediaUrl : null,
        //audioDuration:
        //msg.messageType === "audio" ? msg.audioDuration : "0:00",
        //videoUri: msg.messageType === "video" ? msg.mediaUrl : null,
        //videoDuration:
        //msg.messageType === "video" ? msg.audioDuration : "0:00",
        //timestamp: new Date(msg.timestamp).toLocaleTimeString([], {
        //hour: "2-digit",
        //minute: "2-digit",
        //}),
        //senderName: msg.senderId === userId ? "You" : chatName,
        //profilePic: require("./assets/mic_clean.png"),
        //userId: userId,
        //}));
        const transformedMessages = backendMessages.map((msg) => {
          let profilePic = null;

          if (msg.messageType === "audio") {
=======
        // Transform backend messages
        const transformedMessages = backendMessages.map((msg) => {
          let profilePic;
          if (msg.messageType === "video") {
            profilePic = require("./assets/video_icon.png");
          } else if (msg.messageType === "audio") {
>>>>>>> 78d3292 (recreated entire video component)
            profilePic = require("./assets/mic_clean.png");
          } else if (msg.messageType === "video") {
            profilePic = require("./assets/video.png");
          } else {
            profilePic = null; // No icon for text or other types
          }

          return {
            id: msg.messageId || Date.now().toString(),
            sender: msg.senderId === userId ? "me" : "other",
            text: msg.messageContent || "",
            type: msg.messageType || "text",
            audioUri: msg.messageType === "audio" ? msg.mediaUrl : null,
            audioDuration:
              msg.messageType === "audio" ? msg.audioDuration : "0:00",
            videoUri: msg.messageType === "video" ? msg.mediaUrl : null,
            videoDuration:
              msg.messageType === "video" ? msg.audioDuration : "0:00",
            timestamp: new Date(msg.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            senderName: msg.senderId === userId ? "You" : chatName,
            profilePic: profilePic,
            userId: userId,
          };
        });

        // ONLY UPDATE STATE IF NOT PROCESSING VIDEO
        if (isMountedRef.current && !isProcessingNewVideo) {
          console.log('[BACKEND] Setting messages from backend');
          setMessages(transformedMessages);
          setIsLoading(false);
          setIsOffline(false);
        } else {
          console.log('[BACKEND] BLOCKED state update - processing video');
        }

        // Save locally as backup
        await AsyncStorage.setItem(
          `user_${userId}_chat_messages_${chatId}`,
          JSON.stringify(transformedMessages)
        );

        // Mark messages as read
        if (!isProcessingNewVideo) {
          markMessagesAsReadInBackend();
        }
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
        mediaStatus: message.audioUri || message.videoUri ? "completed" : null,
        audioDuration: message.audioDuration || message.videoDuration || null,
      };

      // Upload media if needed
      if (
        message.type === "audio" &&
        message.audioUri &&
        message.audioUri.startsWith("file://")
      ) {
        const s3Url = await uploadAudioToS3(message.audioUri);
        messageData.mediaUrl = s3Url;
      }

      if (
        message.type === "video" &&
        message.videoUri &&
        message.videoUri.startsWith("file://")
      ) {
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

      // FIXED: WebSocket notification happens automatically in backend
      // The backend MessageService.createMessage() will handle broadcasting

      return true;
    } catch (error) {
      console.error(
        `❌ Error creating message ${message.id} in backend:`,
        error
      );
      setIsOffline(true);
      setNetworkError(true);

      // Queue the message for retry
      setMessageQueue((prev) => [...prev, message]);
      setIsOffline(true);
      throw error;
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
        reject(new Error("Upload timeout - please check your connection"));
      }, 60000); // 60 second timeout

      try {
        console.log(`[S3_UPLOAD] Starting upload: ${fileUri}`);

        // Verify file exists first
        const fileInfo = await FileSystem.getInfoAsync(fileUri);
        if (!fileInfo.exists) {
          throw new Error("Video file not found");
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
        console.log("[S3_UPLOAD] Upload successful:", videoUrl);

        resolve(videoUrl);
      } catch (error) {
        clearTimeout(uploadTimeout);
        console.error("[S3_UPLOAD] Upload failed:", error);
        reject(error);
      }
    });
  };
<<<<<<< HEAD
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
=======
>>>>>>> 78d3292 (recreated entire video component)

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
    // COMPLETELY PREVENT backend reload when processing new video
    if (isProcessingNewVideo) {
      console.log('[INIT] BLOCKED backend reload - processing new video');
      return;
    }

    // PREVENT backend reload when we just added a new video
    if (isNewVideo && initialVideoUri && navigationTimestamp) {
      console.log('[INIT] BLOCKED backend reload - new video detected');
      return;
    }
  
    // Only load from backend if not processing a new video
    console.log('[INIT] Loading messages from backend');
    loadChatMessagesFromBackend();
  }, [chatId, isNewChat, userId]);

  // Save chat messages whenever they change
  useEffect(() => {
    const saveChatMessages = async () => {
      if (messages.length > 0 && !isProcessingNewVideo) {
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

    if (!isLoading && messages.length > 0 && !isProcessingNewVideo) {
      saveChatMessages();
    }
<<<<<<< HEAD
  }, [messages, chatId, isLoading, userId]);
=======
  }, [messages, chatId, isLoading, userId, isProcessingNewVideo]);
>>>>>>> 78d3292 (recreated entire video component)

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
          setAudioPausedPositions((prev) => ({
            ...prev,
            [messageId]: status.positionMillis,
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
          const currentTimeSeconds = Math.floor(
            (status.positionMillis || 0) / 1000
          );
          const totalDurationSeconds = Math.floor(
            (status.durationMillis || 1) / 1000
          );
          const progressPercentage = Math.min(
            ((status.positionMillis || 0) / (status.durationMillis || 1)) * 100,
            100
          );

          // Update progress and current time
          setAudioProgress((prev) => ({
            ...prev,
            [messageId]: progressPercentage,
          }));

          setAudioCurrentTime((prev) => ({
            ...prev,
            [messageId]: `${Math.floor(currentTimeSeconds / 60)}:${(
              currentTimeSeconds % 60
            )
              .toString()
              .padStart(2, "0")}`,
          }));

          if (status.didJustFinish) {
            console.log("[AUDIO] Playback finished normally");
            cleanupSound(soundObject);
            // Reset progress when finished
            setAudioProgress((prev) => ({
              ...prev,
              [messageId]: 0,
            }));
            setAudioCurrentTime((prev) => ({
              ...prev,
              [messageId]: "0:00",
            }));
            // Clear paused position
            setAudioPausedPositions((prev) => ({
              ...prev,
              [messageId]: 0,
            }));
            cleanupSound(soundObject);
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
        console.error(
          "[AUDIO] Error during audio loading or playback:",
          playError
        );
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
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }
    }
  };

  // Define the cleanupSound function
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
          setAudioPausedPositions((prev) => ({
            ...prev,
            [currentlyPlayingId]: status.positionMillis,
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
    console.log("[VIDEO_DEBUG] Message data:", {
      id: message.id,
      type: message.type,
      videoUri: message.videoUri,
      videoDuration: message.videoDuration,
      sender: message.sender,
      timestamp: message.timestamp,
    });

    // Check if video URI is accessible
    if (message.videoUri && message.videoUri.startsWith("file://")) {
      FileSystem.getInfoAsync(message.videoUri)
        .then((info) => {
          console.log("[VIDEO_DEBUG] File info:", info);
        })
        .catch((error) => {
          console.error("[VIDEO_DEBUG] File access error:", error);
        });
    }
  };

  const getVideoSignedUrl = async (videoUri) => {
    console.log("Getting signed URL for video:", videoUri);

    // Ensure videoUri is a clean string
    videoUri = String(videoUri).trim();

    // Remove any potential JSON artifacts or extra characters
    videoUri = videoUri.replace(/['"{}]/g, "");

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

        // Cloud front: d141x16dkloeek.cloudfront.net

        if (keyStartIndex !== -1) {
          s3Key = videoUri.substring(keyStartIndex + bucketUrl.length);
          // Clean the key of any trailing characters or artifacts
          s3Key = s3Key.trim().replace(/['"{}]/g, "");

          // Remove any query parameters that might be attached
          const queryIndex = s3Key.indexOf("?");
          if (queryIndex !== -1) {
            s3Key = s3Key.substring(0, queryIndex);
          }

          console.log("Extracted S3 key:", s3Key);
        }

        if (!s3Key || s3Key === "") {
          console.error("Could not extract S3 key from video URI:", videoUri);
          return videoUri;
        }

        // Validate the key format (should end with .mp4 or other video extension)
        if (!s3Key.match(/\.(mp4|mov|avi|wmv|flv|webm|mkv)$/i)) {
          console.warn(
            "S3 key doesn't appear to have a valid video extension:",
            s3Key
          );
        }

        console.log("Making request to backend with key:", s3Key);

        // Call your backend API to get signed URL for video
        const response = await axios.get(
          "https://sayit-here.com/api/video/signed-url",
          {
            params: { key: s3Key },
            timeout: 10000, // 10 second timeout
          }
        );

        console.log(
          "Backend response:",
          JSON.stringify(response.data, null, 2)
        );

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
<<<<<<< HEAD

=======
  
>>>>>>> 78d3292 (recreated entire video component)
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

  // Updated openFullscreenVideo to lock in the source
  const openFullscreenVideo = async (videoItem) => {
    console.log('[FULLSCREEN] Opening video for playback:', videoItem.id);

    // CRITICAL: Set session synchronously FIRST
    activeSessionsRef.current.add(videoItem.id);
    console.log('[SESSION] Active sessions (sync):', Array.from(activeSessionsRef.current));

    // Set playing state immediately
    setActiveVideoPlaying(videoItem.id);
    setCurrentlyPlayingId(videoItem.id);

    // Pause other videos if needed
    if (currentlyPlayingId && currentlyPlayingId !== videoItem.id) {
      await pauseVideo(currentlyPlayingId);
    }

<<<<<<< HEAD
    setFullscreenVideo(videoItem);
    setIsFullscreenVisible(true);
=======
    try {
      // Get the best available source
      let playbackUri = videoItem.videoUri;
  
      // For local files, verify they still exist
      if (playbackUri && playbackUri.startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(playbackUri);
        if (fileInfo.exists) {
          console.log('[FULLSCREEN] Using local URI');
        } else if (videoItem.cloudVideoUri || videoItem.s3Uri) {
          console.log('[FULLSCREEN] Local missing, using cloud URI');
          playbackUri = await getVideoSignedUrl(videoItem.cloudVideoUri || videoItem.s3Uri);
        } else {
          throw new Error('No valid video source available');
        }
      } else if (playbackUri && playbackUri.includes('s3.ap-south-1.amazonaws.com')) {
        console.log('[FULLSCREEN] Getting fresh signed URL');
        playbackUri = await getVideoSignedUrl(playbackUri);
      }

      console.log('[SESSION] Session locked with URI:', playbackUri);
  
      setFullscreenVideo({
        ...videoItem,
        sessionPlaybackUri: playbackUri // This URI will NEVER change during playback
      });
      setIsFullscreenVisible(true);
  
    } catch (error) {
      console.error('[FULLSCREEN] Error preparing video:', error);
  
      // Clean up session on error (synchronously)
      activeSessionsRef.current.delete(videoItem.id);
      setActiveVideoPlaying(null);
      setCurrentlyPlayingId(null);
  
      Alert.alert("Video Error", "Could not load video for playback");
    }
>>>>>>> 78d3292 (recreated entire video component)
  };

  // Updated closeFullscreenVideo to handle deferred URI switching
  const closeFullscreenVideo = async () => {
    const wasPlayingVideoId = activeVideoPlaying;

    console.log('[FULLSCREEN] Closing video, was playing:', wasPlayingVideoId);

    // Clear session synchronously
    if (wasPlayingVideoId) {
      activeSessionsRef.current.delete(wasPlayingVideoId);
      console.log('[SESSION] Removed session (sync):', wasPlayingVideoId);
    }

    // Clear playing state
    setActiveVideoPlaying(null);
    setCurrentlyPlayingId(null);
    setIsFullscreenVisible(false);

    // Apply pending updates from REF (not state)
    if (wasPlayingVideoId && pendingUpdatesRef.current[wasPlayingVideoId]) {
      const pendingUpdate = pendingUpdatesRef.current[wasPlayingVideoId];
  
      console.log('[CLEANUP] Applying deferred updates from REF:', pendingUpdate);
    
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === wasPlayingVideoId 
            ? { ...msg, ...pendingUpdate }
            : msg
        )
      );

      if (pendingUpdate.localUriToCleanup && pendingUpdate.uploadStatus === 'completed') {
        cleanupLocalVideoFile(pendingUpdate.localUriToCleanup);
      }
  
      // Clear from ref
      delete pendingUpdatesRef.current[wasPlayingVideoId];
    }

    setTimeout(() => {
      setFullscreenVideo(null);
    }, 300);
  };

  // Helper function for local file cleanup
  const cleanupLocalVideoFile = async (localUri) => {
    if (!localUri || !localUri.startsWith('file://')) return;
  
    setTimeout(async () => {
      try {
        await FileSystem.deleteAsync(localUri, { idempotent: true });
        console.log('[CLEANUP] Local video file deleted:', localUri);
      } catch (error) {
        console.warn('[CLEANUP] Could not delete local file:', error);
      }
    }, 3000);
  };

  const formatTime = (timeInSeconds) => {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleVideoEnd = () => {
    // Auto close when video ends
    closeFullscreenVideo();
  };

  // Fullscreen Video Modal Component
  const FullscreenVideoModal = ({ video, visible, onClose, onVideoEnd }) => {
    const [fullscreenVideoRef, setFullscreenVideoRef] = useState(null);
    const [isFullscreenLoaded, setIsFullscreenLoaded] = useState(false);
    const [videoStatus, setVideoStatus] = useState({
      position: 0,
      duration: 0,
      isPlaying: false,
    });

<<<<<<< HEAD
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
            console.error("Error preparing fullscreen video:", error);
            Alert.alert("Video Error", "Could not load video");
            onClose();
          }
        } else {
          setFullscreenUri(null);
          setIsFullscreenLoaded(false);
          setVideoStatus({ position: 0, duration: 0, isPlaying: false });
        }
      };
=======
    // CRITICAL: Memoize the video source so it NEVER changes during playback
    const stableVideoSource = useMemo(() => {
      if (!video?.sessionPlaybackUri) return null;
      return { uri: video.sessionPlaybackUri };
    }, [video?.id]);
>>>>>>> 78d3292 (recreated entire video component)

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

<<<<<<< HEAD
    // Format time helper
    const formatTime = (seconds) => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, "0")}`;
    };
=======
    if (!visible || !video) return null;
>>>>>>> 78d3292 (recreated entire video component)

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

<<<<<<< HEAD
          {/* Close button */}
=======
>>>>>>> 78d3292 (recreated entire video component)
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
<<<<<<< HEAD
            source={{
              uri: fullscreenUri,
              headers: fullscreenUri.includes("amazonaws.com")
                ? {
                    "Cache-Control": "no-cache",
                  }
                : undefined,
            }}
=======
            source={stableVideoSource} 
>>>>>>> 78d3292 (recreated entire video component)
            style={ConfidantChatPageStyles.fullscreenVideoPlayer}
            resizeMode="contain"
            shouldPlay={false}
            isLooping={false}
            useNativeControls={false}
            progressUpdateIntervalMillis={1000}
            onPlaybackStatusUpdate={(status) => {
              if (status.error) {
<<<<<<< HEAD
                console.error("Fullscreen video error:", status.error);
=======
                console.error('[FULLSCREEN] Video error:', status.error);
>>>>>>> 78d3292 (recreated entire video component)
                Alert.alert("Video Error", "Could not play video");
                onClose();
                return;
              }

              if (status.isLoaded) {
                const currentPosition = Math.floor(
                  (status.positionMillis || 0) / 1000
                );
                const totalDuration = Math.floor(
                  (status.durationMillis || 0) / 1000
                );

                setVideoStatus({
                  position: currentPosition,
                  duration: totalDuration,
                  isPlaying: status.isPlaying,
                  positionMillis: status.positionMillis || 0,
                  durationMillis: status.durationMillis || 0,
                });
              }

              if (status.didJustFinish) {
                onVideoEnd();
              }
            }}
            onLoad={(status) => {
<<<<<<< HEAD
              console.log("Fullscreen video loaded:", status);
              setIsFullscreenLoaded(true);
              if (status.durationMillis) {
                setVideoStatus((prev) => ({
                  ...prev,
                  duration: Math.floor(status.durationMillis / 1000),
                  durationMillis: status.durationMillis,
                }));
              }
            }}
            onError={(error) => {
              console.error("Fullscreen video error:", error);
              Alert.alert(
                "Video Error",
                "Could not load video in fullscreen mode"
              );
=======
              console.log('Fullscreen video loaded successfully');
              setIsFullscreenLoaded(true);
            }}
            onError={(error) => {
              console.error('[FULLSCREEN] Video error:', error);
              Alert.alert("Video Error", "Could not play video");
>>>>>>> 78d3292 (recreated entire video component)
              onClose();
            }}
          />

          {/* Loading indicator */}
          {!isFullscreenLoaded && (
            <View
              style={[
                ConfidantChatPageStyles.fullscreenVideoPlayer,
                {
                  position: "absolute",
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor: "rgba(0,0,0,0.8)",
                },
              ]}
            >
              <ActivityIndicator size="large" color="white" />
              <Text style={{ color: "white", marginTop: 10 }}>
                Loading video...
              </Text>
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

<<<<<<< HEAD
              {/* Progress bar */}
=======
>>>>>>> 78d3292 (recreated entire video component)
              <View style={ConfidantChatPageStyles.progressContainer}>
                <View style={ConfidantChatPageStyles.progressBarBackground}>
                  <View
                    style={[
                      ConfidantChatPageStyles.progressBarFill,
                      {
                        width:
                          videoStatus.duration > 0
                            ? `${
                                (videoStatus.position / videoStatus.duration) *
                                100
                              }%`
                            : "0%",
                      },
                    ]}
                  />
                </View>
              </View>

              <Text style={ConfidantChatPageStyles.timeDisplay}>
                {formatTime(videoStatus.position)} /{" "}
                {formatTime(videoStatus.duration)}
              </Text>
            </View>
          )}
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
              source={item.profilePic || require("./assets/chat_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
            />
          )}

          <View style={ConfidantChatPageStyles.videoMessageWrapper}>
            {/* Video container with fixed dimensions */}
            <TouchableOpacity
              onPress={() => {
                // Allow playback even during upload using local URI
                if (item.uploadStatus === "failed") {
                  Alert.alert(
                    "Upload Failed",
                    "This video failed to upload. Please try recording again."
                  );
                  return;
                }
                // Open fullscreen for playback - works with both local and cloud URIs
                openFullscreenVideo(item);
              }}
              activeOpacity={0.9}
              style={ConfidantChatPageStyles.videoContainer}
            >
              {/* Video thumbnail/preview */}
              <Image
<<<<<<< HEAD
                source={require("./assets/chat_icon.png")} // Update this path to your image
                style={[
                  ConfidantChatPageStyles.videoThumbnail,
                ]}
<<<<<<< HEAD
              >
                {item.timestamp}
              </Text>
            </View> */}
=======
=======
                source={require("./assets/app.png")}
                style={ConfidantChatPageStyles.videoThumbnail}
>>>>>>> 78d3292 (recreated entire video component)
                resizeMode="cover"
              />
    
              {/* Always show play button overlay */}
              <View style={ConfidantChatPageStyles.videoOverlay}>
                {item.uploadStatus === "failed" ? (
                  // Show retry button for failed uploads
                  <TouchableOpacity
                    style={ConfidantChatPageStyles.failedPlayButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      Alert.alert(
                        "Upload Failed",
                        "Would you like to retry uploading this video?",
                        [
                          { text: "Cancel", style: "cancel" },
                          { 
                            text: "Retry", 
                            onPress: () => {
                              console.log('Retry upload for:', item.id);
                              if (item.videoUri && item.videoUri.startsWith('file://')) {
                                processVideoInBackground(item.id, item.videoUri);
                              }
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Ionicons name="refresh" size={30} color="white" />
                  </TouchableOpacity>
                ) : (
                  // Always show play button - works during upload and after
                  <TouchableOpacity
                    style={ConfidantChatPageStyles.playButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      openFullscreenVideo(item);
                    }}
                  >
                    <Ionicons name="play" size={30} color="white" />
                  </TouchableOpacity>
                )}
              </View>

              {/* WhatsApp-style upload progress indicator in bottom right corner */}
              {(item.uploadStatus === 'uploading' || item.uploadStatus === 'local' || item.uploadStatus === 'cloud_ready') && (
                <View style={[
                  ConfidantChatPageStyles.uploadProgressIndicator,
                  // Position opposite to message sender
                  isUserMessage 
                    ? { bottom: 8, left: 8 }  // User messages: indicator on left
                    : { bottom: 8, right: 8 } // Other messages: indicator on right
                ]}>
                  <View style={ConfidantChatPageStyles.uploadIndicatorBackground}>
                    <ActivityIndicator size="small" color="white" />
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {/* Message timestamp */}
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
>>>>>>> 4a8fb39 (entire audio and video audjustments)
          </View>

          {isUserMessage && (
            <Image
              source={item.profilePic || require("./assets/chat_icon.png")}
              style={ConfidantChatPageStyles.chatAvatar}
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
            ConfidantChatPageStyles.messageContainer,
            isUserMessage
<<<<<<< HEAD
              ? [
                  ConfidantChatPageStyles.userMessageContainer,
                  { maxWidth: "65%" },
                ]
              : [
                  ConfidantChatPageStyles.otherMessageContainer,
                  { maxWidth: "65%" },
                ],
=======
              ? [ConfidantChatPageStyles.userMessageContainer, { maxWidth: '75%' }]
              : [ConfidantChatPageStyles.otherMessageContainer, { maxWidth: '75%' }],
>>>>>>> 4a8fb39 (entire audio and video audjustments)
          ]}
        >
          <Image
            source={item.profilePic || require("./assets/chat_icon.png")}
            style={ConfidantChatPageStyles.chatAvatar}
          />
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

<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
              {/* Timer display with current/total time */}
              <View style={ConfidantChatPageStyles.audioTimerContainer}>
                {isThisAudioPlaying ||
                (currentlyPlayingId === item.id && currentTime !== "0:00") ? (
                  // When playing: show "current/total" format
                  <Text
                    style={[
                      ConfidantChatPageStyles.audioTimeDisplay,
                      isUserMessage
                        ? ConfidantChatPageStyles.userText
                        : ConfidantChatPageStyles.otherText,
                    ]}
                  >
                    {currentTime} / {item.audioDuration || "0:00"}
                  </Text>
                ) : (
                  // When not playing: show only duration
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
                )}
=======
                  {/* Time display - shows current time when playing */}
                  {(isThisAudioPlaying || (currentlyPlayingId === item.id && currentTime !== "0:00")) && (
                    <View style={ConfidantChatPageStyles.currentTimeContainer}>
=======
=======
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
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
<<<<<<< HEAD
<<<<<<< HEAD
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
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
>>>>>>> 4a8fb39 (entire audio and video audjustments)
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
              source={item.profilePic || require("./assets/chat_icon.png")}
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
              source={item.profilePic || require("./assets/chat_icon.png")}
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
            {isUploadingVideo ? "Processing video..." : networkError}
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
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD

      {/* Message input container */}
      {/* <View style={ConfidantChatPageStyles.inputContainer}>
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
      </View> */}
      {/* Centered video button only */}
      <View
        style={{
          //{ConfidantChatPageStyles.centeredVideoButtonContainer}
          position: "absolute",
          bottom: 50, // adjust as needed
          left: 0,
          right: 0,
          alignItems: "center",
          backgroundColor: "transparent",
          zIndex: 100,
        }}
      >
=======
    
      {/* Bottom container for video button */}
        <View style={ConfidantChatPageStyles.bottomButtonContainer}>
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    
      {/* Bottom container for video button */}
        <View style={ConfidantChatPageStyles.bottomButtonContainer}>
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    
      {/* Bottom container for video button */}
        <View style={ConfidantChatPageStyles.bottomButtonContainer}>
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
        <TouchableOpacity
          style={[
            ConfidantChatPageStyles.largeVideoButton,
            isUploadingVideo && ConfidantChatPageStyles.disabledButton,
          ]}
          onPress={navigateToVideoRecording}
          disabled={isUploadingVideo}
        >
          <Ionicons name="videocam" size={36} color="#fff" />
        </TouchableOpacity>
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
    paddingTop: 10,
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
    flexDirection: "row",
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
  userBubble: {
    backgroundColor: "#0084FF",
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
    color: "#fff",
  },
  otherText: {
    color: "#333",
  },
  messageTime: {
    fontSize: 12,
    color: "#999",
  },
<<<<<<< HEAD

  // Video message styles - Instagram-like
  videoMessageBubble: {
    backgroundColor: "rgba(64, 76, 212, 0.6)",
=======
  videoMessageWrapper: {
    flex: 1,
    maxWidth: '100%',
  },
  videoMessageBubble: {
>>>>>>> 4a8fb39 (entire audio and video audjustments)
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
  videoInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingHorizontal: 4,
  },
  videoDuration: {
    fontSize: 12,
    fontWeight: "500",
    color: "#666",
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
    maxWidth: "100%",
    marginBottom: 4,
    backgroundColor: "#4A6CF7",
    paddingVertical: 8,
    maxWidth: "100%",
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
<<<<<<< HEAD
    marginBottom: 5,
=======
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
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
>>>>>>> 4a8fb39 (entire audio and video audjustments)
=======
    minHeight: 20,
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    minHeight: 20,
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    minHeight: 20,
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
  },

  audioWaveform: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 10,
    height: 20,
  },

  waveformBar: {
    width: 3,
    marginHorizontal: 2,
    borderRadius: 3,
    backgroundColor: "#B388EB",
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
<<<<<<< HEAD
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
  playPauseButton: {
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
  },

=======
>>>>>>> dfb2406 (optimization in video uploading)
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
<<<<<<< HEAD
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  playButton: {
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  playButton: {
=======
    backgroundColor: "rgba(0, 0, 0, 0.3)", // Light overlay
    borderRadius: 12,
  },
  playButton: {
>>>>>>> dfb2406 (optimization in video uploading)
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
    backgroundColor: "rgba(0,0,0,0.4)",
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
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
    width: 200,
    height: 280, // Same dimensions as your video player
    backgroundColor: "#4A6CF7",
=======
    width: '100%', // Fill container
    height: '100%', // Fill container
    backgroundColor: "#000",
>>>>>>> 4a8fb39 (entire audio and video audjustments)
=======
    width: '100%',
    height: '100%',
    backgroundColor: "#f0f0f0", // Light gray background as fallback
>>>>>>> dfb2406 (optimization in video uploading)
=======
    width: '100%',
    height: '100%',
    backgroundColor: "#f0f0f0", // Light gray background as fallback
>>>>>>> dfb2406 (optimization in video uploading)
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
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
    marginHorizontal: 12,
    justifyContent: "center",
  },
  audioProgressBackground: {
    height: 4,
    backgroundColor: "#000", // Black background line
    borderRadius: 2,
    overflow: "hidden",
  },
  audioProgressFill: {
    height: "100%",
    borderRadius: 2,
    // Color will be set dynamically based on message type
  },
  audioTimerContainer: {
    justifyContent: "flex-start",
    alignItems: "flex-end",
    marginTop: 6,
  },
  audioTimeDisplay: {
    fontSize: 15,
    fontWeight: "600",
  },
  audioCurrentTimeDisplay: {
    fontSize: 12,
    fontWeight: "600",
=======
    justifyContent: 'center',
    marginRight: 4,
    height: 20,
  },
  audioProgressBackground: {
=======
    justifyContent: 'center',
    marginRight: 4,
    height: 20,
  },
  audioProgressBackground: {
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    justifyContent: 'center',
    marginRight: 4,
    height: 20,
  },
  audioProgressBackground: {
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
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
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
    fontWeight: '600',
>>>>>>> 4a8fb39 (entire audio and video audjustments)
=======
    fontWeight: '500',
    textAlignVertical: 'center',
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    fontWeight: '500',
    textAlignVertical: 'center',
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
=======
    fontWeight: '500',
    textAlignVertical: 'center',
>>>>>>> 5915d03 (scrolling bottom changes and audio/video player styling changes)
  },

  audioMessageWrapper: {
    flex: 1,
  },
  audioMessageTime: {
    fontSize: 12,
    color: "#999",
    marginTop: 2,
  },
  userMessageTime: {
<<<<<<< HEAD
    textAlign: "right",
  },
  otherMessageTime: {
    textAlign: "right",
    fontWeight: "bold",
    fontSize: 13,
    color: "#333",
    paddingRight: 10,
=======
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
>>>>>>> 4a8fb39 (entire audio and video audjustments)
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

});

export default ConfidantChatPage;
