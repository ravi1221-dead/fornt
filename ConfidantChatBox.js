import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from "expo-av";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { theme, globalStyles } from "./GlobalStyles";

export const BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com/" // Physical Android device
      : "https://sayit-here.com/" // Android emulator
    : Constants.isDevice
    ? "http://3.108.227.59:8443" // Physical iOS device
    : "http://3.108.227.59:8443"; // iOS simulator

export const API_URL = BASE_URL;
export const API_BASE_URL = `${BASE_URL}/api`;
export const WS_URL = `${BASE_URL}/ws`;

// Key for global seeker counter
const GLOBAL_SEEKER_COUNTER_KEY = "global_seeker_counter";

const ConfidantChatBox = ({ defaultUserId = "default" }) => {
  const navigation = useNavigation();
  const stompClient = useRef(null);
  const route = useRoute();
  const [sound, setSound] = useState();
  const [isPlaying, setIsPlaying] = useState(false);
  const [messages, setMessages] = useState([]);
  const [globalSeekerCounter, setGlobalSeekerCounter] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(
    route.params?.userId || defaultUserId
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isConnected, setIsConnected] = useState(false);

  // Logout function
  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to log out?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            try {
              // Disconnect WebSocket if connected
              if (stompClient.current && stompClient.current.connected) {
                stompClient.current.deactivate();
              }

              // Clear user data from AsyncStorage
              await AsyncStorage.removeItem("userData");
              await AsyncStorage.removeItem(
                `confidant_${currentUserId}_seekerMessages`
              );
              // Don't remove global counter when logging out
              await AsyncStorage.removeItem(
                `confidant_${currentUserId}_processedAudioUris`
              );

              // Navigate to LoginScreen and reset navigation stack
              navigation.replace("Login");
            } catch (error) {
              console.error("Logout error:", error);
              Alert.alert(
                "Logout Error",
                "There was a problem logging out. Please try again."
              );
            }
          },
        },
      ],
      { cancelable: false }
    );
  };

  // Get params from route if they exist
  const audioUri = route.params?.audioUri;
  const audioDuration = route.params?.audioDuration || "0:10"; // Default duration
  const timestamp =
    route.params?.timestamp ||
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const isNewOpinion = route.params?.isNewOpinion || false;
  const senderName = route.params?.senderName || "Anonymous";

  console.log("ConfidantChatBox rendered with initial userId:", currentUserId);

  // Store all processed URIs to prevent reprocessing on navigation
  const processedAudioUris = useRef(new Set());

  // Load user data from AsyncStorage
  useEffect(() => {
    const loadUserData = async () => {
      try {
        console.log("Loading user data, current userId:", currentUserId);
        console.log("Route params:", route.params);

        const userData = await AsyncStorage.getItem("userData");
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          console.log("Loaded user data:", parsedUserData);

          // Use the email as the userId if available
          const userEmail = parsedUserData.email;
          if (userEmail) {
            console.log("Found user email from AsyncStorage:", userEmail);
            setCurrentUserId(userEmail);
            // Also update route params to maintain consistency
            navigation.setParams({ userId: userEmail });
          }
        }

        // Check if this is the confidant user based on email
        if (currentUserId === "user4@gmail.com") {
          console.log("This is the confidant user");
        }

        setUserDataLoaded(true);
      } catch (error) {
        console.error("Error loading user data:", error);
        setUserDataLoaded(true);
      }
    };

    loadUserData();
  }, []);

  // Check for userType updates from route params
  useEffect(() => {
    if (route.params?.userType === "confidant") {
      console.log("Setting fixed confidant user ID");
      setCurrentUserId("user4@gmail.com");
      navigation.setParams({ userId: "user4@gmail.com" });
    }
  }, [route.params?.userType]);

  // Initialize WebSocket connection and listeners
  useEffect(() => {
    if (userDataLoaded && currentUserId !== "default") {
      // Connect to WebSocket server
      const socket = new SockJS(WS_URL);
      stompClient.current = new Client({
        webSocketFactory: () => socket,
        debug: (str) => {
          console.log("STOMP: " + str);
        },
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
      });

      stompClient.current.onConnect = (frame) => {
        console.log("Connected to WebSocket server:", frame);
        setIsConnected(true);

        // Register user with server
        stompClient.current.publish({
          destination: "/app/register",
          body: JSON.stringify({ userId: currentUserId }),
        });

        // Subscribe to user's private queue for messages
        stompClient.current.subscribe(
          `/user/${currentUserId}/queue/messages`,
          (message) => {
            const messageData = JSON.parse(message.body);
            console.log("Received new message via WebSocket:", messageData);
            handleNewMessageFromSocket(
              messageData.message,
              messageData.chatInfo
            );
          }
        );

        // Subscribe to general notifications
        stompClient.current.subscribe(
          "/user/queue/notifications",
          (notification) => {
            console.log("Received notification:", notification.body);
          }
        );
      };

      stompClient.current.onStompError = (frame) => {
        console.error("WebSocket error:", frame);
        setIsConnected(false);
      };

      stompClient.current.onDisconnect = () => {
        console.log("Disconnected from WebSocket server");
        setIsConnected(false);
      };

      stompClient.current.activate();

      // Clean up WebSocket connection on unmount
      return () => {
        if (stompClient.current) {
          stompClient.current.deactivate();
        }
      };
    }
  }, [currentUserId, userDataLoaded]);

  // Load global seeker counter
  const loadGlobalSeekerCounter = async () => {
    try {
      const savedCounter = await AsyncStorage.getItem(
        GLOBAL_SEEKER_COUNTER_KEY
      );
      if (savedCounter) {
        setGlobalSeekerCounter(parseInt(savedCounter));
      } else {
        setGlobalSeekerCounter(0);
      }
    } catch (error) {
      console.error("Error loading global seeker counter:", error);
      setGlobalSeekerCounter(0);
    }
  };

  // Save global seeker counter
  const saveGlobalSeekerCounter = async (newValue) => {
    try {
      await AsyncStorage.setItem(
        GLOBAL_SEEKER_COUNTER_KEY,
        newValue.toString()
      );
    } catch (error) {
      console.error("Error saving global seeker counter:", error);
    }
  };

  // Increment global seeker counter
  const incrementGlobalSeekerCounter = async () => {
    const newValue = globalSeekerCounter + 1;
    setGlobalSeekerCounter(newValue);
    await saveGlobalSeekerCounter(newValue);
    return newValue;
  };

  // Handle a new message from WebSocket
  const handleNewMessageFromSocket = async (messageData, chatInfo) => {
    if (!messageData) return;

    const chatId = messageData.chatId;

    // Check if this is for an existing chat
    const existingChatIndex = messages.findIndex((chat) => chat.id === chatId);

    if (existingChatIndex === -1) {
      // This is a new chat
      const newCounter = await incrementGlobalSeekerCounter();

      // Get sender info
      const isFromConfidant = messageData.senderId === "user4@gmail.com";
      const senderName = isFromConfidant
        ? "Confidant"
        : `Opinion Seeker ${newCounter}`;

      // Create chat preview message based on type
      let previewMessage = "";
      if (messageData.messageType === "text") {
        previewMessage = messageData.messageContent || "New message";
      } else if (messageData.messageType === "audio") {
        previewMessage = `Audio (${messageData.audioDuration || "0:00"})`;
      } else if (messageData.messageType === "video") {
        previewMessage = "Video Response";
      }

      // Create new chat entry
      const newChat = {
        id: chatId,
        name: chatInfo?.conversationName || `Opinion Seeker ${newCounter}`,
        message: previewMessage,
        time: new Date(messageData.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        profilePic: require("./assets/mic_clean.png"),
        unread: 1,
        audioUri: messageData.mediaUrl,
        audioDuration: messageData.audioDuration,
        isNew: true,
        seekerNumber: newCounter,
        userId: currentUserId,
        timestamp: new Date(messageData.timestamp).getTime(), // Add actual timestamp for sorting
      };

      // Add to messages array (at the top)
      const updatedMessages = [newChat, ...messages];
      setMessages(updatedMessages);
      saveMessages(updatedMessages);

      // Create initial chat messages
      const initialChatMessages = [
        {
          id: Date.now().toString(),
          sender: "system",
          text: `New conversation started`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          senderName: "System",
          userId: currentUserId,
        },
        {
          id: messageData.messageId,
          sender: isFromConfidant ? "me" : "other",
          type: messageData.messageType,
          audioUri: messageData.mediaUrl,
          audioDuration: messageData.audioDuration,
          timestamp: new Date(messageData.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          senderName: senderName,
          text: messageData.messageContent,
          userId: currentUserId,
        },
      ];

      saveInitialChatMessages(chatId, initialChatMessages);
    } else {
      // This is an existing chat - update preview and unread count
      const updatedMessages = [...messages];

      // Get message preview based on type
      let previewMessage = "";
      if (messageData.messageType === "text") {
        previewMessage = messageData.messageContent || "New message";
      } else if (messageData.messageType === "audio") {
        previewMessage = `Audio (${messageData.audioDuration || "0:00"})`;
      } else if (messageData.messageType === "video") {
        previewMessage = "Video Response";
      }

      // Update the existing chat
      updatedMessages[existingChatIndex] = {
        ...updatedMessages[existingChatIndex],
        message: previewMessage,
        time: new Date(messageData.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        unread: updatedMessages[existingChatIndex].unread + 1,
        audioUri:
          messageData.messageType === "audio"
            ? messageData.mediaUrl
            : updatedMessages[existingChatIndex].audioUri,
        audioDuration:
          messageData.messageType === "audio"
            ? messageData.audioDuration
            : updatedMessages[existingChatIndex].audioDuration,
        timestamp: new Date(messageData.timestamp).getTime(), // Update timestamp for sorting
      };

      // Move this chat to the top of the list
      const chatToMove = updatedMessages.splice(existingChatIndex, 1)[0];
      updatedMessages.unshift(chatToMove);

      setMessages(updatedMessages);
      saveMessages(updatedMessages);

      // Add the new message to the chat's message history
      appendMessageToExistingChat(messageData);
    }
  };

  // Add new message to existing chat's message history
  const appendMessageToExistingChat = async (messageData) => {
    try {
      // Load existing chat messages
      const savedMessages = await AsyncStorage.getItem(
        `confidant_${currentUserId}_chat_messages_${messageData.chatId}`
      );
      let chatMessages = savedMessages ? JSON.parse(savedMessages) : [];

      // Determine if message is from me or other
      const isFromMe = messageData.senderId === currentUserId;

      // Add new message
      chatMessages.push({
        id: messageData.messageId,
        sender: isFromMe ? "me" : "other",
        type: messageData.messageType,
        audioUri: messageData.mediaUrl,
        audioDuration: messageData.audioDuration,
        timestamp: new Date(messageData.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        text: messageData.messageContent,
        userId: currentUserId,
      });

      // Save updated messages
      await AsyncStorage.setItem(
        `confidant_${currentUserId}_chat_messages_${messageData.chatId}`,
        JSON.stringify(chatMessages)
      );
    } catch (error) {
      console.error("Error appending message to chat:", error);
    }
  };

  // Join a chat room and subscribe to its messages
  const joinChatRoom = (chatId) => {
    if (stompClient.current && stompClient.current.connected) {
      // Subscribe to chat-specific messages
      stompClient.current.subscribe(`/topic/chat/${chatId}`, (message) => {
        const messageData = JSON.parse(message.body);
        console.log(`Received message in chat ${chatId}:`, messageData);

        if (messageData.message) {
          appendMessageToExistingChat(messageData.message);
        }
      });

      // Subscribe to read receipts for this chat
      stompClient.current.subscribe(`/topic/chat/${chatId}/read`, (message) => {
        const readData = JSON.parse(message.body);
        console.log(
          `Messages in chat ${chatId} were read by ${readData.userId}`
        );
        updateReadStatus(chatId);
      });
    }
  };

  // Update read status for a chat
  const updateReadStatus = (chatId) => {
    const updatedMessages = messages.map((msg) =>
      msg.id === chatId ? { ...msg, unread: 0 } : msg
    );

    setMessages(updatedMessages);
    saveMessages(updatedMessages);
  };

  // Load saved messages from AsyncStorage
  const loadMessages = async () => {
    try {
      console.log(`Loading messages for user: ${currentUserId}`);
      const savedMessages = await AsyncStorage.getItem(
        `confidant_${currentUserId}_seekerMessages`
      );
      const savedProcessedUris = await AsyncStorage.getItem(
        `confidant_${currentUserId}_processedAudioUris`
      );

      // Load global seeker counter
      await loadGlobalSeekerCounter();

      if (savedMessages) {
        const parsedMessages = JSON.parse(savedMessages);
        console.log(
          `Found ${parsedMessages.length} messages for user ${currentUserId}`
        );

        // Ensure all loaded messages have the correct userId and timestamp
        const messagesWithUserIdAndTimestamp = parsedMessages.map((msg) => ({
          ...msg,
          userId: currentUserId,
          timestamp: msg.timestamp || new Date(msg.time).getTime(), // Ensure timestamp exists
        }));

        // Sort messages by timestamp (newest first)
        const sortedMessages = messagesWithUserIdAndTimestamp.sort(
          (a, b) => b.timestamp - a.timestamp
        );

        setMessages(sortedMessages);
      } else {
        console.log(`No saved messages found for user ${currentUserId}`);
        setMessages([]);
      }

      if (savedProcessedUris) {
        processedAudioUris.current = new Set(JSON.parse(savedProcessedUris));
      } else {
        processedAudioUris.current = new Set();
      }

      // Also fetch chats from API to ensure we're up to date
      fetchChatsFromAPI();
    } catch (error) {
      console.error(`Error loading messages for user ${currentUserId}:`, error);
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch chats from API
  const fetchChatsFromAPI = async () => {
    if (currentUserId === "default") return;

    try {
      const response = await fetch(
        `${API_URL}/api/chats?userId=${currentUserId}`
      );

      if (response.ok) {
        const data = await response.json();

        if (data.success && data.chats && data.chats.length > 0) {
          console.log(`Fetched ${data.chats.length} chats from API`);

          // Convert API format to our internal format
          const apiChats = data.chats.map((chat) => ({
            id: chat.chatId,
            name: chat.conversationName,
            message: chat.lastMessagePreview || "No messages yet",
            time: new Date(chat.updatedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            profilePic: require("./assets/mic_clean.png"),
            unread: chat.unreadCount || 0,
            audioUri: chat.lastMessageMediaUrl,
            audioDuration: chat.lastMessageDuration,
            isNew: false,
            seekerNumber: chat.confidantNumber,
            userId: currentUserId,
            timestamp: new Date(chat.updatedAt).getTime(), // Add timestamp for sorting
          }));

          // Merge with any local chats that might not be in the API yet
          const mergedChats = mergeChats(messages, apiChats);
          setMessages(mergedChats);

          // Find highest seeker counter
          if (apiChats.length > 0) {
            const highestNumber = Math.max(
              ...apiChats.map((chat) => chat.seekerNumber || 0)
            );
            if (highestNumber > globalSeekerCounter) {
              setGlobalSeekerCounter(highestNumber);
              saveGlobalSeekerCounter(highestNumber);
            }
          }

          // Save merged chats
          saveMessages(mergedChats);
        }
      }
    } catch (error) {
      console.error("Error fetching chats from API:", error);
    }
  };

  // Mark a chat as read
  const markChatAsRead = (chatId) => {
    if (stompClient.current && stompClient.current.connected) {
      stompClient.current.publish({
        destination: "/app/mark-read",
        body: JSON.stringify({ chatId, userId: currentUserId }),
      });

      // Also update read status via REST API as backup
      markChatAsReadViaAPI(chatId);
    } else {
      // Fallback to REST API
      markChatAsReadViaAPI(chatId);
    }
  };

  // Mark a chat as read via API
  const markChatAsReadViaAPI = async (chatId) => {
    try {
      const response = await fetch(`${API_URL}/api/chats/${chatId}/read`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId: currentUserId }),
      });

      if (response.ok) {
        console.log(`Chat ${chatId} marked as read on server`);
      } else {
        console.error("Error marking chat as read:", await response.text());
      }
    } catch (error) {
      console.error("Network error marking chat as read:", error);
    }
  };

  // Merge local and API chats, preferring API data but keeping any local chats
  const mergeChats = (localChats, apiChats) => {
    const mergedMap = new Map();

    // First add all API chats to the map
    apiChats.forEach((chat) => {
      mergedMap.set(chat.id, chat);
    });

    // Then add any local chats that aren't in the API yet
    localChats.forEach((chat) => {
      if (!mergedMap.has(chat.id)) {
        mergedMap.set(chat.id, chat);
      }
    });

    // Convert map back to array and sort by timestamp (newest first)
    return Array.from(mergedMap.values()).sort(
      (a, b) => b.timestamp - a.timestamp
    );
  };

  // Save messages to AsyncStorage
  const saveMessages = async (newMessages) => {
    try {
      console.log(
        `Saving ${newMessages.length} messages for user: ${currentUserId}`
      );

      // Force the correct userId on all messages before saving
      const messagesWithUserId = newMessages.map((msg) => ({
        ...msg,
        userId: currentUserId,
        timestamp: msg.timestamp || new Date(msg.time).getTime(), // Ensure timestamp exists
      }));

      await AsyncStorage.setItem(
        `confidant_${currentUserId}_seekerMessages`,
        JSON.stringify(messagesWithUserId)
      );

      // Save processed URIs to prevent duplicates after app restart
      const urisArray = Array.from(processedAudioUris.current);
      await AsyncStorage.setItem(
        `confidant_${currentUserId}_processedAudioUris`,
        JSON.stringify(urisArray)
      );
    } catch (error) {
      console.error(`Error saving messages for user ${currentUserId}:`, error);
    }
  };

  // Save initial chat messages for a new chat
  const saveInitialChatMessages = async (chatId, initialMessages) => {
    try {
      // Ensure all messages have userId attached
      const messagesWithUserId = initialMessages.map((msg) => ({
        ...msg,
        userId: currentUserId,
      }));
      await AsyncStorage.setItem(
        `confidant_${currentUserId}_chat_messages_${chatId}`,
        JSON.stringify(messagesWithUserId)
      );
    } catch (error) {
      console.error(
        `Error saving initial chat messages for user ${currentUserId}:`,
        error
      );
    }
  };

  // Initialize by loading saved messages
  useEffect(() => {
    if (userDataLoaded && currentUserId !== "default") {
      console.log("Loading messages for user:", currentUserId);
      setIsLoading(true);
      loadMessages();
    }
  }, [currentUserId, userDataLoaded]);

  // Process new audio message from route params
  useEffect(() => {
    if (
      userDataLoaded &&
      audioUri &&
      !processedAudioUris.current.has(audioUri) &&
      isNewOpinion
    ) {
      console.log(`Processing new opinion audio:`, audioUri);

      // Add to processed URIs set
      processedAudioUris.current.add(audioUri);

      // Create a new chat with this audio
      createNewChatWithAudio(audioUri, audioDuration);
    }
  }, [audioUri, audioDuration, isNewOpinion, userDataLoaded]);

  // Create a new chat with audio message via API
  const createNewChatWithAudio = async (audioUrl, duration) => {
    try {
      // Increment global counter first
      const newCounter = await incrementGlobalSeekerCounter();

      // Determine chat name based on user type
      const chatName = isConfidant
        ? `Opinion Seeker ${newCounter}`
        : `Confidant ${newCounter}`;
      console.log("Will create chat with name:", chatName);

      // First create a new chat on the server
      const response = await fetch(`${API_URL}/api/create-audio-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: currentUserId,
          audioUrl,
          audioDuration: duration,
          seekerNumber: newCounter, // Pass the seeker number to API
          isCinfidant: isConfidant,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log("New chat created:", data);

        if (data.success) {
          // Use the seeker number from our counter
          const chatSeekerNumber = data.confidantNumber || newCounter;

          // Create local chat entry
          const newChat = {
            id: data.chatId,
            name: `Opinion Seeker ${chatSeekerNumber}`,
            message: `Audio (${duration})`,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            profilePic: require("./assets/mic_clean.png"),
            unread: 0, // 0 since this user created it
            audioUri: audioUrl,
            audioDuration: duration,
            isNew: true,
            seekerNumber: chatSeekerNumber,
            userId: currentUserId,
            timestamp: new Date().getTime(), // Add timestamp for sorting
          };

          // Add to messages list and save
          const updatedMessages = [newChat, ...messages];
          setMessages(updatedMessages);
          saveMessages(updatedMessages);

          // Create initial chat messages
          const initialChatMessages = [
            {
              id: Date.now().toString(),
              sender: "system",
              text: `New conversation started`,
              timestamp: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              senderName: "System",
              userId: currentUserId,
            },
            {
              id: Date.now().toString() + 1,
              sender: "me",
              type: "audio",
              audioUri: audioUrl,
              audioDuration: duration,
              timestamp: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              userId: currentUserId,
            },
          ];

          saveInitialChatMessages(data.chatId, initialChatMessages);

          // If we should open this chat immediately
          if (route.params?.shouldOpenSeeker) {
            navigation.navigate("ConfidantChatPage", {
              chatId: data.chatId,
              audioUri: audioUrl,
              audioDuration: duration,
              isNewChat: true,
              chatName: `Opinion Seeker ${chatSeekerNumber}`,
              seekerNumber: chatSeekerNumber,
              userId: currentUserId,
            });
          }
        }
      }
    } catch (error) {
      console.error("Error creating new chat with audio:", error);
    }
  };

  // Send a message via WebSocket
  const sendMessage = (
    chatId,
    messageContent,
    messageType = "text",
    mediaUrl = null,
    audioDuration = null
  ) => {
    if (stompClient.current && stompClient.current.connected) {
      // Generate a unique message ID
      const messageId = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Create message data
      const messageData = {
        chatId: chatId,
        messageId: messageId,
        senderId: currentUserId,
        messageContent: messageContent,
        timestamp: new Date(),
        readBy: [currentUserId], // Already read by sender
        messageType: messageType,
        mediaUrl: mediaUrl,
        audioDuration: audioDuration,
      };

      // Send via WebSocket
      stompClient.current.publish({
        destination: "/app/new-message",
        body: JSON.stringify(messageData),
      });

      return messageId;
    }
    return null;
  };
  // Send a video response
  const sendVideoResponse = async (chatId, seekerNumber) => {
    try {
      // Generate a unique message ID
      const videoMessageId = `video-response-${Date.now()}-${Math.floor(
        Math.random() * 1000
      )}`;

      // Create message data
      const messageData = {
        chatId: chatId,
        messageId: videoMessageId,
        senderId: currentUserId, // Current user is sending this
        messageContent: "Video Response",
        timestamp: new Date(),
        readBy: [currentUserId], // Already read by sender
        messageType: "video",
        mediaUrl: null, // This would be set after uploading
        mediaStatus: "pending",
      };

      // Send via WebSocket
      if (stompClient.current && stompClient.current.connected) {
        stompClient.current.publish({
          destination: "/app/new-message",
          body: JSON.stringify(messageData),
        });
      }

      // Also send via REST API as a backup
      const response = await fetch(`${API_URL}/api/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messageData),
      });

      if (response.ok) {
        console.log("Video response message created");

        // Update UI
        const updatedMessages = messages.map((msg) =>
          msg.id === chatId
            ? {
                ...msg,
                message: "Video Response",
                time: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                timestamp: new Date().getTime(), // Update timestamp for sorting
              }
            : msg
        );

        // Move this chat to the top after updating
        const chatIndex = updatedMessages.findIndex((msg) => msg.id === chatId);
        if (chatIndex > -1) {
          const chatToMove = updatedMessages.splice(chatIndex, 1)[0];
          updatedMessages.unshift(chatToMove);
        }

        setMessages(updatedMessages);
        saveMessages(updatedMessages);

        // Add to chat history
        appendMessageToExistingChat({
          ...messageData,
          sender: "me",
        });
      }
    } catch (error) {
      console.error("Error sending video response:", error);
    }
  };
  // Updated navigateToChatPage to use socket
  const navigateToChatPage = (item) => {
    // Join the chat room using STOMP
    if (stompClient.current && stompClient.current.connected) {
      joinChatRoom(item.id);
    }

    // Mark message as read when navigating to it
    if (item.unread > 0) {
      markChatAsRead(item.id);

      const updatedMessages = messages.map((msg) =>
        msg.id === item.id
          ? { ...msg, unread: 0, isNew: false, userId: currentUserId }
          : { ...msg, userId: currentUserId }
      );

      setMessages(updatedMessages);
      saveMessages(updatedMessages);
    }

    navigation.navigate("ConfidantChatPage", {
      chatId: item.id,
      audioUri: item.audioUri,
      audioDuration: item.audioDuration,
      isNewChat: item.isNew || false,
      chatName: item.name,
      seekerNumber: item.seekerNumber || 0,
      userId: currentUserId,
      onSendVideo: () => sendVideoResponse(item.id, item.seekerNumber || 0),
    });
  };

  // Filter messages - only showing messages that belong to current user and match search criteria
  const filteredMessages = messages.filter((message) => {
    const belongsToUser = message.userId === currentUserId;
    const matchesSearch =
      searchQuery === "" ||
      message.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      message.message?.toLowerCase().includes(searchQuery.toLowerCase());
    return belongsToUser && matchesSearch;
  });

  if (isLoading) {
    return (
      <View
        style={[
          ConfidantChatBoxStyles.wrapper,
          ConfidantChatBoxStyles.loadingContainer,
        ]}
      >
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={ConfidantChatBoxStyles.loadingText}>
          Loading your opinion requests...
        </Text>
      </View>
    );
  }

  return (
    <View style={ConfidantChatBoxStyles.wrapper}>
      <LinearGradient
        colors={theme.gradients.main}
        style={ConfidantChatBoxStyles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Messages Title with User ID indicator */}
        <View style={ConfidantChatBoxStyles.header}>
          <Text style={ConfidantChatBoxStyles.messagesTitle}>
            Opinion Requests{" "}
            {currentUserId !== "default" && currentUserId.includes("@")
              ? `(${currentUserId.split("@")[0]})`
              : currentUserId !== "default"
              ? `(${currentUserId})`
              : ""}
          </Text>
          <TouchableOpacity
            style={ConfidantChatBoxStyles.newMessageBtn}
            onPress={handleLogout} // Add onPress handler
          >
            {/* <TouchableOpacity style={ConfidantChatBoxStyles.newMessageBtn}> */}
            <Ionicons name="log-out-outline" size={24} color="#333" />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View style={ConfidantChatBoxStyles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#666" />
          <TextInput
            style={ConfidantChatBoxStyles.searchInput}
            placeholder="Search Opinion Requests"
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {filteredMessages.length > 0 ? (
          <>
            {/* Recent conversations label */}
            <Text style={ConfidantChatBoxStyles.recentLabel}>
              Recent Requests
            </Text>

            {/* Conversations List */}
            <FlatList
              data={filteredMessages}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    ConfidantChatBoxStyles.messageItem,
                    item.isNew && ConfidantChatBoxStyles.newMessageItem,
                  ]}
                  onPress={() => navigateToChatPage(item)}
                >
                  <View style={ConfidantChatBoxStyles.avatarContainer}>
                    <Image
                      source={item.profilePic}
                      style={ConfidantChatBoxStyles.profileImage}
                    />
                    {item.unread > 0 && (
                      <View style={ConfidantChatBoxStyles.unreadBadge}>
                        <Text style={ConfidantChatBoxStyles.unreadText}>
                          {item.unread}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={ConfidantChatBoxStyles.messageContent}>
                    <View style={ConfidantChatBoxStyles.messageHeader}>
                      <Text style={ConfidantChatBoxStyles.name}>
                        {item.name}
                      </Text>
                      <Text style={ConfidantChatBoxStyles.timeText}>
                        {item.time}
                      </Text>
                    </View>
                    <Text
                      style={ConfidantChatBoxStyles.messageText}
                      numberOfLines={1}
                    >
                      {item.message}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              keyExtractor={(item) => item.id}
              style={ConfidantChatBoxStyles.list}
              contentContainerStyle={ConfidantChatBoxStyles.listContent}
              ListEmptyComponent={
                <View style={ConfidantChatBoxStyles.emptyContainer}>
                  <Text style={ConfidantChatBoxStyles.emptyText}>
                    No opinion requests match your search
                  </Text>
                </View>
              }
            />
          </>
        ) : (
          <View style={ConfidantChatBoxStyles.emptyContainer}>
            <Image
              source={require("./assets/mic_clean.png")}
              style={ConfidantChatBoxStyles.emptyIcon}
            />
            <Text style={ConfidantChatBoxStyles.emptyTitle}>
              No Opinion Requests Yet
            </Text>
            <Text style={ConfidantChatBoxStyles.emptyText}>
              When users share opinions with you, they'll appear here
            </Text>
          </View>
        )}
      </LinearGradient>
    </View>
  );
};
const ConfidantChatBoxStyles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#F7F7F7",
  },
  container: {
    flex: 1,
    padding: 15,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingTop: 30, // Add padding at top for better spacing
  },
  messagesTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
  },
  newMessageBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 15,
    paddingHorizontal: 15,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    height: 45,
    paddingLeft: 10,
    color: "#333",
  },
  recentLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 50,
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: 15,
    marginBottom: 15,
    padding: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  newMessageItem: {
    backgroundColor: "#F0F8FF",
    borderLeftWidth: 3,
    borderLeftColor: "#4682B4",
  },
  avatarContainer: {
    position: "relative",
    marginRight: 12,
  },
  profileImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  unreadBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: "#FF6B6B",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  unreadText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "bold",
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  timeText: {
    fontSize: 12,
    color: "#888",
  },
  messageText: {
    fontSize: 14,
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 50,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    opacity: 0.5,
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#555",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    paddingHorizontal: 30,
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#555",
  },
});
export default ConfidantChatBox;
