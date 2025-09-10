import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { FontAwesome5 } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from "expo-av";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { theme, globalStyles, ChatBoxStyles } from "./GlobalStyles";
import { webSocketManager } from "./WebSocketManager";

// Enhanced Logger utility
const Logger = {
  info: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔵 INFO:`;
    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },
  warn: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟠 WARNING:`;
    if (data) {
      console.warn(`${prefix} ${message}`, data);
    } else {
      console.warn(`${prefix} ${message}`);
    }
  },
  error: (component, message, error) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔴 ERROR:`;
    if (error && error.response) {
      console.error(`${prefix} ${message} - Status: ${error.response.status}`);
      console.error(`Response data:`, error.response.data);
    } else if (error) {
      console.error(`${prefix} ${message}`, error);
    } else {
      console.error(`${prefix} ${message}`);
    }
  },
  debug: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟢 DEBUG:`;
    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },
};

// API Configuration
const API_BASE_URL = "https://sayit-here.com/api";

// Utility Functions
const formatTimeStamp = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const generateUniqueId = () =>
  `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const ChatBox = ({ defaultUserId = "default" }) => {
  const COMPONENT = "ChatBox";
  const navigation = useNavigation();
  const route = useRoute();

  // State Management
  const [messages, setMessages] = useState([]);
  const [recordingCounter, setRecordingCounter] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(
    route.params?.userId || defaultUserId
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [sound, setSound] = useState();
  const [isPlaying, setIsPlaying] = useState(false);
  const getUserSpecificCounterKey = (userId) => `user_${userId}_recording_counter`;

  
  // Refs for tracking processed audio URIs
  const processedAudioUris = useRef(new Set());
  const isComponentMounted = useRef(true);

  // Route parameters
  const audioUri = route.params?.audioUri;
  const audioDuration = route.params?.audioDuration || "0:10";
  const timestamp = route.params?.timestamp || formatTimeStamp();
  const isNewRecording = route.params?.isNewRecording || false;

  // ✅ COMPONENT LIFECYCLE
  useEffect(() => {
    Logger.info(COMPONENT, "Component mounted", {
      defaultUserId,
      routeParams: route.params,
      audioUri,
      isNewRecording,
    });

    return () => {
      Logger.info(COMPONENT, "Component unmounting");
      isComponentMounted.current = false;

      // Cleanup WebSocket
      webSocketManager.unregisterMessageCallback("chatbox");
      webSocketManager.setCurrentChatId(null);
      webSocketManager.setCurrentUserId(null);

      // Cleanup sound
      if (sound) {
        sound
          .unloadAsync()
          .catch((error) =>
            Logger.warn(COMPONENT, "Sound cleanup warning", error)
          );
      }
    };
  }, []);

  // ✅ USER DATA LOADING
  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    Logger.debug(COMPONENT, "Loading user data from AsyncStorage");
    try {
      const userData = await AsyncStorage.getItem("userData");
      if (userData) {
        const parsedData = JSON.parse(userData);
        const { email } = parsedData;
        if (email) {
          Logger.info(COMPONENT, `Found user email: ${email}`);
          setCurrentUserId(email);
          if (navigation && navigation.setParams) {
            navigation.setParams({ userId: email });
          }
        } else {
          Logger.warn(COMPONENT, "User data found but no email present");
        }
      } else {
        Logger.warn(COMPONENT, "No user data found in AsyncStorage");
      }
    } catch (error) {
      Logger.error(
        COMPONENT,
        "Error loading user data from AsyncStorage",
        error
      );
    } finally {
      setUserDataLoaded(true);
      Logger.debug(COMPONENT, "User data loading complete");
    }
  };

  // ✅ UPDATE USER ID FROM ROUTE PARAMS
  useEffect(() => {
    if (route.params?.userId && route.params.userId !== currentUserId) {
      Logger.info(
        COMPONENT,
        `Updating userId from route params: ${route.params.userId}`
      );
      setCurrentUserId(route.params.userId);
    }
  }, [route.params?.userId]);

  // ✅ LOAD CHATS WHEN USER DATA IS READY
  useEffect(() => {
    if (userDataLoaded && currentUserId && currentUserId !== "default") {
      Logger.info(
        COMPONENT,
        `User data loaded, loading chats for: ${currentUserId}`
      );
      initializeChatSystem();
    }
  }, [userDataLoaded, currentUserId]);

  // ✅ PROCESS NEW AUDIO RECORDINGS
  useEffect(() => {
    if (userDataLoaded && audioUri && isNewRecording) {
      if (processedAudioUris.current.has(audioUri)) {
        Logger.warn(COMPONENT, `Audio URI already processed: ${audioUri}`);
      } else {
        Logger.info(COMPONENT, `Processing new audio: ${audioUri}`);
        processNewAudio();
      }
    }
  }, [audioUri, isNewRecording, userDataLoaded]);

  // Load user-specific recording counter
  const loadUserRecordingCounter = async () => {
    try {
      const userCounterKey = getUserSpecificCounterKey(currentUserId);
      const savedCounter = await AsyncStorage.getItem(userCounterKey);
      if (savedCounter) {
        setRecordingCounter(parseInt(savedCounter));
        Logger.info(COMPONENT, `Loaded recording counter for ${currentUserId}: ${savedCounter}`);
      } else {
        setRecordingCounter(0);
        Logger.info(COMPONENT, `No recording counter found for ${currentUserId}, starting at 0`);
      }
    } catch (error) {
      Logger.error(COMPONENT, 'Error loading user recording counter', error);
      setRecordingCounter(0);
    }
  };

  // Save user-specific recording counter
  const saveUserRecordingCounter = async (newValue) => {
    try {
      const userCounterKey = getUserSpecificCounterKey(currentUserId);
      await AsyncStorage.setItem(userCounterKey, newValue.toString());
      Logger.info(COMPONENT, `Saved recording counter for ${currentUserId}: ${newValue}`);
    } catch (error) {
      Logger.error(COMPONENT, 'Error saving user recording counter', error);
    }
  };

  // Increment user-specific recording counter
  const incrementUserRecordingCounter = async () => {
    const newValue = recordingCounter + 1;
    setRecordingCounter(newValue);
    await saveUserRecordingCounter(newValue);
    Logger.info(COMPONENT, `Incremented recording counter for ${currentUserId} to: ${newValue}`);
    return newValue;
  };

  // ✅ INITIALIZE CHAT SYSTEM (Load chats + WebSocket)
  const initializeChatSystem = async () => {
    try {
      // Load user-specific recording counter instead of global
      await loadUserRecordingCounter();
    
      // Load chats from backend
      await loadChatsFromBackend();
    
      // Initialize WebSocket for real-time updates
      await initializeWebSocket();
    
    } catch (error) {
      Logger.error(COMPONENT, "Error initializing chat system", error);
    }
  };

  // ✅ WEBSOCKET INITIALIZATION
  const initializeWebSocket = async () => {
    try {
      Logger.info(COMPONENT, "Initializing WebSocket for real-time updates");

      // Set current user for message filtering
      webSocketManager.setCurrentUserId(currentUserId);

      // Register callback for real-time updates
      webSocketManager.registerMessageCallback(
        "chatbox",
        handleWebSocketMessage
      );

      // Connect if not already connected
      if (!webSocketManager.isSocketConnected()) {
        const connected = await webSocketManager.connect();
        if (connected) {
          Logger.info(COMPONENT, "WebSocket connected successfully");
        } else {
          Logger.warn(COMPONENT, "Failed to connect WebSocket");
        }
      } else {
        Logger.info(COMPONENT, "WebSocket already connected");
      }
    } catch (error) {
      Logger.error(COMPONENT, "Failed to initialize WebSocket", error);
    }
  };

  // ✅ WEBSOCKET MESSAGE HANDLER
  const handleWebSocketMessage = (data, callbackId) => {
    if (!isComponentMounted.current) return;

    Logger.info(COMPONENT, `WebSocket message received:`, data);

    try {
      if (data.type === "new_message") {
        handleNewMessageUpdate(data);
      } else if (data.type === "new_chat_created") {
        handleNewChatCreated(data);
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error handling WebSocket message", error);
    }
  };

  // ✅ HANDLE NEW MESSAGE UPDATES
  const handleNewMessageUpdate = (data) => {
    Logger.info(COMPONENT, `📨 WebSocket message received:`, {
      type: data.type,
      senderId: data.senderId,
      chatId: data.chatId,
      isOwnMessage: data.isOwnMessage,
      isSystemMessage: data.isSystemMessage,
      shouldShowNotification: data.shouldShowNotification,
      isFromActiveChat: data.isFromActiveChat,
    });

    // Use WebSocket manager's notification flag
    if (data.shouldShowNotification === true) {
      Logger.info(COMPONENT, `🔔 Showing notification for incoming message`);
      showNotification(`New message from ${data.senderName || "Unknown"}`);
    } else {
      const reason = data.isOwnMessage
        ? "own message"
        : data.isSystemMessage
        ? "system message"
        : data.isFromActiveChat
        ? "from active chat"
        : "filtered";
      Logger.info(COMPONENT, `🔇 No notification shown - ${reason}`);
    }

    updateChatListWithNewMessage(data);
  };

  // ✅ HANDLE NEW CHAT CREATION
  const handleNewChatCreated = (data) => {
    Logger.info(COMPONENT, `🆕 New chat created:`, {
      chatId: data.chatId,
      senderId: data.senderId,
      isOwnMessage: data.isOwnMessage,
      isSystemMessage: data.isSystemMessage,
      shouldShowNotification: data.shouldShowNotification,
    });

    // Use WebSocket manager's notification flag
    if (data.shouldShowNotification === true) {
      Logger.info(COMPONENT, `🔔 Showing notification for new chat`);
      showNotification(
        `New conversation started by ${data.senderName || "Unknown"}`
      );
    } else {
      const reason = data.isOwnMessage
        ? "own chat"
        : data.isSystemMessage
        ? "system chat"
        : "filtered";
      Logger.info(
        COMPONENT,
        `🔇 No notification shown for new chat - ${reason}`
      );
    }

    const newChat = createChatFromWebSocketData(
      data,
      data.isOwnMessage || false
    );
    addNewChatToList(newChat);

    // Update recording counter if it's own chat
    if (data.isOwnMessage && data.recordingNumber) {
      setRecordingCounter(data.recordingNumber);
    }
  };

  // ✅ UPDATE CHAT LIST WITH NEW MESSAGE
  const updateChatListWithNewMessage = (data) => {
    Logger.info(COMPONENT, "Updating chat list with new message", {
      chatId: data.chatId,
      messageType: data.messageType,
    });

    setMessages((prevMessages) => {
      const existingChatIndex = prevMessages.findIndex(
        (chat) => chat.id === data.chatId
      );

      if (existingChatIndex >= 0) {
        // Update existing chat
        const updatedMessages = [...prevMessages];
        const existingChat = updatedMessages[existingChatIndex];

        const lastMessagePreview = getMessagePreview(data);

        updatedMessages[existingChatIndex] = {
          ...existingChat,
          message: lastMessagePreview,
          time: formatMessageTime(data.timestamp),
          audioUri:
            data.messageType === "audio"
              ? data.mediaUrl
              : existingChat.audioUri,
          audioDuration:
            data.messageType === "audio"
              ? data.duration
              : existingChat.audioDuration,
          unread:
            data.senderId !== currentUserId
              ? (existingChat.unread || 0) + 1
              : existingChat.unread || 0,
          isNew: data.senderId !== currentUserId,
          updatedAt: new Date(data.timestamp),
        };

        // Move updated chat to top
        const chatToMove = updatedMessages.splice(existingChatIndex, 1)[0];
        return [chatToMove, ...updatedMessages];
      } else {
        // Create new chat entry
        const tempChat = createChatFromWebSocketData(data, false);
        return [tempChat, ...prevMessages];
      }
    });
  };

  // ✅ HELPER FUNCTIONS FOR WEBSOCKET DATA
  const createChatFromWebSocketData = (data, isOwnChat) => {
    return {
      id: data.chatId,
      name:
        data.conversationName || `Recording ${data.recordingNumber || "New"}`,
      message: getMessagePreview(data),
      time: formatMessageTime(data.timestamp),
      profilePic: require("./assets/chat_icon.png"),
      unread: isOwnChat ? 0 : 1,
      audioUri: data.messageType === "audio" ? data.mediaUrl : null,
      audioDuration: data.messageType === "audio" ? data.duration : "0:00",
      isNew: !isOwnChat,
      recordingNumber: data.recordingNumber || 0,
      userId: currentUserId,
      updatedAt: new Date(data.timestamp),
    };
  };

  const getMessagePreview = (data) => {
    switch (data.messageType) {
      case "text":
        return data.messageContent || "Text message";
      case "audio":
        return `Audio (${data.duration || "0:00"})`;
      case "video":
        return "Video Response";
      default:
        return "New message";
    }
  };

  const formatMessageTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const addNewChatToList = (newChat) => {
    setMessages((prevMessages) => {
      const existingIndex = prevMessages.findIndex(
        (chat) => chat.id === newChat.id
      );
      if (existingIndex >= 0) return prevMessages; // Already exists
      return [newChat, ...prevMessages];
    });
  };

  // ✅ LOAD CHATS FROM BACKEND
  const loadChatsFromBackend = async () => {
    Logger.info(COMPONENT, `Loading chats for user: ${currentUserId}`);

    try {
      setIsLoading(true);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const url = `${API_BASE_URL}/chats`;
      const response = await axios.get(url, {
        params: { userId: currentUserId },
        signal: controller.signal,
        timeout: 10000,
      });

      clearTimeout(timeoutId);

      if (response.data?.chats) {
        const backendChats = response.data.chats;
        Logger.info(
          COMPONENT,
          `Found ${backendChats.length} chats from backend`
        );

        // Remove duplicates
        const uniqueChats = removeDuplicateChats(backendChats);
        Logger.info(
          COMPONENT,
          `After deduplication: ${uniqueChats.length} chats`
        );

        // Transform and set messages
        const transformedChats = transformBackendChats(uniqueChats);
        setMessages(transformedChats);

        // Update recording counter
        updateRecordingCounter(uniqueChats);
      } else {
        Logger.info(COMPONENT, "No chats found in backend response");
        setMessages([]);
        setRecordingCounter(0);
      }
    } catch (error) {
      if (error.name === "AbortError") {
        Logger.warn(COMPONENT, "Chat loading timeout");
      } else {
        Logger.error(COMPONENT, "Error loading chats from backend", error);
      }
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ UTILITY FUNCTIONS
  const removeDuplicateChats = (chats) => {
    const uniqueChats = {};
    chats.forEach((chat) => {
      if (
        !uniqueChats[chat.chatId] ||
        new Date(chat.updatedAt) > new Date(uniqueChats[chat.chatId].updatedAt)
      ) {
        uniqueChats[chat.chatId] = chat;
      }
    });
    return Object.values(uniqueChats);
  };

  const transformBackendChats = (backendChats) => {
    Logger.debug(
      COMPONENT,
      `Transforming ${backendChats.length} backend chats`
    );

    return backendChats.map((chat) => ({
      id: chat.chatId,
      name: chat.conversationName || `Recording ${chat.recordingNumber}`,
      message:
        chat.lastMessagePreview ||
        `Audio (${chat.lastMessageDuration || "0:00"})`,
      time: formatMessageTime(chat.updatedAt),
      profilePic: require("./assets/chat_icon.png"),
      unread: chat.unreadCount || 0,
      audioUri: chat.lastMessageMediaUrl,
      audioDuration: chat.lastMessageDuration || "0:00",
      isNew: false,
      recordingNumber: chat.recordingNumber || 0,
      userId: currentUserId,
      updatedAt: new Date(chat.updatedAt),
    }));
  };

  const updateRecordingCounter = (backendChats) => {
    if (backendChats.length > 0) {
      // Only consider chats that belong to the current user (opinion seeker)
      const userChats = backendChats.filter(chat => chat.userId === currentUserId);
    
      if (userChats.length > 0) {
        const recordingNumbers = userChats.map(chat => chat.recordingNumber || 0);
        const maxRecordingNumber = Math.max(...recordingNumbers, 0);
        Logger.info(COMPONENT, `Max user-specific recording number for ${currentUserId}: ${maxRecordingNumber}`);
        setRecordingCounter(maxRecordingNumber);
        saveUserRecordingCounter(maxRecordingNumber);
      } else {
        Logger.info(COMPONENT, `No user-specific chats found for ${currentUserId}`);
      }
    }
  };

  // ✅ PROCESS NEW AUDIO RECORDING
  const processNewAudio = async () => {
    Logger.info(COMPONENT, `Processing new audio for opinion seeker: ${audioUri}`);
  
    try {
      // Check if already processed
      if (processedAudioUris.current.has(audioUri)) {
        Logger.warn(COMPONENT, `Audio URI already processed: ${audioUri}`);
        return;
      }

      // Check if chat exists
      const existingChatId = await checkChatExists(audioUri);
      if (existingChatId) {
        Logger.warn(COMPONENT, `Chat already exists: ${existingChatId}`);
        processedAudioUris.current.add(audioUri);
        await loadChatsFromBackend();
        return;
      }

      // Mark as processed
      processedAudioUris.current.add(audioUri);
  
      // Upload audio to S3
      const s3AudioUrl = await uploadAudioToS3(audioUri);
    
      // Increment user-specific counter for opinion seeker
      const nextRecordingNumber = await incrementUserRecordingCounter();
      const newChatId = `user_${currentUserId}_recording-${Date.now()}`;
    
      Logger.info(COMPONENT, `Creating new chat for opinion seeker with recording number: ${nextRecordingNumber}`);
    
      const finalChatId = await createNewChatInBackend(
        newChatId,
        s3AudioUrl,
        audioDuration,
        nextRecordingNumber
      );
  
      if (finalChatId) {
        await createInitialAudioMessage(finalChatId, s3AudioUrl);
      
        // Refresh chat list
        setTimeout(() => {
          loadChatsFromBackend();
        }, 1000);
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error processing new audio", error);
      processedAudioUris.current.delete(audioUri);
      // Revert counter if chat creation failed
      if (recordingCounter > 0) {
        const revertedCounter = recordingCounter - 1;
        setRecordingCounter(revertedCounter);
        await saveUserRecordingCounter(revertedCounter);
      }
    }
  };

  // ✅ API FUNCTIONS
  const checkChatExists = async (audioUri) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/chats/check`, {
        params: { userId: currentUserId, audioUri },
      });
      return response.data?.exists ? response.data.chatId : null;
    } catch (error) {
      Logger.error(COMPONENT, "Error checking chat exists", error);
      return null;
    }
  };

  const uploadAudioToS3 = async (audioUri) => {
    Logger.info(COMPONENT, "Uploading audio to S3");

    const formData = new FormData();
    const fileName = audioUri.split("/").pop();

    formData.append("file", {
      uri: Platform.OS === "ios" ? audioUri.replace("file://", "") : audioUri,
      type: "audio/m4a",
      name: fileName,
    });

    const response = await axios.post(
      `${API_BASE_URL}/audio/upload`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      }
    );

    if (response.status === 200 && response.data.url) {
      Logger.info(COMPONENT, "Audio uploaded successfully");
      return response.data.url;
    } else {
      throw new Error("Upload failed");
    }
  };

  const createNewChatInBackend = async (
    chatId,
    audioUri,
    audioDuration,
    recordingNumber
  ) => {
    const chatData = {
      id: chatId,
      chatId: chatId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      participants: [currentUserId, 'user4@gmail.com'], // Always include confidant for opinion seekers
      conversationName: `Recording ${recordingNumber}`,
      conversationType: "audio",
      lastMessagePreview: `Audio (${audioDuration})`,
      lastMessageType: "audio",
      lastMessageMediaUrl: audioUri,
      lastMessageDuration: audioDuration,
      unreadCount: 1,
      userId: currentUserId,
      recordingNumber: recordingNumber,
      isNew: true,
    };

    Logger.info(COMPONENT, `Creating chat for opinion seeker with user-specific recording number: ${recordingNumber}`);

    const response = await axios.post(`${API_BASE_URL}/chats`, chatData);
    return response.data?.success ? response.data.chatId || chatId : null;
  };

  const createInitialAudioMessage = async (chatId, s3AudioUrl) => {
    const audioMessage = {
      id: Date.now().toString(),
      sender: "me",
      type: "audio",
      audioUri: s3AudioUrl || audioUri,
      audioDuration: audioDuration,
    };

    return await createMessageInBackend(chatId, audioMessage);
  };

  const createMessageInBackend = async (chatId, message) => {
    const messageData = {
      id: message.id,
      chatId: chatId,
      messageId: message.id,
      senderId: message.sender === "me" ? currentUserId : "recording-auto",
      messageContent: message.text || "",
      timestamp: new Date().toISOString(),
      readBy: [],
      messageType: message.type || "text",
      mediaUrl: message.audioUri || null,
      mediaStatus: message.audioUri ? "completed" : null,
      audioDuration: message.audioDuration || null,
    };

    const response = await axios.post(`${API_BASE_URL}/messages`, messageData);
    return response.data?.success || false;
  };

  // ✅ NAVIGATION AND UI FUNCTIONS
  const navigateToChatPage = (item) => {
    Logger.info(COMPONENT, `Navigating to chat: ${item.id}`);

    // Set current chat for WebSocket filtering
    webSocketManager.setCurrentChatId(item.id);

    navigation.navigate("ChatPage", {
      chatId: item.id,
      audioUri: item.audioUri,
      audioDuration: item.audioDuration,
      isNewChat: item.isNew || false,
      chatName: item.name,
      recordingNumber: item.recordingNumber || 1,
      userId: currentUserId,
    });

    // Mark as read if needed
    if (item.unread > 0) {
      markMessageAsReadInBackend(item.id);
      setMessages((prevMessages) =>
        prevMessages.map((msg) =>
          msg.id === item.id ? { ...msg, unread: 0, isNew: false } : msg
        )
      );
    }
  };

  const markMessageAsReadInBackend = async (chatId) => {
    try {
      await axios.put(`${API_BASE_URL}/chats/${chatId}/read`, {
        userId: currentUserId,
      });
    } catch (error) {
      Logger.error(COMPONENT, "Error marking messages as read", error);
    }
  };

  const showNotification = (message) => {
    Logger.info(COMPONENT, `Notification: ${message}`);
    // Implement actual notification here
  };

  // ✅ RENDER FUNCTIONS
  const sortedMessages = [...messages].sort((a, b) => {
    if (a.isNew && !b.isNew) return -1;
    if (!a.isNew && b.isNew) return 1;
    if (a.updatedAt && b.updatedAt) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    }
    return 0;
  });

  const filteredMessages = sortedMessages.filter((message) => {
    if (searchQuery === "") return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      message.name?.toLowerCase().includes(searchLower) ||
      message.message?.toLowerCase().includes(searchLower)
    );
  });

  Logger.debug(COMPONENT, `Filtering messages`, {
    totalMessages: messages.length,
    filteredCount: filteredMessages.length,
    searchQuery: searchQuery || "(empty)",
  });

  // Render message item
  const renderMessageItem = ({ item }) => {
    Logger.debug(COMPONENT, `Rendering message item`, {
      id: item.id,
      name: item.name,
      isNew: item.isNew,
      unread: item.unread,
    });

    return (
      <TouchableOpacity
        style={[
          ChatBoxStyles.messageItem,
          item.isNew && ChatBoxStyles.newMessageItem,
        ]}
        onPress={() => navigateToChatPage(item)}
      >
        <View style={ChatBoxStyles.avatarContainer}>
          <Image source={item.profilePic} style={ChatBoxStyles.profileImage} />
          {item.unread > 0 && (
            <View style={ChatBoxStyles.unreadBadge}>
              <Text style={ChatBoxStyles.unreadText}>{item.unread}</Text>
            </View>
          )}
        </View>
        <View style={ChatBoxStyles.messageContent}>
          <View style={ChatBoxStyles.messageHeader}>
            <Text style={ChatBoxStyles.name}>{item.name}</Text>
            <Text style={ChatBoxStyles.timeText}>{item.time}</Text>
          </View>
          <Text style={ChatBoxStyles.messageText} numberOfLines={1}>
            {item.message}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  // Render empty state
  const renderEmptyState = () => {
    Logger.debug(COMPONENT, "Rendering empty state (no chats)");
    return (
      <View style={ChatBoxStyles.emptyContainer}>
        <Image
          source={require("./assets/chat_icon.png")}
          style={ChatBoxStyles.emptyIcon}
        />
        <Text style={ChatBoxStyles.emptyTitle}>No Chats Yet</Text>
        <Text style={ChatBoxStyles.emptyText}>
          Record an audio on the home page to create your first Confidant chat
        </Text>
      </View>
    );
  };

  // Render empty search results
  const renderEmptySearch = () => {
    Logger.debug(COMPONENT, "Rendering empty search results");
    return (
      <View style={ChatBoxStyles.emptyContainer}>
        <Text style={ChatBoxStyles.emptyText}>No chats match your search</Text>
      </View>
    );
  };
  // Render main content
  return (
    <View style={ChatBoxStyles.wrapper}>
      <LinearGradient
        colors={theme.gradients.main}
        style={ChatBoxStyles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View
          style={{
            backgroundColor: "#F4A89E", // soft pastel coral-pink
            borderRadius: 25,
            paddingVertical: 10,
            paddingHorizontal: 16,
            marginHorizontal: 16,
            marginTop: 10,
            marginBottom: 10,
            flexDirection: "row",
            alignItems: "center", // this ensures vertical centering of both text and icon
            justifyContent: "space-between",
            minHeight: 50, // ensures consistent compact height
          }}
        >
          <Text
            style={{
              fontSize: 20, // bold and compact
              fontWeight: "bold",
              color: "#4B1E1E",
              flex: 1, // allows the text to take up space without overflowing
            }}
            numberOfLines={1}
          >
            My "Say It Here" Space
          </Text>

          <TouchableOpacity style={{ marginLeft: 12 }}>
            <Ionicons name="create-outline" size={22} color="#4B1E1E" />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View style={ChatBoxStyles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#666" />
          <TextInput
            style={ChatBoxStyles.searchInput}
            placeholder="Search Messages"
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {filteredMessages.length > 0 ? (
          <>
            {/* Recent conversations label */}
            <Text style={ChatBoxStyles.recentLabel}>Recent</Text>

            {/* Conversations List */}
            <FlatList
              data={filteredMessages}
              renderItem={renderMessageItem}
              keyExtractor={(item) => item.id}
              style={ChatBoxStyles.list}
              contentContainerStyle={ChatBoxStyles.listContent}
              ListEmptyComponent={renderEmptySearch}
            />
          </>
        ) : (
          renderEmptyState()
        )}
      </LinearGradient>

      {/* Navigation Bar */}
      <View style={ChatBoxStyles.navbar}>
        <TouchableOpacity
          style={ChatBoxStyles.navButton}
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Home", { userId: currentUserId })}
        >
          <FontAwesome5 name="home" size={48} color="#696969" />
          <Text style={ChatBoxStyles.navLabel}></Text>
        </TouchableOpacity>

        <TouchableOpacity style={ChatBoxStyles.chatButton} activeOpacity={0.7}>
          <View style={ChatBoxStyles.chatIconContainer}>
            <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
          </View>
          <Text style={[ChatBoxStyles.navLabel, { color: "#007AFF" }]}></Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={ChatBoxStyles.navButton}
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate("Settings", { userId: currentUserId })
          }
        >
          <Ionicons name="settings" size={48} color="#696969" />
          <Text style={ChatBoxStyles.navLabel}></Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
export default ChatBox;
