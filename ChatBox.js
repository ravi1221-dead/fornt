import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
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

// Logger utility for consistent and informative logging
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

  api: (method, url, data, status) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][API] 🌐 ${method}:`;

    console.log(`${prefix} ${url} - Status: ${status || "pending"}`);
    if (data) {
      console.log(`Request/Response data:`, data);
    }
  },
};

// Define your API base URL
const API_BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com//api" // Physical Android device
      : "https://sayit-here.com//api" // Android emulator
    : Constants.isDevice
    ? "https://sayit-here.com/api" // Physical iOS device
    : "https://sayit-here.com/api"; // iOS simulator

Logger.info(
  "CONFIG",
  `API Base URL configured as: ${API_BASE_URL} for ${Platform.OS} (${
    Constants.isDevice ? "physical device" : "emulator/simulator"
  })`
);

// Helper functions
const formatTimeStamp = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const generateUniqueId = () =>
  `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const ChatBox = ({ defaultUserId = "default" }) => {
  const COMPONENT = "ChatBox";
  const navigation = useNavigation();
  const route = useRoute();
  const [sound, setSound] = useState();
  const [isPlaying, setIsPlaying] = useState(false);
  const [messages, setMessages] = useState([]);
  const [confidantCounter, setConfidantCounter] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(
    route.params?.userId || defaultUserId
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Route parameters
  const audioUri = route.params?.audioUri;
  const audioDuration = route.params?.audioDuration || "0:10";
  const timestamp = route.params?.timestamp || formatTimeStamp();
  const isNewRecording = route.params?.isNewRecording || false;

  // Store all processed URIs to prevent reprocessing on navigation
  const processedAudioUris = useRef(new Set());

  // Component lifecycle logging
  useEffect(() => {
    Logger.info(COMPONENT, "Component mounted with initial props", {
      defaultUserId,
      routeParams: route.params,
      audioUri,
      audioDuration,
      timestamp,
      isNewRecording,
    });

    return () => {
      Logger.info(COMPONENT, "Component unmounting");
    };
  }, []);

  // Load user data from AsyncStorage
  useEffect(() => {
    const loadUserData = async () => {
      Logger.debug(COMPONENT, "Loading user data from AsyncStorage");
      try {
        const userData = await AsyncStorage.getItem("userData");
        if (userData) {
          const parsedData = JSON.parse(userData);
          const { email } = parsedData;
          if (email) {
            Logger.info(
              COMPONENT,
              `Found user email from AsyncStorage: ${email}`
            );
            setCurrentUserId(email);
            navigation.setParams({ userId: email });
          } else {
            Logger.warn(
              COMPONENT,
              "User data found but no email present",
              parsedData
            );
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
        Logger.debug(
          COMPONENT,
          "User data loading complete, setting userDataLoaded=true"
        );
        setUserDataLoaded(true);
      }
    };

    loadUserData();
  }, []);

  // Update userId when route params change
  useEffect(() => {
    if (route.params?.userId) {
      Logger.debug(COMPONENT, `Route params userId check`, {
        current: currentUserId,
        new: route.params.userId,
        isDifferent: route.params.userId !== currentUserId,
      });

      if (route.params.userId !== currentUserId) {
        Logger.info(
          COMPONENT,
          `Updating userId from route params: ${route.params.userId}`
        );
        setCurrentUserId(route.params.userId);
      }
    }
  }, [route.params?.userId]);

  // Load chats once user data is loaded
  useEffect(() => {
    Logger.debug(COMPONENT, "User data loaded check", {
      userDataLoaded,
      currentUserId,
    });

    if (userDataLoaded && currentUserId) {
      Logger.info(
        COMPONENT,
        `User data loaded, loading chats for: ${currentUserId}`
      );
      loadChatsFromBackend();
    }
  }, [userDataLoaded, currentUserId]);

  // Process new audio recordings
  useEffect(() => {
    Logger.debug(COMPONENT, "New audio processing check", {
      userDataLoaded,
      audioUri,
      isNewRecording,
      alreadyProcessed: audioUri
        ? processedAudioUris.current.has(audioUri)
        : false,
    });

    if (userDataLoaded && audioUri && isNewRecording) {
      if (processedAudioUris.current.has(audioUri)) {
        Logger.warn(
          COMPONENT,
          `Audio URI already processed, skipping: ${audioUri}`
        );
      } else {
        Logger.info(
          COMPONENT,
          `Processing new audio for user ${currentUserId}: ${audioUri}`
        );
        processNewAudio();
      }
    }
  }, [audioUri, isNewRecording, userDataLoaded]);

  // Cleanup sound when component unmounts
  useEffect(() => {
    return sound
      ? () => {
          Logger.debug(COMPONENT, "Cleaning up sound resource");
          sound.unloadAsync();
        }
      : undefined;
  }, [sound]);

  // Load chats from backend API
  const loadChatsFromBackend = async () => {
    Logger.info(
      COMPONENT,
      `Starting loadChatsFromBackend for user: ${currentUserId}`
    );
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        Logger.warn(COMPONENT, "API request timeout, aborting fetch");
        controller.abort();
      }, 5000);

      const url = `${API_BASE_URL}/chats`;
      Logger.api("GET", url, { userId: currentUserId });

      const response = await axios.get(url, {
        params: { userId: currentUserId },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      Logger.api("GET", url, response.data, response.status);

      if (response.data?.chats) {
        const backendChats = response.data.chats;
        Logger.info(
          COMPONENT,
          `Found ${backendChats.length} chats for user ${currentUserId} from backend`
        );

        // Log first few chats for debug purposes
        if (response.data?.chats) {
          const backendChats = response.data.chats;
          Logger.info(
            COMPONENT,
            `Found ${backendChats.length} chats for user ${currentUserId} from backend`
          );

          // Deduplicate chats by chatId
          const uniqueChats = {};
          backendChats.forEach((chat) => {
            // If chat doesn't exist or this one is newer, use this one
            if (
              !uniqueChats[chat.chatId] ||
              new Date(chat.updatedAt) >
                new Date(uniqueChats[chat.chatId].updatedAt)
            ) {
              uniqueChats[chat.chatId] = chat;
            }
          });

          const uniqueChatsArray = Object.values(uniqueChats);
          Logger.info(
            COMPONENT,
            `Deduplicated to ${uniqueChatsArray.length} unique chats`
          );

          setMessages(transformBackendChats(uniqueChatsArray));
          updateConfidantCounter(uniqueChatsArray);
        }
      } else {
        Logger.info(
          COMPONENT,
          `No chats found for user ${currentUserId} in backend`
        );
        setMessages([]);
        setConfidantCounter(0);
      }

      await loadProcessedUris();
      setIsLoading(false);
    } catch (error) {
      Logger.error(
        COMPONENT,
        `Error loading chats from backend for user ${currentUserId}`,
        error
      );
      setMessages([]);
      setIsLoading(false);
    }
  };

  // Transform backend chats to frontend format
  const transformBackendChats = (backendChats) => {
    Logger.debug(
      COMPONENT,
      `Transforming ${backendChats.length} backend chats to frontend format`
    );

    const transformedChats = backendChats.map((chat) => {
      const frontendChat = {
        id: chat.chatId,
        name: chat.conversationName || `Confidant ${chat.confidantNumber}`,
        message:
          chat.lastMessagePreview ||
          `Audio (${chat.lastMessageDuration || "0:00"})`,
        time: new Date(chat.updatedAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        profilePic: require("./assets/chat_icon.png"),
        unread: chat.unreadCount || 0,
        audioUri: chat.lastMessageMediaUrl,
        audioDuration: chat.lastMessageDuration || "0:00",
        isNew: false,
        confidantNumber: chat.confidantNumber || 0,
        userId: currentUserId,
        // Add this line to ensure we have the raw timestamp for sorting
        updatedAt: new Date(chat.updatedAt),
      };

      return frontendChat;
    });

    Logger.debug(
      COMPONENT,
      `Transformed ${transformedChats.length} chats to frontend format`
    );
    return transformedChats;
  };

  // Update confidant counter based on backend data
  const updateConfidantCounter = (backendChats) => {
    Logger.debug(COMPONENT, "Updating confidant counter from backend chats", {
      chatCount: backendChats.length,
    });

    if (backendChats.length > 0) {
      const confidantNumbers = backendChats.map(
        (chat) => chat.confidantNumber || 0
      );
      const maxConfidantNumber = Math.max(...confidantNumbers, 0);

      Logger.info(
        COMPONENT,
        `Confidant numbers found: [${confidantNumbers.join(
          ", "
        )}], max: ${maxConfidantNumber}`
      );
      setConfidantCounter(maxConfidantNumber);
    } else {
      Logger.info(COMPONENT, "No chats found, keeping confidant counter at 0");
    }
  };

  // Load processed URIs from AsyncStorage
  const loadProcessedUris = async () => {
    Logger.debug(COMPONENT, "Loading processed URIs from AsyncStorage");
    try {
      const storageKey = `user_${currentUserId}_processedAudioUris`;
      const savedProcessedUris = await AsyncStorage.getItem(storageKey);

      if (savedProcessedUris) {
        const parsedUris = JSON.parse(savedProcessedUris);
        processedAudioUris.current = new Set(parsedUris);
        Logger.info(
          COMPONENT,
          `Loaded ${parsedUris.length} processed URIs from storage`
        );
      } else {
        Logger.info(
          COMPONENT,
          "No processed URIs found in storage, initializing empty set"
        );
        processedAudioUris.current = new Set();
      }
    } catch (error) {
      Logger.error(
        COMPONENT,
        "Error loading processed URIs from AsyncStorage",
        error
      );
      processedAudioUris.current = new Set();
    }
  };

  const checkChatExists = async (audioUri) => {
    Logger.info(
      COMPONENT,
      `Checking if chat with audio ${audioUri} already exists`
    );
    try {
      const url = `${API_BASE_URL}/chats/check`;
      Logger.api("GET", url, { userId: currentUserId, audioUri });

      const response = await axios.get(url, {
        params: { userId: currentUserId, audioUri },
      });

      Logger.api("GET", url, response.data, response.status);

      if (response.data?.exists) {
        Logger.info(
          COMPONENT,
          `Chat with audio ${audioUri} already exists with ID: ${response.data.chatId}`
        );
        return response.data.chatId;
      }

      Logger.info(COMPONENT, `No existing chat found with audio ${audioUri}`);
      return null;
    } catch (error) {
      Logger.error(
        COMPONENT,
        `Error checking if chat exists for audio ${audioUri}`,
        error
      );
      return null;
    }
  };

  // Save processed URIs to AsyncStorage
  const saveProcessedUris = async () => {
    Logger.debug(COMPONENT, "Saving processed URIs to AsyncStorage");
    try {
      const storageKey = `user_${currentUserId}_processedAudioUris`;
      const urisArray = Array.from(processedAudioUris.current);

      Logger.info(
        COMPONENT,
        `Saving ${urisArray.length} processed URIs to storage`
      );
      await AsyncStorage.setItem(storageKey, JSON.stringify(urisArray));

      Logger.debug(COMPONENT, "Successfully saved processed URIs");
    } catch (error) {
      Logger.error(
        COMPONENT,
        "Error saving processed URIs to AsyncStorage",
        error
      );
    }
  };

  // Process a new audio recording
  const processNewAudio = async () => {
    Logger.info(COMPONENT, `Processing new audio: ${audioUri}`);
    try {
      // First check if URI is already in our processed set
      if (processedAudioUris.current.has(audioUri)) {
        Logger.warn(
          COMPONENT,
          `Audio URI already processed locally, skipping: ${audioUri}`
        );
        return;
      }

      const existingChatId = await checkChatExists(audioUri);
      if (existingChatId) {
        Logger.warn(
          COMPONENT,
          `Chat with audio ${audioUri} already exists on server with ID: ${existingChatId}`
        );

        // Mark as processed locally
        processedAudioUris.current.add(audioUri);
        await saveProcessedUris();

        // Refresh chats to show the existing chat
        await loadChatsFromBackend();
        return;
      }

      // ADDED: Upload the audio file to S3 first
      Logger.info(COMPONENT, "Uploading audio file to S3 before creating chat");
      const s3AudioUrl = await uploadAudioToS3(audioUri);
      Logger.info(
        COMPONENT,
        `Audio uploaded successfully, got S3 URL: ${s3AudioUrl}`
      );

      // Mark URI as processed to prevent duplicate processing
      processedAudioUris.current.add(audioUri);
      await saveProcessedUris();
      Logger.debug(
        COMPONENT,
        "Added URI to processed set and saved to storage"
      );

      // First, get current confidant count to determine the next number
      const nextConfidantNumber = confidantCounter + 1;
      Logger.info(
        COMPONENT,
        `Creating new confidant with number: ${nextConfidantNumber}`,
        {
          currentCounter: confidantCounter,
          nextCounter: nextConfidantNumber,
        }
      );

      // Generate unique chat ID
      const newChatId = `user_${currentUserId}_confidant-${Date.now()}`;
      Logger.debug(COMPONENT, `Generated new chat ID: ${newChatId}`);

      // MODIFIED: Use the S3 audio URL instead of the local file URI
      Logger.info(COMPONENT, "Creating new chat in backend", {
        chatId: newChatId,
        audioUri: s3AudioUrl, // Use the S3 URL here
        confidantNumber: nextConfidantNumber,
      });

      // MODIFIED: Pass the S3 URL to createNewChatInBackend
      const finalChatId = await createNewChatInBackend(
        newChatId,
        s3AudioUrl,
        audioDuration,
        nextConfidantNumber
      );

      if (finalChatId) {
        Logger.info(
          COMPONENT,
          `Chat created successfully with ID: ${finalChatId}, creating initial audio message`
        );

        // MODIFIED: Use the S3 URL in the initial audio message
        await createInitialAudioMessage(finalChatId, s3AudioUrl);

        // Update local confidant counter
        Logger.debug(
          COMPONENT,
          `Updating local confidant counter to: ${nextConfidantNumber}`
        );
        setConfidantCounter(nextConfidantNumber);

        // Refresh chats from backend to show the new chat
        Logger.info(
          COMPONENT,
          "Refreshing chats from backend after creating new chat"
        );
        await loadChatsFromBackend();
      } else {
        Logger.error(
          COMPONENT,
          "Failed to create new chat in backend, no finalChatId returned"
        );
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error processing new audio", error);
      // Remove from processed set to allow retry
      processedAudioUris.current.delete(audioUri);
      Logger.debug(
        COMPONENT,
        `Removed ${audioUri} from processed set to allow retry`
      );
      await saveProcessedUris();
    }
  };

  // Create a new chat in the backend with confidant number
  const createNewChatInBackend = async (
    chatId,
    audioUri,
    audioDuration,
    confidantNumber
  ) => {
    Logger.info(COMPONENT, `Creating new chat in backend with ID: ${chatId}`);
    try {
      // FIXED: Added id field to ensure primary key is set for DynamoDB
      const chatData = {
        id: chatId, // Add this primary key field for DynamoDB
        chatId: chatId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        participants: [currentUserId, `confidant-auto`],
        conversationName: `Confidant ${confidantNumber}`,
        conversationType: "audio",
        lastMessagePreview: `Audio (${audioDuration})`,
        lastMessageType: "audio",
        lastMessageMediaUrl: audioUri, // This will now be the S3 URL
        lastMessageDuration: audioDuration,
        unreadCount: 1,
        userId: currentUserId,
        confidantNumber: confidantNumber,
        // Make sure this is set to true for new chats
        isNew: true,
      };

      const url = `${API_BASE_URL}/chats`;
      Logger.api("POST", url, chatData);

      const response = await axios.post(url, chatData);
      Logger.api("POST", url, response.data, response.status);

      if (response.data?.success) {
        Logger.info(COMPONENT, "Chat created successfully in backend", {
          chatId: response.data.chatId || chatId,
          confidantNumber: response.data.confidantNumber || confidantNumber,
        });

        if (response.data.confidantNumber) {
          setConfidantCounter(response.data.confidantNumber);
          Logger.debug(
            COMPONENT,
            `Updated confidant counter from response: ${response.data.confidantNumber}`
          );
        }

        return response.data.chatId || chatId;
      } else {
        Logger.error(
          COMPONENT,
          "Failed to create chat in backend",
          response.data
        );
        return null;
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error creating chat in backend", error);
      return null;
    }
  };

  // Create just the initial audio message without welcome texts
  const createInitialAudioMessage = async (chatId, s3AudioUrl) => {
    Logger.info(
      COMPONENT,
      `Creating initial audio message for chat: ${chatId}`
    );
    try {
      // Only create the audio message, no initial text messages
      const audioMessage = {
        id: Date.now().toString(),
        sender: "me",
        type: "audio",
        audioUri: s3AudioUrl || audioUri, // Use S3 URL if provided, fall back to local URI
        audioDuration: audioDuration,
      };

      Logger.debug(COMPONENT, "Audio message data", audioMessage);

      // Create audio message in backend
      const success = await createMessageInBackend(chatId, audioMessage);

      if (success) {
        Logger.info(
          COMPONENT,
          `Successfully created initial audio message in backend for chat: ${chatId}`
        );
      } else {
        Logger.warn(
          COMPONENT,
          `Failed to create initial audio message in backend for chat: ${chatId}`
        );
      }

      return success;
    } catch (error) {
      Logger.error(
        COMPONENT,
        `Error creating initial audio message for chat: ${chatId}`,
        error
      );
      throw error;
    }
  };

  // Upload audio file to S3 via the backend API
  const uploadAudioToS3 = async (audioUri) => {
    Logger.info(COMPONENT, `Uploading audio to S3: ${audioUri}`);
    try {
      const formData = new FormData();

      const uriParts = audioUri.split("/");
      const fileName = uriParts[uriParts.length - 1];

      // Send the M4A file - backend will handle conversion
      formData.append("file", {
        uri: Platform.OS === "ios" ? audioUri.replace("file://", "") : audioUri,
        type: "audio/m4a", // Keep this as M4A
        name: fileName,
      });

      Logger.debug(COMPONENT, "Sending M4A file to backend for conversion", {
        fileName,
        endpoint: `${API_BASE_URL}/audio/upload`,
      });

      const response = await axios.post(
        `${API_BASE_URL}/audio/upload`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          timeout: 60000, // Increase timeout for conversion process (60 seconds)
        }
      );

      if (response.status === 200 && response.data.url) {
        Logger.info(COMPONENT, "Audio converted and uploaded successfully", {
          originalFormat: "M4A",
          convertedFormat: "MP3",
          s3Url: response.data.url,
        });
        return response.data.url; // This will now be the MP3 URL
      } else {
        throw new Error("Unexpected response from server");
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error uploading and converting audio", error);
      throw error;
    }
  };

  // Create a message in the backend
  const createMessageInBackend = async (chatId, message) => {
    Logger.info(COMPONENT, `Creating message in backend for chat: ${chatId}`, {
      messageId: message.id,
      type: message.type,
    });

    try {
      const messageData = {
        id: message.id, // FIXED: Added id field for DynamoDB primary key
        chatId: chatId,
        messageId: message.id,
        senderId: message.sender === "me" ? currentUserId : `confidant-auto`,
        messageContent: message.text || "",
        timestamp: new Date().toISOString(),
        readBy: [],
        messageType: message.type || "text",
        mediaUrl: message.audioUri || null,
        mediaStatus: message.audioUri ? "completed" : null,
        audioDuration: message.audioDuration || null,
      };

      const url = `${API_BASE_URL}/messages`;
      Logger.api("POST", url, messageData);

      const response = await axios.post(url, messageData);
      Logger.api("POST", url, response.data, response.status);

      if (response.data?.success) {
        Logger.info(
          COMPONENT,
          `Message created successfully in backend for chat: ${chatId}`
        );
        return true;
      } else {
        Logger.warn(
          COMPONENT,
          `Failed to create message in backend for chat: ${chatId}`,
          response.data
        );
        return false;
      }
    } catch (error) {
      Logger.error(
        COMPONENT,
        `Error creating message in backend for chat: ${chatId}`,
        error
      );
      return false;
    }
  };

  // Mark message as read in backend
  const markMessageAsReadInBackend = async (chatId) => {
    Logger.info(
      COMPONENT,
      `Marking messages as read in backend for chat: ${chatId}`
    );
    try {
      const url = `${API_BASE_URL}/chats/${chatId}/read`;
      const data = { userId: currentUserId };
      Logger.api("PUT", url, data);

      const response = await axios.put(url, data);
      Logger.api("PUT", url, response.data, response.status);

      if (response.data?.success) {
        Logger.info(
          COMPONENT,
          `Successfully marked messages as read for chat: ${chatId}`
        );
        return true;
      } else {
        Logger.warn(
          COMPONENT,
          `Failed to mark messages as read for chat: ${chatId}`,
          response.data
        );
        return false;
      }
    } catch (error) {
      Logger.error(
        COMPONENT,
        `Error marking messages as read for chat: ${chatId}`,
        error
      );
      return false;
    }
  };

  // Navigate to chat page
  const navigateToChatPage = (item) => {
    Logger.info(COMPONENT, `Navigating to chat page`, {
      chatId: item.id,
      chatName: item.name,
      confidantNumber: item.confidantNumber || 1,
      hasUnread: item.unread > 0,
    });

    navigation.navigate("ChatPage", {
      chatId: item.id,
      audioUri: item.audioUri,
      audioDuration: item.audioDuration,
      isNewChat: item.isNew || false,
      chatName: item.name,
      confidantNumber: item.confidantNumber || 1,
      userId: currentUserId,
    });

    // Mark message as read
    if (item.unread > 0) {
      Logger.debug(
        COMPONENT,
        `Chat has ${item.unread} unread messages, marking as read`
      );
      markMessageAsReadInBackend(item.id);

      // Update UI immediately
      Logger.debug(
        COMPONENT,
        "Updating local message state to reflect read status"
      );
      const updatedMessages = messages.map((msg) =>
        msg.id === item.id ? { ...msg, unread: 0, isNew: false } : msg
      );

      setMessages(updatedMessages);
    }
  };

  // Update your sorting function in the ChatBox component
  const sortedMessages = [...messages].sort((a, b) => {
    // First prioritize chats marked as "new"
    if (a.isNew && !b.isNew) return -1;
    if (!a.isNew && b.isNew) return 1;

    // Then sort by actual timestamp objects if available
    if (a.updatedAt && b.updatedAt) {
      // Convert string timestamps to Date objects if they aren't already
      const aDate =
        a.updatedAt instanceof Date ? a.updatedAt : new Date(a.updatedAt);
      const bDate =
        b.updatedAt instanceof Date ? b.updatedAt : new Date(b.updatedAt);
      // Sort newest first
      return bDate - aDate;
    }

    // Fallback to time string comparison if no timestamp objects
    const aTimeParts = a.time.split(":").map(Number);
    const bTimeParts = b.time.split(":").map(Number);

    // Compare hours
    if (aTimeParts[0] !== bTimeParts[0]) {
      return bTimeParts[0] - aTimeParts[0]; // Descending order (newer first)
    }

    // Compare minutes if hours are the same
    return bTimeParts[1] - aTimeParts[1]; // Descending order (newer first)
  });

  // Then use sortedMessages for filtering
  const filteredMessages = sortedMessages.filter((message) => {
    const matchesSearch =
      searchQuery === "" ||
      message.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      message.message?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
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
