import { TokenManager } from './TokenManager';

class WebSocketManager {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.messageCallbacks = new Map();
    this.reconnectInterval = null;
    this.pingInterval = null;
    this.connectionPromise = null;
    this.currentChatId = null;
    this.currentUserId = null;
    this.lastPingTime = null;
    this.connectionHealthy = false;
    
    console.log('🔧 WebSocketManager initialized');
  }

  // Register callback with unique ID for message handling
  registerMessageCallback(callbackId, callback) {
    console.log(`📝 Registering message callback: ${callbackId}`);
    this.messageCallbacks.set(callbackId, callback);
  }

  // Unregister callback
  unregisterMessageCallback(callbackId) {
    console.log(`🗑️ Unregistering message callback: ${callbackId}`);
    this.messageCallbacks.delete(callbackId);
  }

  // Set current active chat (for notification filtering)
  setCurrentChatId(chatId) {
    this.currentChatId = chatId;
    console.log(`📍 Current chat set to: ${chatId || 'none'}`);
  }

  // Set current user ID (for message filtering)
  setCurrentUserId(userId) {
    this.currentUserId = userId;
    console.log(`👤 Current user set to: ${userId || 'none'}`);
  }

  // Get current user ID
  getCurrentUserId() {
    return this.currentUserId;
  }

  // ✅ NEW: Check if user is in chat (placeholder - in real app, you might query backend)
  isUserInChat(chatId, userId) {
    if (!userId || !chatId) {
      return false;
    }
  
    console.log(`🔍 Checking if user ${userId} is in chat ${chatId}`);
  
    // Extract email username for matching
    const userIdentifier = userId.includes('@') ? userId.split('@')[0] : userId;
  
    // Check various patterns for user participation
    const patterns = [
      `user_${userId}`,           // user_email@domain.com
      `user_${userIdentifier}`,   // user_username
      userIdentifier,             // username
      userId                      // full email
    ];
  
    const isInChat = patterns.some(pattern => 
      chatId.toLowerCase().includes(pattern.toLowerCase())
    );
  
    console.log(`✅ User ${userId} ${isInChat ? 'is' : 'is not'} in chat ${chatId}`);
    return isInChat;
  }

  // Enhanced connection with health verification
  async connect() {
    if (this.connectionPromise) {
      console.log('🔄 Connection already in progress, returning existing promise');
      return this.connectionPromise;
    }

    this.connectionPromise = this._doConnect();
    const result = await this.connectionPromise;
    this.connectionPromise = null;
    
    // Verify connection health after connecting
    if (result) {
      await this.verifyConnectionHealth();
    }
    
    return result;
  }

  async _doConnect() {
    try {
      console.log("🔄 Attempting to get token for WebSocket connection...");
      const token = await TokenManager.getToken();

      if (!token) {
        console.error("❌ No JWT token found. Cannot connect to WebSocket.");
        return false;
      }

      console.log("✅ Token retrieved successfully for WebSocket");

      // Close existing connection if any
      if (this.ws) {
        console.log("🔄 Closing existing WebSocket connection...");
        this.ws.close();
        this.ws = null;
      }

      const wsUrl = `wss://sayit-here.com/ws/websocket?token=${encodeURIComponent(token)}`;
      console.log("🔄 Connecting to WebSocket:", wsUrl.replace(token, "***TOKEN***"));

      this.ws = new WebSocket(wsUrl);

      return new Promise((resolve) => {
        const connectionTimeout = setTimeout(() => {
          if (!this.isConnected) {
            console.error("❌ WebSocket connection timeout after 15 seconds");
            if (this.ws) {
              this.ws.close();
              this.ws = null;
            }
            resolve(false);
          }
        }, 15000);

        this.ws.onopen = (event) => {
          clearTimeout(connectionTimeout);
          console.log("✅ WebSocket connected successfully");
          this.isConnected = true;
          this.connectionHealthy = true;
          this.reconnectAttempts = 0;
          this.startPing();
          resolve(true);
        };

        this.ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log("📨 WebSocket message received:", data);

            // Handle connection health responses
            if (data.type === "pong" || data.type === "connection_test") {
              this.connectionHealthy = true;
              this.lastPingTime = Date.now();
              console.log("💓 Connection health verified");
              return;
            }

            // Handle authentication responses
            if (data.type === "auth_success") {
              console.log("🎉 WebSocket authentication successful:", data.message);
              this.connectionHealthy = true;
            } else if (data.type === "auth_error") {
              console.error("❌ WebSocket authentication failed:", data.message);
              this.disconnect();
              return;
            }

            // Enhanced message forwarding with filtering
            this.messageCallbacks.forEach((callback, callbackId) => {
              try {
                // Add message filtering logic
                const shouldForward = this.shouldForwardMessage(data, callbackId);
                if (shouldForward) {
                  callback(data, callbackId);
                } else {
                  console.log(`🔇 Message filtered out for callback: ${callbackId}`);
                }
              } catch (error) {
                console.error(`❌ Error in callback ${callbackId}:`, error);
              }
            });
          } catch (error) {
            console.error("❌ Error parsing WebSocket message:", error);
          }
        };

        this.ws.onclose = (event) => {
          clearTimeout(connectionTimeout);
          console.log(`❌ WebSocket connection closed: ${event.code} ${event.reason}`);
          this.isConnected = false;
          this.connectionHealthy = false;
          this.stopPing();

          if (event.code !== 1000) {
            console.log("🔄 Connection lost, attempting to reconnect...");
            this.scheduleReconnect();
          }

          if (this.reconnectAttempts === 0) {
            resolve(false);
          }
        };

        this.ws.onerror = (error) => {
          clearTimeout(connectionTimeout);
          console.error("❌ WebSocket error:", error);
          this.isConnected = false;
          this.connectionHealthy = false;
          resolve(false);
        };
      });
    } catch (error) {
      console.error("❌ Failed to connect to WebSocket:", error);
      return false;
    }
  }

  // ✅ FIXED: Enhanced message filtering logic with proper user-based filtering
  shouldForwardMessage(data, callbackId) {
    // Always forward auth and connection messages
    if (['auth_success', 'auth_error', 'pong', 'connection_test'].includes(data.type)) {
      return true;
    }

    if (data.type === "new_message" || data.type === "new_chat_created") {
      // ✅ CRITICAL FIX: If we have a current user ID, check if user should receive this message
      if (this.currentUserId) {
        console.log(`🔍 Filtering message for user: ${this.currentUserId}`);
        console.log(`📧 Message sender: ${data.senderId}`);
        console.log(`🎯 Message recipient: ${data.recipientId || 'not specified'}`);
        console.log(`👥 Chat participants: ${data.chatParticipants || 'not specified'}`);
        
        // Check if this message is relevant to the current user
        const isRelevantToUser = 
          data.senderId === this.currentUserId || // User sent the message
          data.recipientId === this.currentUserId || // User is the recipient
          (data.chatParticipants && data.chatParticipants.includes(this.currentUserId)) || // User is in participants
          this.isUserInChat(data.chatId, this.currentUserId); // Check if user is in this chat

        if (!isRelevantToUser) {
          console.log(`🔇 Message not relevant to current user (${this.currentUserId}):`, data);
          return false;
        }

        // ✅ CRITICAL: Don't show notifications for own messages
        if (data.senderId === this.currentUserId) {
          console.log(`🚫 Filtering out own message from user: ${this.currentUserId}`);
          // Still forward the message for chat list updates, but mark it as own message
          data.isOwnMessage = true;
          data.shouldShowNotification = false;
        } else {
          // Check if it's a system message (recording responses, etc.)
          const isSystemMessage = this.isSystemSender(data.senderId);
          if (isSystemMessage) {
            console.log(`🤖 System message from: ${data.senderId}`);
            data.isSystemMessage = true;
            data.shouldShowNotification = false; // Prevent system notifications
          } else {
            // It's a real incoming message from another user
            console.log(`📨 Incoming message from real user: ${data.senderId}`);
            data.isIncomingMessage = true;
            data.shouldShowNotification = true;
          }
        }
      }

      // Handle active chat filtering (but don't block, just mark)
      if (this.currentChatId && data.chatId === this.currentChatId && data.senderId !== this.currentUserId) {
        console.log(`📱 Message from current active chat: ${data.chatId}`);
        // Don't block, but mark as from active chat for notification handling
        data.isFromActiveChat = true;
        data.shouldShowNotification = false;
      }
    }

    return true;
  }

  // ✅ NEW: Helper method to identify system senders
  isSystemSender(senderId) {
    if (!senderId) return false;
  
    const systemIdentifiers = [
      'recording-auto',
      'system',
      'bot',
      'assistant',
      'ai-response'
    ];
  
    // Check exact matches
    if (systemIdentifiers.includes(senderId.toLowerCase())) {
      return true;
    }
  
    // Check prefixes
    const systemPrefixes = ['recording-', 'system-', 'bot-', 'auto-'];
    return systemPrefixes.some(prefix => senderId.toLowerCase().startsWith(prefix));
  }

  // Verify connection health
  async verifyConnectionHealth() {
    if (!this.isSocketConnected()) {
      console.warn("⚠️ Connection not established, skipping health check");
      return false;
    }

    try {
      // Send a test ping
      const testSent = this.sendMessage({ 
        type: "ping",
        timestamp: Date.now()
      });

      if (testSent) {
        console.log("💓 Connection health check initiated");
        
        // Wait a bit for pong response
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Check if we received a pong recently
        const timeSinceLastPing = Date.now() - (this.lastPingTime || 0);
        const isHealthy = timeSinceLastPing < 5000; // 5 seconds threshold
        
        if (isHealthy) {
          console.log("✅ Connection health verified");
        } else {
          console.warn("⚠️ Connection health check failed, may need reconnection");
        }
        
        return isHealthy;
      }
      return false;
    } catch (error) {
      console.error("❌ Health check failed:", error);
      return false;
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("❌ Max reconnection attempts reached");
      return;
    }

    if (this.reconnectInterval) {
      clearTimeout(this.reconnectInterval);
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);

    console.log(`🔄 Scheduling reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms...`);

    this.reconnectInterval = setTimeout(async () => {
      if (!this.isConnected) {
        const connected = await this.connect();
        if (!connected) {
          this.scheduleReconnect();
        }
      }
    }, delay);
  }

  // Improved ping with health monitoring
  startPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
    }

    this.pingInterval = setInterval(() => {
      if (this.isSocketConnected()) {
        this.sendMessage({ 
          type: "ping",
          timestamp: Date.now()
        });
        
        // Monitor connection health
        const timeSinceLastPing = Date.now() - (this.lastPingTime || 0);
        if (timeSinceLastPing > 60000) { // 1 minute without pong
          console.warn("⚠️ No pong received for 1 minute, connection may be dead");
          this.connectionHealthy = false;
        }
      }
    }, 30000);
  }

  stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  disconnect() {
    console.log("🔌 Manually disconnecting WebSocket...");
    this.isConnected = false;
    this.connectionHealthy = false;
    this.reconnectAttempts = this.maxReconnectAttempts;
    this.messageCallbacks.clear();
    this.currentUserId = null;

    if (this.reconnectInterval) {
      clearTimeout(this.reconnectInterval);
      this.reconnectInterval = null;
    }
    this.stopPing();

    if (this.ws) {
      this.ws.close(1000, "Manual disconnect");
      this.ws = null;
    }
  }

  // Better connection status checking
  isSocketConnected() {
    return this.isConnected && 
           this.ws && 
           this.ws.readyState === WebSocket.OPEN && 
           this.connectionHealthy;
  }

  // Improved message sending with retry logic
  sendMessage(message) {
    if (this.isSocketConnected()) {
      try {
        this.ws.send(JSON.stringify(message));
        console.log("📤 Message sent:", message);
        return true;
      } catch (error) {
        console.error("❌ Error sending message:", error);
        this.connectionHealthy = false;
        return false;
      }
    } else {
      console.error("❌ Cannot send message: WebSocket not connected or unhealthy");
      
      // Auto-reconnect if connection is dead
      if (!this.reconnectInterval && this.reconnectAttempts < this.maxReconnectAttempts) {
        console.log("🔄 Attempting auto-reconnect...");
        this.scheduleReconnect();
      }
      return false;
    }
  }

  // Enhanced connection status with health info
  getConnectionStatus() {
    if (!this.ws) return "DISCONNECTED";

    const wsStatus = (() => {
      switch (this.ws.readyState) {
        case WebSocket.CONNECTING: return "CONNECTING";
        case WebSocket.OPEN: return "CONNECTED";
        case WebSocket.CLOSING: return "CLOSING";
        case WebSocket.CLOSED: return "CLOSED";
        default: return "UNKNOWN";
      }
    })();

    const healthStatus = this.connectionHealthy ? "HEALTHY" : "UNHEALTHY";
    return `${wsStatus}_${healthStatus}`;
  }

  // Debug information with user info
  getDebugInfo() {
    return {
      connected: this.isConnected,
      healthy: this.connectionHealthy,
      reconnectAttempts: this.reconnectAttempts,
      wsReadyState: this.ws ? this.ws.readyState : null,
      lastPingTime: this.lastPingTime,
      callbackCount: this.messageCallbacks.size,
      currentChatId: this.currentChatId,
      currentUserId: this.currentUserId
    };
  }

  // Force health check
  async forceHealthCheck() {
    console.log("🔍 Forcing connection health check...");
    const isHealthy = await this.verifyConnectionHealth();
    console.log("💓 Health check result:", isHealthy);
    return isHealthy;
  }
}

// Create and export a singleton instance
export const webSocketManager = new WebSocketManager();

// Also export the class for testing purposes
export { WebSocketManager };