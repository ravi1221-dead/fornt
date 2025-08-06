import { TokenManager } from "./TokenManager";

class WebSocketManager {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
  }

  // Connect to WebSocket with JWT authentication
  async connect() {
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
      }

      // ✅ FIXED: Use the correct endpoint path that matches your server configuration
      // Your server is configured for "/ws", so use that path
      const wsUrl = `wss://sayit-here.com/ws/websocket?token=${encodeURIComponent(
        token
      )}`;

      console.log(
        "🔄 Connecting to WebSocket:",
        wsUrl.replace(token, "***TOKEN***")
      );

      this.ws = new WebSocket(wsUrl);

      // Return a promise that resolves when connection is established
      return new Promise((resolve) => {
        // Connection timeout
        const connectionTimeout = setTimeout(() => {
          if (!this.isConnected) {
            console.error("❌ WebSocket connection timeout");
            if (this.ws) {
              this.ws.close();
            }
            resolve(false);
          }
        }, 10000);

        // Set up event listeners
        this.ws.onopen = (event) => {
          clearTimeout(connectionTimeout);
          console.log("✅ WebSocket connected successfully");
          this.isConnected = true;
          this.reconnectAttempts = 0; // Reset attempts on successful connection
          resolve(true);
        };

        this.ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log("📨 WebSocket message received:", data);

            // Handle authentication success/error
            if (data.type === "auth_success") {
              console.log(
                "🎉 WebSocket authentication successful:",
                data.message
              );
            } else if (data.type === "auth_error") {
              console.error(
                "❌ WebSocket authentication failed:",
                data.message
              );
            }
          } catch (error) {
            console.log("📨 WebSocket raw message:", event.data);
          }
        };

        this.ws.onclose = (event) => {
          clearTimeout(connectionTimeout);
          console.log(
            `❌ WebSocket connection closed: ${event.code} ${event.reason}`
          );
          this.isConnected = false;

          // Don't resolve here if we haven't connected yet - let timeout handle it
          if (this.reconnectAttempts === 0) {
            resolve(false);
          }
        };

        this.ws.onerror = (error) => {
          clearTimeout(connectionTimeout);
          console.error("❌ WebSocket error:", error);
          this.isConnected = false;
          resolve(false);
        };
      });
    } catch (error) {
      console.error("❌ Failed to connect to WebSocket:", error);
      return false;
    }
  }

  // Auto-reconnect with exponential backoff
  async reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.pow(2, this.reconnectAttempts) * 1000; // Exponential backoff

      console.log(
        `🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms...`
      );

      setTimeout(async () => {
        const connected = await this.connect();
        if (!connected && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnect();
        }
      }, delay);
    } else {
      console.error("❌ Max reconnection attempts reached");
    }
  }

  // Disconnect WebSocket
  disconnect() {
    if (this.ws) {
      console.log("🔌 Disconnecting WebSocket...");
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.reconnectAttempts = 0;
  }

  // Check connection status
  isSocketConnected() {
    return this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  // Send message through WebSocket
  sendMessage(message) {
    if (this.isSocketConnected()) {
      this.ws.send(JSON.stringify(message));
      console.log("📤 Message sent:", message);
      return true;
    } else {
      console.error("❌ Cannot send message: WebSocket not connected");
      return false;
    }
  }

  // Get connection status
  getConnectionStatus() {
    if (!this.ws) return "DISCONNECTED";

    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return "CONNECTING";
      case WebSocket.OPEN:
        return "CONNECTED";
      case WebSocket.CLOSING:
        return "CLOSING";
      case WebSocket.CLOSED:
        return "CLOSED";
      default:
        return "UNKNOWN";
    }
  }
}

// Create singleton instance
export const webSocketManager = new WebSocketManager();
