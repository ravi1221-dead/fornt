import React, { useEffect, useState, useRef } from 'react';
import { 
  View, Text, StyleSheet, 
  FlatList, 
  TextInput, 
  TouchableOpacity, 
  Image, 
  ActivityIndicator
} from 'react-native';
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';



// Define your API base URL
const API_BASE_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'http://192.168.1.6:5001/api'  // Physical Android device
    : 'http://10.0.2.2:5001/api'      // Android emulator
  : Constants.isDevice
    ? 'http://192.168.1.6:5001/api'   // Physical iOS device
    : 'http://localhost:5001/api';    // iOS simulator
  
// Helper functions
const formatTimeStamp = () => new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
const generateUniqueId = () => `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const ChatBox = ({ defaultUserId = 'default' }) => {
  const navigation = useNavigation();
  const route = useRoute();
  const [sound, setSound] = useState();
  const [isPlaying, setIsPlaying] = useState(false);
  const [messages, setMessages] = useState([]);
  const [confidantCounter, setConfidantCounter] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(route.params?.userId || defaultUserId);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Route parameters
  const audioUri = route.params?.audioUri;
  const audioDuration = route.params?.audioDuration || "0:10";
  const timestamp = route.params?.timestamp || formatTimeStamp();
  const isNewRecording = route.params?.isNewRecording || false;
  
  // Store all processed URIs to prevent reprocessing on navigation
  const processedAudioUris = useRef(new Set());
  
  // Load user data from AsyncStorage
  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const { email } = JSON.parse(userData);
          if (email) {
            console.log("Found user email from AsyncStorage:", email);
            setCurrentUserId(email);
            navigation.setParams({ userId: email });
          }
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      } finally {
        setUserDataLoaded(true);
      }
    };

    loadUserData();
  }, []);

  // Update userId when route params change
  useEffect(() => {
    if (route.params?.userId && route.params.userId !== currentUserId) {
      console.log("Updating userId from route params:", route.params.userId);
      setCurrentUserId(route.params.userId);
    }
  }, [route.params?.userId]);

  // Load chats once user data is loaded
  useEffect(() => {
    if (userDataLoaded && currentUserId) {
      console.log("User data loaded, loading chats for:", currentUserId);
      loadChatsFromBackend();
    }
  }, [userDataLoaded, currentUserId]);

  // Process new audio recordings
  useEffect(() => {
    if (userDataLoaded && audioUri && isNewRecording && !processedAudioUris.current.has(audioUri)) {
      console.log(`Processing new audio for user ${currentUserId}:`, audioUri);
      processNewAudio();
    }
  }, [audioUri, isNewRecording, userDataLoaded]);

  // Cleanup sound when component unmounts
  useEffect(() => {
    return sound ? () => { sound.unloadAsync(); } : undefined;
  }, [sound]);

  // Load chats from backend API
  const loadChatsFromBackend = async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      console.log(`Loading chats for user: ${currentUserId}`);
      const response = await axios.get(`${API_BASE_URL}/chats`, {
        params: { userId: currentUserId }
      });
      
      clearTimeout(timeoutId);
      
      if (response.data?.chats) {
        const backendChats = response.data.chats;
        console.log(`Found ${backendChats.length} chats for user ${currentUserId} from backend`);
        
        setMessages(transformBackendChats(backendChats));
        updateConfidantCounter(backendChats);
      } else {
        console.log(`No chats found for user ${currentUserId} in backend`);
        setMessages([]);
        setConfidantCounter(0);
      }
      
      await loadProcessedUris();
      setIsLoading(false);
    } catch (error) {
      console.error(`Error loading chats from backend for user ${currentUserId}:`, error);
      setMessages([]);
      setIsLoading(false);
    }
  };

  // Transform backend chats to frontend format
  const transformBackendChats = (backendChats) => {
    return backendChats.map(chat => ({
      id: chat.chatId,
      name: chat.conversationName || `Confidant ${chat.confidantNumber}`,
      message: chat.lastMessagePreview || `Audio (${chat.lastMessageDuration || "0:00"})`,
      time: new Date(chat.updatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      profilePic: require('/Users/ravis/SayItHere/assets/mic.png'),
      unread: chat.unreadCount || 0,
      audioUri: chat.lastMessageMediaUrl,
      audioDuration: chat.lastMessageDuration || "0:00",
      isNew: false,
      confidantNumber: chat.confidantNumber || 0,
      userId: currentUserId
    }));
  };

  // Update confidant counter based on backend data
  const updateConfidantCounter = (backendChats) => {
   if (backendChats.length > 0 ){
    const maxConfidantNumber = Math.max(
      ...backendChats.map(chat => chat.confidantNumber || 0), 
      0
    );
    setConfidantCounter(maxConfidantNumber);
    console.log(`Updated confidant counter to: ${maxConfidantNumber}`);
   }
  };

  // Load processed URIs from AsyncStorage
  const loadProcessedUris = async () => {
    try {
      const savedProcessedUris = await AsyncStorage.getItem(`user_${currentUserId}_processedAudioUris`);
      if (savedProcessedUris) {
        processedAudioUris.current = new Set(JSON.parse(savedProcessedUris));
      } else {
        processedAudioUris.current = new Set();
      }
    } catch (error) {
      console.error("Error loading processed URIs:", error);
      processedAudioUris.current = new Set();
    }
  };

  // Save processed URIs to AsyncStorage
  const saveProcessedUris = async () => {
    try {
      const urisArray = Array.from(processedAudioUris.current);
      await AsyncStorage.setItem(
        `user_${currentUserId}_processedAudioUris`, 
        JSON.stringify(urisArray)
      );
    } catch (error) {
      console.error("Error saving processed URIs:", error);
    }
  };

  // Process a new audio recording
  const processNewAudio = async () => {
    try {
      // Mark URI as processed to prevent duplicate processing
      processedAudioUris.current.add(audioUri);
      await saveProcessedUris();
      
      // First, get current confidant count to determine the next number
      const nextConfidantNumber = confidantCounter + 1;
      console.log(`Creating new confidant with number: ${nextConfidantNumber}`);
      
      // Generate unique chat ID
      const newChatId = `user_${currentUserId}_confidant-${Date.now()}`;
      
      // Create chat in backend with incremented confidant number
      const finalChatId = await createNewChatInBackend(newChatId, audioUri, audioDuration, nextConfidantNumber);
      
      if (finalChatId) {
        // Create initial audio message only - removed welcome texts
        await createInitialAudioMessage(finalChatId);
        
        // Update local confidant counter
        setConfidantCounter(nextConfidantNumber);
        
        // Refresh chats from backend to show the new chat
        await loadChatsFromBackend();
      }
    } catch (error) {
      console.error("Error processing new audio:", error);
      // Remove from processed set to allow retry
      processedAudioUris.current.delete(audioUri);
      await saveProcessedUris();
    }
  };

  // Create a new chat in the backend with confidant number
  const createNewChatInBackend = async (chatId, audioUri, audioDuration, confidantNumber) => {
    try {
      const chatData = {
        chatId: chatId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        participants: [currentUserId, `confidant-auto`],
        conversationName: `Confidant ${confidantNumber}`,  // Include number in name
        conversationType: 'audio',
        lastMessagePreview: `Audio (${audioDuration})`,
        lastMessageType: 'audio',
        lastMessageMediaUrl: audioUri,
        lastMessageDuration: audioDuration,
        unreadCount: 1,
        userId: currentUserId,
        confidantNumber: confidantNumber  // Add confidant number to chat data
      };
      
      console.log("Creating new chat in backend:", chatData);
      
      const response = await axios.post(`${API_BASE_URL}/chats`, chatData);
      
      if (response.data?.success) {
        console.log("Chat created successfully in backend:", response.data);
        if (response.data.confidantNumber) {
          setConfidantCounter(response.data.confidantNumber);
        }
        return response.data.chatId || chatId;
      } else {
        console.error("Failed to create chat in backend:", response.data);
        return null;
      }
    } catch (error) {
      console.error("Error creating chat in backend:", error);
      return null;
    }
  };

  // Create just the initial audio message without welcome texts
  const createInitialAudioMessage = async (chatId) => {
    try {
      // Only create the audio message, no initial text messages
      const audioMessage = {
        id: Date.now().toString(),
        sender: 'me',
        type: 'audio',
        audioUri: audioUri,
        audioDuration: audioDuration
      };
      
      // Create audio message in backend
      await createMessageInBackend(chatId, audioMessage);
      
      return true;
    } catch (error) {
      console.error("Error creating initial audio message:", error);
      throw error;
    }
  };

  // Create a message in the backend
  const createMessageInBackend = async (chatId, message) => {
    try {
      const messageData = {
        chatId: chatId,
        messageId: message.id,
        senderId: message.sender === 'me' ? currentUserId : `confidant-auto`,
        messageContent: message.text || '', 
        timestamp: new Date().toISOString(),
        readBy: [],
        messageType: message.type || 'text',
        mediaUrl: message.audioUri || null,
        mediaStatus: message.audioUri ? 'completed' : null,
        audioDuration: message.audioDuration || null
      };
      
      console.log("Creating message in backend:", messageData);
      
      const response = await axios.post(`${API_BASE_URL}/messages`, messageData);
      
      return response.data?.success || false;
    } catch (error) {
      console.error("Error creating message in backend:", error);
      return false;
    }
  };

  // Mark message as read in backend
  const markMessageAsReadInBackend = async (chatId) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/chats/${chatId}/read`, {
        userId: currentUserId
      });
      
      return response.data?.success || false;
    } catch (error) {
      console.error("Error marking message as read in backend:", error);
      return false;
    }
  };

  // Navigate to chat page
  const navigateToChatPage = (item) => {
    navigation.navigate("ChatPage", { 
      chatId: item.id, 
      audioUri: item.audioUri, 
      audioDuration: item.audioDuration, 
      isNewChat: item.isNew || false,
      chatName: item.name,
      confidantNumber: item.confidantNumber || 1,
      userId: currentUserId
    });
    
    // Mark message as read
    if (item.unread > 0) {
      markMessageAsReadInBackend(item.id);
      
      // Update UI immediately
      const updatedMessages = messages.map(msg => 
        msg.id === item.id 
          ? {...msg, unread: 0, isNew: false} 
          : msg
      );
      
      setMessages(updatedMessages);
    }
  };

  // Filter messages based on search and user ID
  const filteredMessages = messages.filter(message => {
    const matchesSearch = searchQuery === '' || 
                      message.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      message.message?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  // Render loading state
  if (isLoading) {
    return (
      <View style={[styles.wrapper, styles.loadingContainer]}>
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={styles.loadingText}>Loading your chats...</Text>
      </View>
    );
  }

  // Render message item
  const renderMessageItem = ({ item }) => (
    <TouchableOpacity 
      style={[
        styles.messageItem,
        item.isNew && styles.newMessageItem
      ]}
      onPress={() => navigateToChatPage(item)}
    >
      <View style={styles.avatarContainer}>
        <Image source={item.profilePic} style={styles.profileImage} />
        {item.unread > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.unread}</Text>
          </View>
        )}
      </View>
      <View style={styles.messageContent}>
        <View style={styles.messageHeader}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
        <Text style={styles.messageText} numberOfLines={1}>{item.message}</Text>
      </View>
    </TouchableOpacity>
  );

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Image 
        source={require('/Users/ravis/SayItHere/assets/mic.png')} 
        style={styles.emptyIcon} 
      />
      <Text style={styles.emptyTitle}>No Chats Yet</Text>
      <Text style={styles.emptyText}>
        Record an audio on the home page to create your first Confidant chat
      </Text>
    </View>
  );

  // Render empty search results
  const renderEmptySearch = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>No chats match your search</Text>
    </View>
  );

  // Render main content
  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={['#FFB6C1', '#ADD8E6', '#FFFFF0', '#FFFFF0','#ADD8E6', '#FFB6C1']}
        style={styles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.messagesTitle}>
            Messages {currentUserId !== 'default' && currentUserId.includes('@') 
              ? `(${currentUserId.split('@')[0]})` 
              : currentUserId !== 'default' ? `(${currentUserId})` : ''}
          </Text>
          <TouchableOpacity style={styles.newMessageBtn}>
            <Ionicons name="create-outline" size={24} color="#333" />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#666" />
          <TextInput 
            style={styles.searchInput}
            placeholder="Search Messages"
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {filteredMessages.length > 0 ? (
          <>
            {/* Recent conversations label */}
            <Text style={styles.recentLabel}>Recent</Text>

            {/* Conversations List */}
            <FlatList
              data={filteredMessages}
              renderItem={renderMessageItem}
              keyExtractor={item => item.id}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={renderEmptySearch}
            />
          </>
        ) : renderEmptyState()}
      </LinearGradient>

      {/* Navigation Bar */}
      <View style={styles.navbar}>
        <TouchableOpacity 
          style={styles.navButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Home", { userId: currentUserId })}
        >
          <FontAwesome5 name="home" size={48} color="#696969" />
          <Text style={styles.navLabel}></Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.chatButton} activeOpacity={0.7}>
          <View style={styles.chatIconContainer}>
            <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
          </View>
          <Text style={[styles.navLabel, { color: '#007AFF' }]}></Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Settings", { userId: currentUserId })}
        >
          <Ionicons name="settings" size={48} color="#696969" />
          <Text style={styles.navLabel}></Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    flex: 1,
    padding: 16,
    paddingBottom: 80, // Add extra padding at bottom to account for navbar
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 30, // Add padding at top for better spacing
  },
  messagesTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  newMessageBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 25,
    paddingHorizontal: 16,
    marginBottom: 20,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#333',
  },
  recentLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#555',
    marginBottom: 12,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20, // Add padding to list content for better spacing
  },
  messageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: 12,
    marginBottom: 12,
    padding: 14,
  },
  newMessageItem: {
    backgroundColor: 'rgba(173, 216, 230, 0.3)',
    borderLeftWidth: 4,
    borderLeftColor: '#ADD8E6',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  profileImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  unreadBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FF6B6B',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  timeText: {
    fontSize: 14,
    color: '#777',
  },
  messageText: {
    fontSize: 15,
    color: '#555',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    marginBottom: 20,
    opacity: 0.7,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: '#777',
    textAlign: 'center',
    lineHeight: 24,
  },
  // Updated navbar styles to match HomePage
  navbar: {
    flexDirection: "row", 
    justifyContent: "space-around", 
    paddingHorizontal: 10, 
    paddingVertical: 10, 
    marginHorizontal: 10, 
    marginBottom: 0,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0
  },
  navButton: { 
    alignItems: "center" 
  },
  chatButton: { 
    alignItems: "center" 
  },
  chatIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 25,
    backgroundColor: '#696969',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  navLabel: {
    fontSize: 12,
    color: '#696969',
    marginTop: 2,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#555',
  }
});

export default ChatBox;