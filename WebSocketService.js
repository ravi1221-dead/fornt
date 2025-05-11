import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Define base URL using the same logic as your current code
export const BASE_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'http://192.168.1.6:8080'    // Physical Android device
    : 'http://10.0.2.2:8080'       // Android emulator
  : Constants.isDevice
    ? 'http://192.168.1.6:8080'    // Physical iOS device
    : 'http://localhost:8081';     // iOS simulator

// Simple EventEmitter implementation for React Native
class EventEmitter {
  constructor() {
    this.events = {};
    this.maxListeners = 10;
  }

  on(event, listener) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    
    if (this.events[event].length >= this.maxListeners) {
      console.warn(`Warning: Event "${event}" has exceeded the maximum number of listeners (${this.maxListeners}).`);
    }
    
    this.events[event].push(listener);
    return () => this.off(event, listener);
  }

  off(event, listener) {
    if (!this.events[event]) return;
    this.events[event] = this.events[event].filter(l => l !== listener);
    if (this.events[event].length === 0) delete this.events[event];
  }

  emit(event, ...args) {
    if (!this.events[event]) return;
    this.events[event].forEach(listener => {
      try {
        listener(...args);
      } catch (error) {
        console.error(`Error in event listener for "${event}":`, error);
      }
    });
  }

  setMaxListeners(n) {
    this.maxListeners = n;
  }
}

class WebSocketService {
  constructor() {
    this.client = null;
    this.connected = false;
    this.userId = null;
    this.subscriptions = new Map();
    this.eventEmitter = new EventEmitter();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 5000; // 5 seconds initial delay
    
    // Increase EventEmitter limit to handle many listeners
    this.eventEmitter.setMaxListeners(50);
  }

