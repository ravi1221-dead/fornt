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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { theme, globalStyles } from "./GlobalStyles";
import { webSocketManager } from "./WebSocketManager";
import { RFValue } from "react-native-responsive-fontsize";
// import * as SplashScreen from "expo-splash-screen";
// SplashScreen.preventAutoHideAsync();

export const BASE_URL =
  Platform.OS === "android"
    ? Constants.isDevice
      ? "https://sayit-here.com/" // Physical Android device
      : "https://sayit-here.com/" // Android emulator
    : Constants.isDevice
    ? "https://sayit-here.com/" // Physical iOS device
    : "https://sayit-here.com/"; // iOS simulator

export const API_URL = BASE_URL;
export const API_BASE_URL = `${BASE_URL}/api`;

// Key for global seeker counter
const GLOBAL_SEEKER_COUNTER_KEY = "global_seeker_counter";

const ConfidantChatBox = ({ defaultUserId = "default" }) => {
  const navigation = useNavigation();
  const stompClient = useRef(null);
  const route = useRoute();
  const [messages, setMessages] = useState([]);
  const [globalSeekerCounter, setGlobalSeekerCounter] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(
    route.params?.userId || defaultUserId
  );
  const [searchQuery, setSearchQuery] = useState("");

  // //App readiness state
  // const [isAppReady, setIsAppReady] = useState(false);

  // Initialize app - similar to HomePage
  useEffect(() => {
    const initializeConfidantApp = async () => {
      try {
        console.log("[ConfidantChatBox] Starting app initialization");

        // Add small delay to ensure component is ready
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Load user data first
        const userData = await AsyncStorage.getItem("userData");
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          console.log("[ConfidantChatBox] User data loaded:", parsedUserData);

          const userEmail = parsedUserData.email;
          if (userEmail) {
            console.log("[ConfidantChatBox] Found user email:", userEmail);
            setCurrentUserId(userEmail);
            navigation.setParams({ userId: userEmail });
          }
        }

        setUserDataLoaded(true);

        // Mark app as ready and hide splash screen
        console.log(
          "[ConfidantChatBox] All initialization complete, hiding splash screen"
        );
        setIsAppReady(true);

        //await SplashScreen.hideAsync();
        console.log("[ConfidantChatBox] Splash screen hidden successfully");
      } catch (error) {
        console.error("[ConfidantChatBox] Error during initialization:", error);
        // Even on error, show the app
        setUserDataLoaded(true);
        setIsAppReady(true);
        // try {
        //   await SplashScreen.hideAsync();
        // } catch (splashError) {
        //   console.error(
        //     "[ConfidantChatBox] Error hiding splash screen:",
        //     splashError
        //   );
        // }
      }
    };

    initializeConfidantApp();
  }, []);
  //Logout function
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

  // // Load user data from AsyncStorage
  // useEffect(() => {
  //   const loadUserData = async () => {
  //     try {
  //       console.log("Loading user data, current userId:", currentUserId);
  //       console.log("Route params:", route.params);

  //       const userData = await AsyncStorage.getItem("userData");
  //       if (userData) {
  //         const parsedUserData = JSON.parse(userData);
  //         console.log("Loaded user data:", parsedUserData);

  //         // Use the email as the userId if available
  //         const userEmail = parsedUserData.email;
  //         if (userEmail) {
  //           console.log("Found user email from AsyncStorage:", userEmail);
  //           setCurrentUserId(userEmail);
  //           // Also update route params to maintain consistency
  //           navigation.setParams({ userId: userEmail });
  //         }
  //       }

  //       // Check if this is the confidant user based on email
  //       if (currentUserId === "user4@gmail.com") {
  //         console.log("This is the confidant user");
  //       }

  //       setUserDataLoaded(true);
  //     } catch (error) {
  //       console.error("Error loading user data:", error);
  //       setUserDataLoaded(true);
  //     }
  //   };

  //   loadUserData();
  // }, []);

  // Check for userType updates from route params
  useEffect(() => {
    if (route.params?.userType === "confidant") {
      console.log("Setting fixed confidant user ID");
      setCurrentUserId("user4@gmail.com");
      navigation.setParams({ userId: "user4@gmail.com" });
    }
  }, [route.params?.userType]);

  // WebSocket connection for real-time chat list updates
  useEffect(() => {
    const initializeWebSocket = async () => {
      try {
        // Register callback for confidant chat list updates
        webSocketManager.registerMessageCallback(
          "confidant-chatbox",
          (data, callbackId) => {
            console.log(
              `📨 Real-time message received in ${callbackId}:`,
              data
            );

            if (data.type === "new_message") {
              const isIncomingMessage = data.senderId !== currentUserId;

              // Show notification only for incoming messages
              if (isIncomingMessage) {
                console.log(
                  `📨 Incoming ${
                    data.messageType || "text"
                  } message notification from ${data.senderId}`
                );
                // Add your notification display logic here
                // showNotification(`New opinion request from ${data.senderName || 'Someone'}`, data.messageContent || 'Audio message');
              }

              // Update chat list for any message
              updateConfidantChatListWithNewMessage(data);
            } else if (data.type === "new_chat_created") {
              // ✅ CRITICAL FIX: Handle new chat creation
              console.log(`🆕 New chat created notification received:`, data);
              handleNewChatCreatedForConfidant(data);
            }
          }
        );

        // Connect to WebSocket if not already connected
        if (!webSocketManager.isSocketConnected()) {
          const connected = await webSocketManager.connect();
          if (connected) {
            console.log(
              "✅ WebSocket connected for confidant chat list updates"
            );
            // ✅ CRITICAL: Send a join message to ensure we receive broadcasts
            webSocketManager.sendMessage({
              type: "join_user",
              userId: currentUserId,
            });
          }
        } else {
          console.log(
            "✅ WebSocket already connected, using existing connection"
          );
        }
      } catch (error) {
        console.error(
          "❌ Failed to initialize WebSocket for confidant chat list:",
          error
        );
      }
    };

    if (currentUserId && currentUserId !== "default") {
      initializeWebSocket();
    }

    // Cleanup on unmount
    return () => {
      webSocketManager.unregisterMessageCallback("confidant-chatbox");
      webSocketManager.setCurrentChatId(null);
    };
  }, [currentUserId]);

  // ✅ NEW FUNCTION: Handle new chat creation specifically for confidant
  const handleNewChatCreatedForConfidant = (data) => {
    console.log("🆕 Handling new chat creation for confidant", {
      chatId: data.chatId,
      conversationName: data.conversationName,
      senderId: data.senderId,
      currentUserId: currentUserId,
      globalRecordingNumber: data.globalRecordingNumber,
      recordingNumber: data.recordingNumber
    });

    // Only add chat if current user is NOT the creator (to avoid duplicates)
    const isMyChat = data.senderId === currentUserId;

    if (!isMyChat) {
      setMessages((prevMessages) => {
        // Check if chat already exists
        const existingChatIndex = prevMessages.findIndex(chat => chat.id === data.chatId);
    
        if (existingChatIndex >= 0) {
          console.log("Chat already exists in confidant list, skipping");
          return prevMessages;
        }

        // ✅ Use globalRecordingNumber for confidant display
        const globalNumber = data.globalRecordingNumber || data.recordingNumber;
        const displayName = `Opinion Seeker ${globalNumber}`
      
        const newChat = {
          id: data.chatId,
          name: displayName,
          message: data.messageType === 'audio' ? `Audio (${data.duration || '0:00'})` : 'New chat created',
          time: new Date(data.timestamp || data.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          }),
          profilePic: require('./assets/chat_icon.png'),
          unread: 1, // Mark as unread for confidant
          audioUri: data.messageType === "audio" ? data.mediaUrl : null,
          audioDuration: data.messageType === "audio" ? data.duration : "0:00",
          isNew: true, // Mark as new
          seekerNumber: globalNumber, // ✅ Use global sequential number
          userId: currentUserId,
          timestamp: new Date(data.timestamp || data.createdAt).getTime(),
        };
  
        console.log(`✅ Adding new chat to confidant list: ${displayName} (Global #${globalNumber})`);
  
        // Add to beginning of list
        const updatedMessages = [newChat, ...prevMessages];
        updatedMessages.sort((a, b) => b.seekerNumber - a.seekerNumber);
    
        // Save updated messages
        saveMessages(updatedMessages);

        // Update global counter if this number is higher
        if (globalNumber > globalSeekerCounter) {
          setGlobalSeekerCounter(globalNumber);
          saveGlobalSeekerCounter(globalNumber);
        }
  
        return updatedMessages;
      });
    } else {
      console.log("Chat created by current user (confidant), not adding to avoid duplicate");
    }
  };

  // new function to update confidant chat list
  const updateConfidantChatListWithNewMessage = (data) => {
    console.log("Updating confidant chat list with new message", {
      chatId: data.chatId,
      messageType: data.messageType,
      senderId: data.senderId,
      globalRecordingNumber: data.globalRecordingNumber
    });

    setMessages((prevMessages) => {
      // Find the chat that this message belongs to
      const existingChatIndex = prevMessages.findIndex(
        (chat) => chat.id === data.chatId
      );

      if (existingChatIndex >= 0) {
        // Update existing chat
        const updatedMessages = [...prevMessages];
        const existingChat = updatedMessages[existingChatIndex];

        // Update last message preview based on message type
        let lastMessagePreview = "";
        switch (data.messageType) {
          case "text":
            lastMessagePreview = data.messageContent || "Text message";
            break;
          case "audio":
            lastMessagePreview = `Audio (${data.duration || "0:00"})`;
            break;
          case "video":
            lastMessagePreview = "Video Response";
            break;
          default:
            lastMessagePreview = "New message";
        }

        // Update the existing chat
        updatedMessages[existingChatIndex] = {
          ...existingChat,
          message: lastMessagePreview,
          time: new Date(data.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          audioUri:
            data.messageType === "audio"
              ? data.mediaUrl
              : existingChat.audioUri,
          audioDuration:
            data.messageType === "audio"
              ? data.duration
              : existingChat.audioDuration,
          // Only increment unread count for incoming messages
          unread:
            data.senderId !== currentUserId
              ? (existingChat.unread || 0) + 1
              : existingChat.unread || 0,
          isNew: data.senderId !== currentUserId,
          timestamp: new Date(data.timestamp).getTime(), // Update timestamp for sorting
        };

        // Sort by global recording number to maintain proper sequence
        updatedMessages.sort((a, b) => b.seekerNumber - a.seekerNumber);
      
        return updatedMessages;
      } else {
        // New chat - refresh the list
        console.warn("Received message for unknown chat, refreshing chat list");
        fetchChatsFromAPI(); // Use your existing API fetch function
        return prevMessages;
      }
    });
  };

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
    if (currentUserId === 'default') return;
  
    try {
      const response = await fetch(`${API_URL}/api/chats?userId=${currentUserId}`);
    
      if (response.ok) {
        const data = await response.json();
      
        if (data.success && data.chats && data.chats.length > 0) {
          console.log(`Fetched ${data.chats.length} chats from API for confidant`);
        
          // Convert API format to our internal format
          // For confidants, use globalRecordingNumber instead of recordingNumber
          const apiChats = data.chats.map(chat => ({
            id: chat.chatId,
            name: `Opinion Seeker ${chat.globalRecordingNumber || chat.recordingNumber}`,
            message: chat.lastMessagePreview || 'No messages yet',
            time: new Date(chat.updatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
            profilePic: require('./assets/chat_icon.png'),
            unread: chat.unreadCount || 0,
            audioUri: chat.lastMessageMediaUrl,
            audioDuration: chat.lastMessageDuration,
            isNew: false,
            seekerNumber: chat.globalRecordingNumber || chat.recordingNumber, 
            userId: currentUserId,
            timestamp: new Date(chat.updatedAt).getTime()
          }));

          // Sort by global recording number to maintain proper sequence
          apiChats.sort((a, b) => b.seekerNumber - a.seekerNumber);
        
          // Merge with any local chats that might not be in the API yet
          const mergedChats = mergeChats(messages, apiChats);
          setMessages(mergedChats);
        
          // Find highest global seeker counter for confidants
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
      console.error('Error fetching chats from API for confidant:', error);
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
      // For confidants, increment global counter (this should rarely happen as confidants don't usually create chats)
      const newCounter = await incrementGlobalSeekerCounter();   
    
      console.log("Confidant creating chat with global counter:", newCounter);
    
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
          recordingNumber: newCounter,  // Pass the global counter
          isConfidant: true  // Indicate this is a confidant user
        }),
      });
    
      if (response.ok) {
        const data = await response.json();
        console.log('New chat created by confidant:', data);
      
        if (data.success) {
          // Use the global sequential number for confidant's chat
          const chatSeekerNumber = data.recordingNumber || newCounter;
        
          // Create local chat entry - confidants see "Opinion Seeker X" naming
          const newChat = {
            id: data.chatId,
            name: `Opinion Seeker ${chatSeekerNumber}`,
            message: `Audio (${duration})`,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            profilePic: require("./assets/chat_icon.png"),
            unread: 0, // 0 since this user created it
            audioUri: audioUrl,
            audioDuration: duration,
            isNew: true,
            seekerNumber: chatSeekerNumber, // Global sequential number
            userId: currentUserId,
            timestamp: new Date().getTime()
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
      console.error('Error creating new chat with audio for confidant:', error);
    }
  };

  // Updated navigateToChatPage to use socket
  const navigateToChatPage = (item) => {
    // Set current chat ID for WebSocket manager
    webSocketManager.setCurrentChatId(item.id);

    // Only mark as read and update UI if there are actually unread messages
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

    // Navigate without updating timestamp/position if no unread messages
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
  // // Return null while app is not ready - keep splash screen showing
  // if (!isAppReady) {
  //   return null;
  // }
  // Return null while loading (no splash screen handling needed)
  // if (!userDataLoaded) {
  //   return null;
  // }

  // if (isLoading) {
  //   return (
  //     <View
  //       style={[
  //         ConfidantChatBoxStyles.wrapper,
  //         ConfidantChatBoxStyles.loadingContainer,
  //       ]}
  //     >
  //       <ActivityIndicator size="large" color="#ADD8E6" />
  //       <Text style={ConfidantChatBoxStyles.loadingText}>
  //         Loading your opinion requests...
  //       </Text>
  //     </View>
  //   );
  // }
  // Show loading while data is being loaded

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
            Opinion Requests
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
              source={require("./assets/chat_icon.png")}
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
    padding: RFValue(10), // 15 × 0.65
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(10), // 16 × 0.65
    paddingTop: RFValue(20), // 30 × 0.65
  },
  messagesTitle: {
    fontSize: RFValue(16), // 24 × 0.65
    fontWeight: "700",
    color: "#333",
  },
  newMessageBtn: {
    width: RFValue(26), // 40 × 0.65
    height: RFValue(26), // 40 × 0.65
    borderRadius: RFValue(13), // 20 × 0.65
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1) },
    shadowOpacity: 0.2,
    shadowRadius: RFValue(1),
    elevation: 2,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: RFValue(10), // 15 × 0.65
    paddingHorizontal: RFValue(10), // 15 × 0.65
    marginBottom: RFValue(10), // 15 × 0.65
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1) },
    shadowOpacity: 0.1,
    shadowRadius: RFValue(1),
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    height: RFValue(29), // 45 × 0.65
    paddingLeft: RFValue(7), // 10 × 0.65
    color: "#333",
  },
  recentLabel: {
    fontSize: RFValue(10), // 16 × 0.65
    fontWeight: "600",
    color: "#555",
    marginBottom: RFValue(7), // 10 × 0.65
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: RFValue(13), // 20 × 0.65
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: RFValue(10), // 15 × 0.65
    marginBottom: RFValue(7), // 10 × 0.65
    padding: RFValue(7), // 10 × 0.65
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1) },
    shadowOpacity: 0.1,
    shadowRadius: RFValue(1),
    elevation: 1,
  },
  newMessageItem: {
    backgroundColor: "#F0F8FF",
    borderLeftWidth: RFValue(2), // 3 × 0.65
    borderLeftColor: "#4682B4",
  },
  avatarContainer: {
    position: "relative",
    marginRight: RFValue(8), // 12 × 0.65
  },
  profileImage: {
    width: RFValue(33), // 50 × 0.65
    height: RFValue(33), // 50 × 0.65
    borderRadius: RFValue(16), // 25 × 0.65
  },
  unreadBadge: {
    position: "absolute",
    top: RFValue(-3), // -5 × 0.65
    right: RFValue(-3), // -5 × 0.65
    backgroundColor: "#FF6B6B",
    borderRadius: RFValue(7), // 10 × 0.65
    minWidth: RFValue(13), // 20 × 0.65
    height: RFValue(13), // 20 × 0.65
    justifyContent: "center",
    alignItems: "center",
  },
  unreadText: {
    color: "#FFF",
    fontSize: RFValue(8), // 12 × 0.65
    fontWeight: "bold",
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(3), // 4 × 0.65
  },
  name: {
    fontSize: RFValue(10), // 16 × 0.65
    fontWeight: "600",
    color: "#333",
  },
  timeText: {
    fontSize: RFValue(8), // 12 × 0.65
    color: "#888",
  },
  messageText: {
    fontSize: RFValue(9), // 14 × 0.65
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: RFValue(33), // 50 × 0.65
  },
  emptyIcon: {
    width: RFValue(52), // 80 × 0.65
    height: RFValue(52), // 80 × 0.65
    opacity: 0.5,
    marginBottom: RFValue(13), // 20 × 0.65
  },
  emptyTitle: {
    fontSize: RFValue(12), // 18 × 0.65
    fontWeight: "600",
    color: "#555",
    marginBottom: RFValue(5), // 8 × 0.65
  },
  emptyText: {
    fontSize: RFValue(9), // 14 × 0.65
    color: "#888",
    textAlign: "center",
    paddingHorizontal: RFValue(20), // 30 × 0.65
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: RFValue(7), // 10 × 0.65
    fontSize: RFValue(10), // 16 × 0.65
    color: "#555",
  },
});
export default ConfidantChatBox;
