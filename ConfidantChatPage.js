import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  Stylesheet, 
  FlatList, 
  TouchableOpacity, 
  Image, 
  ActivityIndicator,
  SafeAreaView,
  Alert,
  TextInput,
  Keyboard,
  Platform
} from 'react-native';
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons, FontAwesome5 } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
// import { Platform } from 'react-native';
import { theme, globalStyles, ChatPageStyles } from './GlobalStyles';
import Constants from 'expo-constants';

// Define your API base URL - use environment variables in production
// Define your API base URL
const API_BASE_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'http://192.168.1.6:8080/api'  // Physical Android device
    : 'http://10.0.2.2:8080/api'      // Android emulator
  : Constants.isDevice
    ? 'http://192.168.1.6:8080/api'   // Physical iOS device
    : 'http://localhost:8080/api';    // iOS simulator

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 second timeout
  headers: {
    'Content-Type': 'application/json',
  }
});
// Add request interceptor for logging and auth
api.interceptors.request.use(
  config => {
    console.log(`API Request: ${config.method.toUpperCase()} ${config.url}`);
    return config;
  },
  error => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for logging and error handling
api.interceptors.response.use(
  response => {
    console.log(`API Response: ${response.status} from ${response.config.url}`);
    return response;
  },
  error => {
    console.error(`API Response Error: ${error.config?.url || 'unknown endpoint'}`, error.response?.data || error.message);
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
  const userId = route.params?.userId || 'default';
  
  // State variables
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingInstance, setRecordingInstance] = useState(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [isOffline, setIsOffline] = useState(false);
  const [textMessage, setTextMessage] = useState('');
  const [isSendingText, setIsSendingText] = useState(false);
  
  // Refs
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

  // Process offline message queue when coming back online
  useEffect(() => {
    if (!isOffline && messageQueue.length > 0) {
      processMessageQueue();
    }
  }, [isOffline, messageQueue]);

  // Process pending messages
  const processMessageQueue = async () => {
    if (messageQueue.length === 0) return;

    console.log(`Processing message queue, ${messageQueue.length} items pending`);
    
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
        setMessageQueue(prev => [...prev, message]);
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
      
      const response = await api.get('/messages', {
        params: { chatId, userId }
      });
      
      if (response.data && response.data.messages) {
        const backendMessages = response.data.messages;
        console.log(`Loaded ${backendMessages.length} messages from backend for chat ${chatId}`);
        
        // Transform backend messages to match frontend structure
        const transformedMessages = backendMessages.map(msg => ({
          id: msg.messageId || Date.now().toString(),
          sender: msg.senderId === userId ? 'me' : 'other',
          text: msg.messageContent || "",
          type: msg.messageType || "text",
          audioUri: msg.mediaUrl || null,
          audioDuration: msg.audioDuration || "0:00",
          timestamp: new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
          senderName: msg.senderId === userId ? 'You' : chatName,
          profilePic: require('/Users/ravis/SayItHere/assets/mic.png'),
          userId: userId
        }));
        
        if (isMountedRef.current) {
          setMessages(transformedMessages);
          setIsLoading(false);
          setIsOffline(false);
        }
        
        // Save locally as backup
        await AsyncStorage.setItem(`user_${userId}_chat_messages_${chatId}`, JSON.stringify(transformedMessages));
        
        // Mark all messages as read in the backend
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
      const savedMessages = await AsyncStorage.getItem(`user_${userId}_chat_messages_${chatId}`);
      
      if (savedMessages) {
        const parsedMessages = JSON.parse(savedMessages);
        console.log(`Loaded ${parsedMessages.length} messages from local storage for chat ${chatId}`);
        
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
        await api.post('/chats', {
          chatId: chatIdToUse,
          participants: [userId, `confidant-${confidantNumber}`],
          conversationName: chatName,
          conversationType: 'audio',
          userId: userId,
          confidantNumber: confidantNumber
        });
        console.log(`Created new chat with ID ${chatIdToUse} in backend`);
      } catch (error) {
        console.error('Error creating chat in backend:', error);
        setNetworkError(true);
        setIsOffline(true);
        startNetworkRetryTimer();
      }
    } else {
      console.log('Offline: Chat will be created when connection is restored');
    }
    
    // Initialize with empty array
    let initialMessages = [];
    
    // Add initial audio message if provided
    if (initialAudioUri) {
      initialMessages.push({
        id: `msg-initial-audio-${Date.now() + 2}`,
        sender: 'me',
        type: 'audio',
        audioUri: initialAudioUri,
        audioDuration: initialAudioDuration,
        timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        userId: userId
      });
    }
    
    if (isMountedRef.current) {
      setMessages(initialMessages);
      setIsLoading(false);
    }
    
    // Save to local storage
    await AsyncStorage.setItem(`user_${userId}_chat_messages_${chatId}`, JSON.stringify(initialMessages));
    
    // Add to backend message queue for sending when online
    if (isOffline) {
      setMessageQueue(prev => [...prev, ...initialMessages]);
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
      setMessageQueue(prev => [...prev, message]);
      return false;
    }
    
    try {
      // Transform message to backend format
      const messageData = {
        chatId: chatId,
        messageId: message.id,
        senderId: message.sender === 'me' ? userId : `confidant-${confidantNumber}`,
        messageContent: message.text || '', 
        timestamp: new Date().toISOString(),
        readBy: [userId], // Mark as read by current user
        messageType: message.type || 'text',
        mediaUrl: message.audioUri || null,
        mediaStatus: message.audioUri ? 'completed' : null,
        audioDuration: message.audioDuration || null
      };
      
      // If it's an audio message and we need to upload the file
      if (message.type === 'audio' && message.audioUri && message.audioUri.startsWith('file://')) {
        await uploadAudioFile(message.audioUri, message.id);
      }
      
      // Send request to backend API
      const response = await api.post('/messages', messageData);
      
      if (response.data && response.data.success) {
        console.log(`Message ${message.id} created successfully in backend`);
        return true;
      } else {
        console.log(`Failed to create message ${message.id} in backend`);
        throw new Error('Backend reported failure');
      }
    } catch (error) {
      console.error(`Error creating message ${message.id} in backend:`, error);
      setIsOffline(true);
      setNetworkError(true);
      startNetworkRetryTimer();
      
      // Queue the message for retry
      setMessageQueue(prev => [...prev, message]);
      return false;
    }
  };
  
  // Upload audio file to server
  const uploadAudioFile = async (fileUri, messageId) => {
    try {
      console.log(`Uploading audio file for message ${messageId}`);
      
      // Create form data
      const formData = new FormData();
      formData.append('audio', {
        uri: fileUri,
        type: 'audio/m4a',
        name: `${messageId}.m4a`
      });
      formData.append('chatId', chatId);
      formData.append('messageId', messageId);
      formData.append('userId', userId);
      
      // Upload using file upload endpoint
      const response = await fetch(`${API_BASE_URL}/upload-audio`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      const result = await response.json();
      
      if (result.success) {
        console.log('Audio upload successful:', result.url);
        return result.url;
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Audio upload error:', error);
      throw error;
    }
  };
  
  // Network status check and retry
  const startNetworkRetryTimer = () => {
    if (networkRetryTimerRef.current) return;
    
    networkRetryTimerRef.current = setInterval(async () => {
      try {
        const response = await api.get('/status');
        if (response.data && response.data.status === 'ok') {
          console.log('Network connection restored');
          setIsOffline(false);
          setNetworkError(false);
          clearInterval(networkRetryTimerRef.current);
          networkRetryTimerRef.current = null;
        }
      } catch (error) {
        console.log('Network still unavailable');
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
          await AsyncStorage.setItem(`user_${userId}_chat_messages_${chatId}`, JSON.stringify(messages));
          console.log(`Saved ${messages.length} messages locally for chat ${chatId}`);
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
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };
  
  // Send text message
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
        timestamp: timestamp,
        userId: userId
      };
      
      // Add message to the list
      setMessages(prevMessages => [...prevMessages, newMessage]);
      
      // Clear input
      setTextMessage('');
      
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
  
  // Request microphone permissions
  const getPermissions = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Microphone access is needed to record audio');
        return false;
      }
      return true;
    } catch (error) {
      console.error('Error requesting permissions:', error);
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
    await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    await recording.startAsync();
    
    // Set recording state and start duration timer
    setRecordingInstance(recording);
    setIsRecording(true);
    
    // Start timer to track recording duration
    timerRef.current = setInterval(() => {
      setRecordingDuration(prev => prev + 1);
    }, 1000);
    
  } catch (error) {
    console.error('Error starting recording:', error);
    Alert.alert('Recording Error', 'Failed to start recording');
    // Reset state in case of error
    setIsRecording(false);
    setRecordingDuration(0);
    setRecordingInstance(null);
  }
};
  
// In ChatPage.js stopRecording function
const stopRecording = async () => {
  if (!recordingInstance || !isRecording) return; // Prevent multiple calls
  
  // Immediately set recording state to false to prevent multiple calls
  setIsRecording(false);
  
  try {
    // Clear duration timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null; // Make sure to null the reference
    }
    
    // Capture the duration before stopping
    const finalDuration = recordingDuration;
    
    // Skip if duration is 0 or very short (< 0.5 second)
    if (finalDuration <= 0.5) {
      console.log('Skipping too short recording');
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
    
    // Get recording URI and add message
    const uri = recordingInstance.getURI();
    
    // Only proceed if we have a valid URI and duration
    if (uri && finalDuration > 0) {
      const duration = formatDuration(finalDuration);
      
      // First check if a chat with this audio already exists
      try {
        const checkResponse = await api.get('/chats/check', {
          params: { userId, audioUri: uri }
        });
        
        if (checkResponse.data && checkResponse.data.exists) {
          console.log(`Chat with audio ${uri} already exists, not creating duplicate`);
          return;
        }
      } catch (error) {
        console.log('Error checking for existing chat:', error);
        // Continue with creation as this is just a precaution
      }
      
      // Create unique identifier for the recording
      const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      const newMessageId = `audio-msg-${Date.now()}`;
      const newMessage = {
        id: newMessageId,
        sender: 'me',
        type: 'audio',
        audioUri: uri,
        audioDuration: duration,
        timestamp: timestamp,
        userId: userId
      };
      
      // Add message to the list
      setMessages(prevMessages => [...prevMessages, newMessage]);
      
      // Handle the new recording (upload only, no automatic response)
      handleNewRecording(newMessage);
      
      // Scroll to bottom after recording
      if (flatListRef.current) {
        setTimeout(() => {
          flatListRef.current.scrollToEnd({ animated: true });
        }, 100);
      }
    } else {
      console.log('Invalid recording: ', { uri, duration: finalDuration });
    }
    
  } catch (error) {
    console.error('Error stopping recording:', error);
    Alert.alert('Recording Error', 'Failed to save recording');
  } finally {
    // Reset recording state
    setRecordingDuration(0);
    setRecordingInstance(null);
  }
};
  
  // Handle a new recording - only upload to backend, no automatic response
  const handleNewRecording = async (audioMessage) => {
    try {
      setIsUploadingAudio(true);
      
      // Create message in backend
      await createMessageInBackend(audioMessage);
      
      // Mark as complete after a short delay
      setTimeout(() => {
        if (isMountedRef.current) {
          setIsUploadingAudio(false);
        }
      }, 1000);
    } catch (error) {
      console.error('Error handling new recording:', error);
      if (isMountedRef.current) {
        setIsUploadingAudio(false);
      }
    }
  };
  
  // Play audio function
  const playAudio = async (audioUri, messageId) => {
    try {
      // Stop current audio if playing
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }
      
      // Load and play the new audio
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true },
        onPlaybackStatusUpdate
      );
      
      soundRef.current = sound;
      setIsPlaying(true);
      setCurrentlyPlayingId(messageId);
      
    } catch (error) {
      console.error('Error playing audio:', error);
      Alert.alert('Playback Error', 'Failed to play the recording');
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };
  
  // Stop audio function
  const stopAudio = async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      } catch (error) {
        console.error('Error stopping audio:', error);
      }
    }
  };
  
  // Audio playback status update callback
  const onPlaybackStatusUpdate = (status) => {
    if (status.didJustFinish) {
      setIsPlaying(false);
      setCurrentlyPlayingId(null);
    }
  };
  
  // Render message item
  const renderMessageItem = ({ item }) => {
    const isUserMessage = item.sender === 'me';
    
    if (item.type === 'audio') {
      // Audio message
      return (
        <View style={[
          ChatPageStyles.messageContainer,
          isUserMessage ? ChatPageStyles.userMessageContainer : ChatPageStyles.otherMessageContainer
        ]}>
          {!isUserMessage && (
            <Image source={item.profilePic || require('/Users/ravis/SayItHere/assets/mic.png')} style={ChatPageStyles.chatAvatar} />
          )}
          
          <View style={[
            ChatPageStyles.audioMessageBubble,
            isUserMessage ? ChatPageStyles.userBubble : ChatPageStyles.otherBubble
          ]}>
            <TouchableOpacity 
              style={ChatPageStyles.audioPlayer}
              onPress={() => currentlyPlayingId === item.id ? stopAudio() : playAudio(item.audioUri, item.id)}
            >
              <FontAwesome5 
                name={currentlyPlayingId === item.id ? "pause" : "play"} 
                size={18} 
                color={isUserMessage ? "#fff" : "#333"} 
              />
              <View style={ChatPageStyles.audioWaveform}>
                {/* Simplified waveform visualization */}
                {Array.from({ length: 10 }).map((_, i) => (
                  <View 
                    key={i} 
                    style={[
                      ChatPageStyles.waveformBar,
                      { 
                        height: 5 + Math.random() * 15,
                        backgroundColor: isUserMessage ? "#fff" : "#333"
                      }
                    ]} 
                  />
                ))}
              </View>
              <Text style={[ChatPageStyles.audioDuration, isUserMessage ? ChatPageStyles.userText : ChatPageStyles.otherText]}>
                {item.audioDuration}
              </Text>
            </TouchableOpacity>
            <Text style={[ChatPageStyles.messageTime, isUserMessage ? ChatPageStyles.userText : ChatPageStyles.otherText]}>
              {item.timestamp}
            </Text>
          </View>
        </View>
      );
    } else {
      // Text message
      return (
        <View style={[
          ChatPageStyles.messageContainer,
          isUserMessage ? ChatPageStyles.userMessageContainer : ChatPageStyles.otherMessageContainer
        ]}>
          {!isUserMessage && (
            <Image source={item.profilePic || require('/Users/ravis/SayItHere/assets/mic.png')} style={ChatPageStyles.chatAvatar} />
          )}
          
          <View style={[
            ChatPageStyles.messageBubble,
            isUserMessage ? ChatPageStyles.userBubble : ChatPageStyles.otherBubble
          ]}>
            <Text style={[ChatPageStyles.messageText, isUserMessage ? ChatPageStyles.userText : ChatPageStyles.otherText]}>
              {item.text}
            </Text>
            <Text style={[ChatPageStyles.messageTime, isUserMessage ? ChatPageStyles.userText : ChatPageStyles.otherText]}>
              {item.timestamp}
            </Text>
          </View>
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
        colors={['#ADD8E6', '#E6E6FA']}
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
          source={require('/Users/ravis/SayItHere/assets/mic.png')}
          style={ChatPageStyles.headerAvatar}
        />
        
        <View style={ChatPageStyles.headerInfo}>
          <Text style={ChatPageStyles.headerTitle}>{chatName}</Text>
          <Text style={ChatPageStyles.headerSubtitle}>
            {isRecording 
              ? `Recording... ${formatDuration(recordingDuration)}` 
              : isUploadingAudio
                ? 'Processing...'
                : networkError
                  ? 'Working offline'
                  : 'Online'}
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
        colors={['#E6E6FA', '#FFFFF0', '#FFB6C1']}
        style={ChatPageStyles.chatContainer}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessageItem}
          keyExtractor={item => item.id}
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
              isSendingText && ChatPageStyles.disabledButton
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
              (isRecording || isUploadingAudio) && ChatPageStyles.disabledButton
            ]}
            onPress={startRecording}
            disabled={isRecording || isUploadingAudio}
          >
            <Ionicons name="mic" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
      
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
            <Text style={ChatPageStyles.recordingHint}>Tap to stop recording</Text>
          </View>
        </View>
      )}
      
      {/* Audio processing overlay */}
      {isUploadingAudio && (
        <View style={ChatPageStyles.processingOverlay}>
          <View style={ChatPageStyles.processingContainer}>
            <ActivityIndicator size="large" color="#ADD8E6" />
            <Text style={ChatPageStyles.processingText}>Processing audio...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};
export default ConfidantChatPage;