  // Connect to WebSocket and register user
  connect(userId) {
    if (!userId) {
      console.error('WebSocketService: userId is required');
      return;
    }

    // Disconnect existing connection if any
    if (this.client && this.client.connected) {
      this.disconnect();
    }

    this.userId = userId;
    console.log(`WebSocketService: Connecting user ${userId}`);

    try {
      const socket = new SockJS(`${BASE_URL}/ws`);
      
      this.client = new Client({
        webSocketFactory: () => socket,
        debug: function(str) {
          console.log('STOMP: ' + str);
        },
        reconnectDelay: this.reconnectDelay,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
      });

      this.client.onConnect = (frame) => {
        console.log('Connected to STOMP WebSocket server:', frame);
        this.connected = true;
        this.reconnectAttempts = 0;
        
        // Register user with the backend
        this.registerUser();
        
        // Subscribe to user's private message queue
        this.subscribeToUserQueue();
        
        // Restore previous subscriptions if any
        this.restoreSubscriptions();
        
        // Notify listeners about connection success
        this.eventEmitter.emit('connected');
      };

      this.client.onStompError = (frame) => {
        console.error('STOMP Error:', frame.headers.message);
        this.eventEmitter.emit('error', frame.headers.message);
      };

      this.client.onWebSocketClose = () => {
        console.log('WebSocket connection closed');
        this.connected = false;
        this.eventEmitter.emit('disconnected');
        
        // Attempt to reconnect with exponential backoff
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1);
          console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`);
          
          setTimeout(() => {
            this.connect(this.userId);
          }, delay);
        }
      };
      
      // Activate the client
      this.client.activate();
      
    } catch (error) {
      console.error('WebSocketService: Connection error', error);
      this.eventEmitter.emit('error', error.message);
    }
  }

  // Register the user with the server
  registerUser() {
    if (!this.connected || !this.userId) {
      return;
    }

    this.client.publish({
      destination: '/app/register',
      body: JSON.stringify({ userId: this.userId }),
    });
    console.log(`User ${this.userId} registered with WebSocket service`);
  }

  // Subscribe to user's private queue
  subscribeToUserQueue() {
    if (!this.connected || !this.userId) {
      return;
    }

    const subscription = this.client.subscribe(`/user/${this.userId}/queue/messages`, (message) => {
      try {
        const payload = JSON.parse(message.body);
        console.log('WebSocketService: Received message in user queue:', payload);
        
        // Extract message and chat info
        const { message: messageData, chatInfo } = payload;
        
        // Emit an event for the new message
        this.eventEmitter.emit('receive_message', {
          chatId: messageData.chatId,
          messageId: messageData.messageId,
          senderId: messageData.senderId,
          messageContent: messageData.messageContent,
          timestamp: messageData.timestamp,
          messageType: messageData.messageType,
          mediaUrl: messageData.mediaUrl,
          audioDuration: messageData.audioDuration,
          chatInfo: chatInfo
        });
        
      } catch (error) {
        console.error('WebSocketService: Error processing user message', error);
      }
    });
    
    this.subscriptions.set('userQueue', subscription);
  }

  // Join a specific chat room
  joinChat(chatId) {
    if (!this.connected || !chatId) {
      console.log(`WebSocketService: Cannot join chat ${chatId}, not connected`);
      return false;
    }
    
    try {
      // Subscribe to chat messages
      const messageSubscription = this.client.subscribe(`/topic/chat/${chatId}`, (message) => {
        try {
          const payload = JSON.parse(message.body);
          console.log(`WebSocketService: Message in chat ${chatId}:`, payload);
          
          const { message: messageData } = payload;
          
          // Emit chat message event
          this.eventEmitter.emit(`chat_message_${chatId}`, messageData);
          
        } catch (error) {
          console.error(`WebSocketService: Error processing chat message for ${chatId}`, error);
        }
      });
      
      // Subscribe to read receipts
      const readSubscription = this.client.subscribe(`/topic/chat/${chatId}/read`, (message) => {
        try {
          const payload = JSON.parse(message.body);
          console.log(`WebSocketService: Read receipt for chat ${chatId}:`, payload);
          
          // Emit read receipt event
          this.eventEmitter.emit('messages_read', {
            chatId: payload.chatId,
            userId: payload.userId
          });
          
        } catch (error) {
          console.error(`WebSocketService: Error processing read receipt for ${chatId}`, error);
        }
      });
      
      // Store the subscriptions
      this.subscriptions.set(`chat_${chatId}`, {
        messageSubscription,
        readSubscription
      });
      
      console.log(`WebSocketService: Joined chat ${chatId}`);
      return true;
      
    } catch (error) {
      console.error(`WebSocketService: Error joining chat ${chatId}`, error);
      return false;
    }
  }

  // Leave a chat room
  leaveChat(chatId) {
    const key = `chat_${chatId}`;
    const chatSubscriptions = this.subscriptions.get(key);
    
    if (chatSubscriptions) {
      if (chatSubscriptions.messageSubscription) {
        chatSubscriptions.messageSubscription.unsubscribe();
      }
      
      if (chatSubscriptions.readSubscription) {
        chatSubscriptions.readSubscription.unsubscribe();
      }
      
      this.subscriptions.delete(key);
      console.log(`WebSocketService: Left chat ${chatId}`);
      return true;
    }
    
    return false;
  }

  // Send a new message
  sendMessage(messageData) {
    if (!this.connected) {
      console.error('WebSocketService: Cannot send message, not connected');
      return false;
    }
    
    try {
      this.client.publish({
        destination: '/app/new-message',
        body: JSON.stringify(messageData)
      });
      
      console.log('WebSocketService: Message sent', messageData);
      return true;
    } catch (error) {
      console.error('WebSocketService: Error sending message', error);
      return false;
    }
  }

  // Mark messages as read
  markAsRead(chatId) {
    if (!this.connected || !this.userId) {
      return false;
    }
    
    try {
      this.client.publish({
        destination: '/app/mark-read',
        body: JSON.stringify({
          chatId,
          userId: this.userId
        })
      });
      
      console.log(`WebSocketService: Marked chat ${chatId} as read`);
      return true;
    } catch (error) {
      console.error('WebSocketService: Error marking as read', error);
      return false;
    }
  }

  // Listen for events
  on(event, listener) {
    return this.eventEmitter.on(event, listener);
  }

  // Remove event listener
  off(event, listener) {
    this.eventEmitter.off(event, listener);
  }

  // Restore previous subscriptions (after reconnect)
  restoreSubscriptions() {
    for (const [key, value] of this.subscriptions.entries()) {
      if (key.startsWith('chat_')) {
        const chatId = key.replace('chat_', '');
        this.joinChat(chatId);
      }
    }
  }

  // Disconnect and clean up
  disconnect() {
    if (this.client) {
      // Unsubscribe from all topics
      for (const [key, value] of this.subscriptions.entries()) {
        if (key === 'userQueue' && value) {
          value.unsubscribe();
        } else if (value) {
          if (value.messageSubscription) value.messageSubscription.unsubscribe();
          if (value.readSubscription) value.readSubscription.unsubscribe();
        }
      }
      
      // Clear subscriptions
      this.subscriptions.clear();
      
      // Deactivate client
      this.client.deactivate();
      this.connected = false;
      console.log('WebSocketService: Disconnected');
      this.eventEmitter.emit('disconnected');
    }
  }

  // Check connection status
  isConnected() {
    return this.connected;
  }
}

// Create singleton instance
const webSocketServiceInstance = new WebSocketService();
export default webSocketServiceInstance;