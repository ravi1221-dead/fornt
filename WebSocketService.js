import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

class WebSocketService {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.subscriptions = new Map();
    this.messageHandlers = new Map();
    this.currentUserId = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 2000;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.connectionTimeout = 60000; // Increased to 60s
    this.registrationComplete = false;
    this.heartbeatIntervalId = null;

    // Environment-based WebSocket URL
    this.wsUrl = this.getWebSocketUrl();
  }

  getWebSocketUrl() {
    return "https://sayit-here.com/ws";
  }

  connect(userId) {
    console.log(`🔄 WebSocket connect called for user: ${userId}`);
    console.log(`🌐 Using WebSocket URL: ${this.wsUrl}`);

    // If already connected for this user, return success
    if (
      this.isConnected &&
      this.currentUserId === userId &&
      this.client?.connected &&
      this.registrationComplete
    ) {
      console.log(
        "✅ WebSocket already connected and registered for user:",
        userId
      );
      return Promise.resolve();
    }

    // If connection is in progress for the same user, return existing promise
    if (
      this.isConnecting &&
      this.currentUserId === userId &&
      this.connectionPromise
    ) {
      console.log(
        "⏳ WebSocket connection already in progress for user:",
        userId
      );
      return this.connectionPromise;
    }

    // Clean up any existing connection
    this.cleanDisconnect();

    this.currentUserId = userId;
    this.isConnecting = true;
    this.registrationComplete = false;
    this.connectionPromise = this.createConnection(userId);
    return this.connectionPromise;
  }

  createConnection(userId) {
    return new Promise((resolve, reject) => {
      let connectionTimer = null;
      let resolved = false;

      const resolveOnce = (result) => {
        if (!resolved) {
          resolved = true;
          if (connectionTimer) clearTimeout(connectionTimer);
          resolve(result);
        }
      };

      const rejectOnce = (error) => {
        if (!resolved) {
          resolved = true;
          if (connectionTimer) clearTimeout(connectionTimer);
          this.isConnecting = false;
          this.connectionPromise = null;
          this.registrationComplete = false;
          this.cleanupClient();
          reject(error);
        }
      };

      // Connection timeout - increased to match backend
      connectionTimer = setTimeout(() => {
        console.error(
          "❌ WebSocket connection timeout after",
          this.connectionTimeout,
          "ms"
        );
        rejectOnce(new Error("Connection timeout"));
      }, this.connectionTimeout);

      try {
        console.log("🔌 Creating STOMP client...");

        this.client = new Client({
          webSocketFactory: () => {
            console.log(`🌐 Creating SockJS connection to: ${this.wsUrl}`);

            const socket = new SockJS(this.wsUrl, null, {
              timeout: 50000, // Increased timeout
              transports: ["websocket", "xhr-streaming", "xhr-polling"],
              info: {
                websocket: true,
                cookie_needed: false,
                origins: ["*:*"],
                entropy: Math.random(),
              },
              // Add headers for better connection handling
              headers: {
                userId: userId,
              },
            });

            // Add connection event listeners for debugging
            socket.onopen = () => {
              console.log("🔌 SockJS socket opened successfully");
            };

            socket.onclose = (event) => {
              console.log("🔒 SockJS socket closed:", {
                code: event.code,
                reason: event.reason,
                wasClean: event.wasClean,
              });
            };

            socket.onerror = (error) => {
              console.error("❌ SockJS socket error:", error);
            };

            return socket;
          },
          connectHeaders: {
            userId: userId,
            "heart-beat": "30000,30000", // Match server heartbeat settings
            "Accept-Version": "1.0,1.1,1.2",
          },
          debug: (str) => {
            console.log("[STOMP Debug]:", str);
          },
          reconnectDelay: 0, // We handle reconnection manually
          heartbeatIncoming: 30000, // Increased to match server
          heartbeatOutgoing: 30000, // Increased to match server
          connectionTimeout: 50000, // Increased timeout
          discardWebsocketOnCommFailure: false, // Changed to false
          forceBinaryWSFrames: false,
          appendMissingNULLonIncoming: true,
        });

        // Connection success handler
        this.client.onConnect = (frame) => {
          console.log("✅ STOMP client connected:", frame.headers);

          this.isConnected = true;
          this.isConnecting = false;
          this.reconnectAttempts = 0;

          // Start custom heartbeat as backup
          this.startHeartbeat();

          // Register user with backend - with retry logic
          this.registerUserWithRetry(userId, 3)
            .then(() => {
              console.log("✅ User registration completed successfully");
              this.registrationComplete = true;

              // Subscribe to channels
              this.subscribeToPersonalMessages(userId);
              this.subscribeToChatUpdates();
              this.subscribeToHeartbeat(userId);

              this.connectionPromise = null;
              resolveOnce();
            })
            .catch((error) => {
              console.error(
                "❌ User registration failed after retries:",
                error
              );
              // Continue anyway - connection is established
              this.registrationComplete = true;
              this.connectionPromise = null;
              resolveOnce();
            });
        };

        // Error handlers
        this.client.onStompError = (frame) => {
          console.error("❌ STOMP protocol error:", frame);
          this.stopHeartbeat();
          rejectOnce(
            new Error(
              `STOMP error: ${
                frame.headers?.message || frame.body || "Unknown STOMP error"
              }`
            )
          );
        };

        this.client.onWebSocketError = (error) => {
          console.error("❌ WebSocket connection error:", error);
          this.stopHeartbeat();
          rejectOnce(
            new Error(
              `WebSocket error: ${error.message || "Connection failed"}`
            )
          );
        };

        this.client.onWebSocketClose = (event) => {
          console.log("🔒 WebSocket connection closed:", {
            code: event.code,
            reason: event.reason,
            wasClean: event.wasClean,
          });

          this.isConnected = false;
          this.isConnecting = false;
          this.registrationComplete = false;
          this.connectionPromise = null;
          this.stopHeartbeat();

          if (!resolved) {
            rejectOnce(
              new Error(
                `WebSocket closed unexpectedly: ${event.code} - ${event.reason}`
              )
            );
          } else {
            // Attempt reconnection if we were connected
            this.handleReconnection();
          }
        };

        this.client.onDisconnect = (receipt) => {
          console.log("📤 STOMP client disconnected:", receipt);
          this.isConnected = false;
          this.registrationComplete = false;
          this.stopHeartbeat();
        };

        console.log("🚀 Activating STOMP client...");
        this.client.activate();
      } catch (error) {
        console.error("❌ Error creating WebSocket connection:", error);
        rejectOnce(error);
      }
    });
  }

  // Enhanced user registration with retry logic
  async registerUserWithRetry(userId, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(
          `📋 Registration attempt ${attempt}/${maxRetries} for user: ${userId}`
        );
        await this.registerUser(userId);
        return; // Success, exit retry loop
      } catch (error) {
        console.warn(`⚠️ Registration attempt ${attempt} failed:`, error);
        if (attempt === maxRetries) {
          throw error; // Final attempt failed
        }
        // Wait before retry
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  // Enhanced user registration with longer timeout
  async registerUser(userId) {
    if (!this.client || !this.isConnected) {
      throw new Error("WebSocket not connected");
    }

    return new Promise((resolve, reject) => {
      const registrationTimeout = setTimeout(() => {
        reject(new Error("Registration timeout"));
      }, 15000); // Increased to 15s

      try {
        const subscription = this.client.subscribe(
          "/user/queue/registration",
          (message) => {
            try {
              clearTimeout(registrationTimeout);
              const response = JSON.parse(message.body);
              console.log("📨 Registration response:", response);

              subscription.unsubscribe();

              if (response.status === "registered") {
                resolve(response);
              } else {
                reject(new Error(response.message || "Registration failed"));
              }
            } catch (error) {
              clearTimeout(registrationTimeout);
              subscription.unsubscribe();
              reject(error);
            }
          }
        );

        // Send registration request immediately after subscription
        setTimeout(() => {
          console.log("📤 Sending registration request for user:", userId);
          this.client.publish({
            destination: "/app/register",
            body: JSON.stringify({ userId: userId }),
            headers: {
              "content-type": "application/json",
              userId: userId,
            },
          });
        }, 100); // Small delay to ensure subscription is active
      } catch (error) {
        clearTimeout(registrationTimeout);
        reject(error);
      }
    });
  }

  // Subscribe to heartbeat responses
  subscribeToHeartbeat(userId) {
    if (this.client && this.isConnected) {
      try {
        const subscription = this.client.subscribe(
          `/user/${userId}/queue/heartbeat`,
          (message) => {
            try {
              const response = JSON.parse(message.body);
              console.log("💓 Heartbeat response received:", response);
            } catch (error) {
              console.error("❌ Error parsing heartbeat response:", error);
            }
          }
        );

        this.subscriptions.set(`heartbeat-${userId}`, subscription);
        console.log(
          `✅ Subscribed to heartbeat: /user/${userId}/queue/heartbeat`
        );
      } catch (error) {
        console.error("❌ Error subscribing to heartbeat:", error);
      }
    }
  }

  // Enhanced heartbeat with connection validation
  startHeartbeat() {
    this.stopHeartbeat();

    this.heartbeatIntervalId = setInterval(() => {
      if (this.client && this.isConnected) {
        if (!this.client.connected) {
          console.warn("⚠️ STOMP client reports disconnected during heartbeat");
          this.handleReconnection();
        } else {
          console.log("💓 WebSocket heartbeat: OK");
          // Send a heartbeat message
          try {
            this.client.publish({
              destination: "/app/heartbeat",
              body: JSON.stringify({
                userId: this.currentUserId,
                timestamp: Date.now(),
                type: "heartbeat",
              }),
              headers: {
                "content-type": "application/json",
              },
            });
          } catch (error) {
            console.warn("⚠️ Heartbeat send failed:", error);
            this.handleReconnection();
          }
        }
      }
    }, 25000); // Every 25 seconds (less than server heartbeat)
  }

  stopHeartbeat() {
    if (this.heartbeatIntervalId) {
      clearInterval(this.heartbeatIntervalId);
      this.heartbeatIntervalId = null;
    }
  }

  cleanupClient() {
    this.stopHeartbeat();
    if (this.client) {
      try {
        if (this.client.connected) {
          this.client.deactivate();
        } else {
          this.client.forceDisconnect();
        }
      } catch (error) {
        console.warn("⚠️ Error disconnecting client:", error);
      }
      this.client = null;
    }
  }

  handleReconnection() {
    if (
      this.reconnectAttempts < this.maxReconnectAttempts &&
      this.currentUserId &&
      !this.isConnecting
    ) {
      this.reconnectAttempts++;
      const delay = Math.min(
        this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
        30000
      );
      console.log(
        `🔄 Attempting to reconnect in ${delay}ms... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`
      );

      setTimeout(() => {
        if (this.currentUserId && !this.isConnected && !this.isConnecting) {
          this.connect(this.currentUserId).catch((error) => {
            console.error("❌ Reconnection attempt failed:", error);
          });
        }
      }, delay);
    } else {
      console.error("❌ Max reconnection attempts reached");
    }
  }

  // Rest of the methods remain the same...
  subscribeToPersonalMessages(userId) {
    if (this.client && this.isConnected) {
      try {
        const subscription = this.client.subscribe(
          `/user/${userId}/queue/messages`,
          (message) => {
            try {
              const payload = JSON.parse(message.body);
              console.log("📨 Received personal message:", payload);
              this.triggerHandler("newMessage", payload);
            } catch (error) {
              console.error("❌ Error parsing personal message:", error);
            }
          }
        );

        this.subscriptions.set(`personal-${userId}`, subscription);
        console.log(
          `✅ Subscribed to personal messages: /user/${userId}/queue/messages`
        );
      } catch (error) {
        console.error("❌ Error subscribing to personal messages:", error);
      }
    }
  }

  subscribeToChatUpdates() {
    if (this.client && this.isConnected) {
      try {
        const subscription = this.client.subscribe(
          "/topic/chat/updates",
          (message) => {
            try {
              const payload = JSON.parse(message.body);
              console.log("📨 Received chat update:", payload);
              this.triggerHandler("chatUpdate", payload);
            } catch (error) {
              console.error("❌ Error parsing chat update:", error);
            }
          }
        );

        this.subscriptions.set("chat-updates", subscription);
        console.log("✅ Subscribed to chat updates: /topic/chat/updates");
      } catch (error) {
        console.error("❌ Error subscribing to chat updates:", error);
      }
    }
  }

  subscribeToChat(chatId) {
    if (this.client && this.isConnected) {
      try {
        const subscriptionKey = `chat-${chatId}`;

        if (this.subscriptions.has(subscriptionKey)) {
          this.subscriptions.get(subscriptionKey).unsubscribe();
        }

        const subscription = this.client.subscribe(
          `/topic/chat/${chatId}`,
          (message) => {
            try {
              const payload = JSON.parse(message.body);
              console.log(`📨 Received message for chat ${chatId}:`, payload);
              this.triggerHandler("chatMessage", { chatId, ...payload });
            } catch (error) {
              console.error("❌ Error parsing chat message:", error);
            }
          }
        );

        this.subscriptions.set(subscriptionKey, subscription);
        console.log(`✅ Subscribed to chat: /topic/chat/${chatId}`);
        return true;
      } catch (error) {
        console.error("❌ Error subscribing to chat:", error);
        return false;
      }
    }
    return false;
  }

  unsubscribeFromChat(chatId) {
    const subscriptionKey = `chat-${chatId}`;
    if (this.subscriptions.has(subscriptionKey)) {
      try {
        this.subscriptions.get(subscriptionKey).unsubscribe();
        this.subscriptions.delete(subscriptionKey);
        console.log(`✅ Unsubscribed from chat: ${chatId}`);
      } catch (error) {
        console.error("❌ Error unsubscribing from chat:", error);
      }
    }
  }

  sendMessage(chatId, message) {
    if (
      this.client &&
      this.isConnected &&
      this.client.connected &&
      this.registrationComplete
    ) {
      try {
        const messagePayload = {
          messageId: message.id,
          chatId: chatId,
          senderId:
            message.sender === "me" ? this.currentUserId : message.sender,
          messageContent: message.text || "",
          messageType: message.type || "text",
          mediaUrl: message.audioUri || message.videoUri || null,
          audioDuration: message.audioDuration || null,
          timestamp: new Date().toISOString(),
        };

        this.client.publish({
          destination: "/app/new-message",
          body: JSON.stringify(messagePayload),
          headers: {
            "content-type": "application/json",
          },
        });

        console.log("✅ Message sent via WebSocket:", messagePayload);
        return true;
      } catch (error) {
        console.error("❌ Error sending message via WebSocket:", error);
        return false;
      }
    }
    return false;
  }

  markChatAsRead(chatId, userId) {
    if (
      this.client &&
      this.isConnected &&
      this.client.connected &&
      this.registrationComplete
    ) {
      try {
        this.client.publish({
          destination: "/app/mark-read",
          body: JSON.stringify({ chatId, userId }),
          headers: {
            "content-type": "application/json",
          },
        });
        console.log(`✅ Marked chat ${chatId} as read for user ${userId}`);
        return true;
      } catch (error) {
        console.error("❌ Error marking chat as read:", error);
        return false;
      }
    }
    return false;
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      isConnecting: this.isConnecting,
      userId: this.currentUserId,
      subscriptionsCount: this.subscriptions.size,
      reconnectAttempts: this.reconnectAttempts,
      hasActivePromise: !!this.connectionPromise,
      clientConnected: this.client?.connected || false,
      registrationComplete: this.registrationComplete,
      wsUrl: this.wsUrl,
    };
  }

  async forceReconnect() {
    console.log("🔄 Forcing WebSocket reconnection...");

    if (!this.currentUserId) {
      const error = new Error("No user ID available for reconnection");
      console.error("❌", error.message);
      return Promise.reject(error);
    }

    const userId = this.currentUserId;
    this.cleanDisconnect();
    this.reconnectAttempts = 0;
    return this.connect(userId);
  }

  cleanDisconnect() {
    console.log("🧹 Cleaning up WebSocket connection...");

    this.connectionPromise = null;
    this.registrationComplete = false;
    this.stopHeartbeat();

    this.subscriptions.forEach((subscription, key) => {
      try {
        subscription.unsubscribe();
      } catch (error) {
        console.warn("⚠️ Error unsubscribing from:", key, error);
      }
    });
    this.subscriptions.clear();

    this.cleanupClient();
    this.isConnected = false;
    this.isConnecting = false;
  }

  // Handler management
  addHandler(eventType, handler) {
    if (!this.messageHandlers.has(eventType)) {
      this.messageHandlers.set(eventType, []);
    }
    this.messageHandlers.get(eventType).push(handler);
  }

  removeHandler(eventType, handler) {
    if (this.messageHandlers.has(eventType)) {
      const handlers = this.messageHandlers.get(eventType);
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  triggerHandler(eventType, data) {
    if (this.messageHandlers.has(eventType)) {
      this.messageHandlers.get(eventType).forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          console.error(`❌ Error in ${eventType} handler:`, error);
        }
      });
    }
  }

  disconnect() {
    console.log("🔌 Disconnecting WebSocket...");
    this.cleanDisconnect();
    this.messageHandlers.clear();
    this.currentUserId = null;
    this.reconnectAttempts = 0;
    console.log("✅ WebSocket disconnected");
  }
}

// Create singleton instance
const webSocketService = new WebSocketService();

export default webSocketService;
