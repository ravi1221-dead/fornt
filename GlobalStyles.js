import { StyleSheet } from "react-native";

// Shared theme variables
const theme = {
  colors: {
    primary: "#00BFFF",
    secondary: "#DA70D6",
    background: "#F8F8FF",
    accent: "#d8366f",
    text: "#333",
    lightText: "#888",
    input: "#D3D3D3",
    error: "red",
  },
  gradients: {
    main: [
      "#E6D6FF",
      "#ADD8E6",
      "#FFFACD",
      "#F8F8FF",
      "#F8F8FF",
      "#FFFACD",
      "#ADD8E6",
      "#E6D6FF",
    ],
  },
  spacing: {
    xs: 5,
    sm: 10,
    md: 15,
    lg: 20,
    xl: 30,
    xxl: 40,
  },
  borderRadius: {
    sm: 8,
    md: 15,
    lg: 20,
  },
};

// Global styles that can be used across the app
const globalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  gradientContainer: {
    flex: 1,
  },
});

// Login screen specific styles
const loginStyles = StyleSheet.create({
  header: {
    paddingTop: theme.spacing.md,
    paddingBottom: 0,
  },
  title: {
    fontSize: 70,
    fontWeight: "bold",
    fontFamily: "KolkerBrush_400Regular",
    paddingLeft: theme.spacing.xl,
    paddingTop: theme.spacing.sm,
    color: "#041E42",
  },
  illustrationContainer: {
    backgroundColor: "#fbe7e7",
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: theme.spacing.xl * 2,
    marginVertical: theme.spacing.md,
    padding: theme.spacing.md,
    alignItems: "center",
  },
  illustration: {
    width: 350,
    height: 100,
  },
  formContainer: {
    paddingHorizontal: theme.spacing.xxl,
    paddingTop: theme.spacing.xl * 2,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.input,
    borderRadius: theme.borderRadius.sm,
    marginBottom: theme.spacing.md,
    height: 50,
    paddingHorizontal: theme.spacing.lg,
  },
  inputError: {
    borderColor: theme.colors.error,
    borderWidth: 2,
  },
  errorText: {
    color: theme.colors.error,
    marginBottom: theme.spacing.sm,
    marginLeft: theme.spacing.lg,
  },
  inputIcon: {
    marginRight: theme.spacing.sm,
  },
  input: {
    flex: 1,
    height: 50,
  },
  forgotPassword: {
    textAlign: "right",
    color: theme.colors.text,
    marginBottom: theme.spacing.lg,
    textDecorationLine: "underline",
  },
  loginButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.sm,
    height: 40,
    width: "40%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: theme.spacing.xl + 5,
  },
  loginButtonText: {
    color: theme.colors.background,
    fontSize: 26,
    fontWeight: "bold",
  },
  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  orText: {
    fontSize: 18,
    fontWeight: "normal",
    marginRight: theme.spacing.sm,
    color: theme.colors.text,
  },
  usingText: {
    fontSize: 26,
    marginRight: theme.spacing.sm,
    color: theme.colors.text,
  },
  socialContainer: {
    flexDirection: "row",
  },
  socialButton: {
    marginHorizontal: theme.spacing.xs,
  },
  socialIcon: {
    width: 24,
    height: 24,
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: theme.spacing.md,
  },
  noAccountText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  signupText: {
    fontSize: 16,
    color: theme.colors.accent,
    fontWeight: "bold",
  },
});

// Signup screen specific styles
const signupStyles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    paddingTop: 20,
    paddingBottom: 0,
  },
  title: {
    fontSize: 60,
    fontWeight: "bold",
    fontFamily: "KolkerBrush_400Regular",
    paddingLeft: 30,
    paddingTop: 10,
    color: "#041E42",
  },
  illustrationContainer: {
    backgroundColor: "#fbe7e7",
    borderRadius: 20,
    marginHorizontal: 60,
    marginVertical: 15,
    padding: 15,
    alignItems: "center",
  },
  illustration: {
    width: 350,
    height: 100,
  },
  formContainer: {
    paddingHorizontal: 40,
    paddingTop: 60,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D3D3D3",
    borderRadius: 10,
    marginBottom: 10,
    height: 50,
    paddingHorizontal: 20,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 50,
  },
  loginButton: {
    backgroundColor: "#00BFFF",
    borderRadius: 8,
    height: 40,
    width: "40%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 35,
  },
  loginButtonText: {
    color: "#F8F8FF",
    fontSize: 20,
    fontWeight: "bold",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 0,
  },
  noAccountText: {
    fontSize: 16,
    color: "#333",
  },
  signupText: {
    fontSize: 16,
    color: "#d8366f",
    fontWeight: "bold",
  },
  errorText: {
    color: "red",
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 0,
  },
});
const HomeStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  micContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    zIndex: 1,
    position: "absolute",
  },
  micTouchable: {
    width: 300,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
  },
  mic: {
    width: 300,
    height: 280,
  },
  textContainer: {
    zIndex: 2,
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  speakNow: {
    fontSize: 60,
    fontFamily: "KolkerBrush",
    color: "#DA291C",
    textAlign: "center",
    marginTop: 100,
    textShadowColor: "rgba(195, 41, 41, 0.4)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  listeningText: {
    fontSize: 60,
    fontFamily: "KolkerBrush",
    color: "#006400",
    textAlign: "left",
    lineHeight: 65,
    textShadowColor: "rgba(118, 65, 65, 0.4)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    minWidth: 200,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  timerSection: {
    alignItems: "center",
    position: "absolute",
    bottom: 200,
    width: "100%",
  },
  timerContainer: {
    borderRadius: 10,
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  timerGradient: {
    paddingVertical: 10,
    paddingHorizontal: 70,
    borderRadius: 20,
  },
  timerText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "dark red",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  warningText: {
    color: "#FFF",
    textShadowColor: "rgba(0, 0, 0, 0.4)",
  },
  messageContainer: {
    marginTop: 10,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  messageText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#4A6FA5",
    textAlign: "center",
  },
  warningMessage: {
    color: "#D32F2F",
    fontWeight: "bold",
  },
  chatButton: {
    width: 60,
    height: 60,
    borderRadius: 25,
    backgroundColor: "#696969",
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
  },
  navbar: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 10,
    paddingVertical: 15,
    marginHorizontal: 10,
    marginBottom: 10,
  },
  navButton: {
    alignItems: "center",
  },
});

const ChatBoxStyles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "transparent",
  },
  container: {
    flex: 1,
    padding: 16,
    paddingBottom: 80, // Add extra padding at bottom to account for navbar
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingTop: 30, // Add padding at top for better spacing
  },
  messagesTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#333",
  },
  newMessageBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 25,
    paddingHorizontal: 16,
    marginBottom: 20,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#333",
  },
  recentLabel: {
    fontSize: 18,
    fontWeight: "600",
    color: "#555",
    marginBottom: 12,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20, // Add padding to list content for better spacing
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: 15,
    marginBottom: 12,
    padding: 14,
  },
  newMessageItem: {
    backgroundColor: "rgba(173, 216, 230, 0.3)",
    borderLeftWidth: 4,
    borderLeftColor: "#ADD8E6",
  },
  avatarContainer: {
    position: "relative",
    marginRight: 16,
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
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  unreadText: {
    color: "white",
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
    fontSize: 15,
    fontWeight: "bold",
    color: "#777",
  },
  messageText: {
    fontSize: 15,
    color: "#555",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
    fontWeight: "bold",
    color: "#555",
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: "#777",
    textAlign: "center",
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
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  navButton: {
    alignItems: "center",
  },
  chatButton: {
    alignItems: "center",
  },
  chatIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 25,
    backgroundColor: "#696969",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  navLabel: {
    fontSize: 12,
    color: "#696969",
    marginTop: 2,
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#555",
  },
});

const SettingsStyles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginLeft: 15,
    color: "#333",
  },
  contentContainer: {
    flex: 1,
    marginBottom: 80, // Added to prevent content from being hidden behind navbar
  },
  profileSection: {
    alignItems: "center",
    paddingVertical: 30,
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: 15,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#f0f0f0",
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
  },
  editButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: "#00BFFF",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  userName: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 16,
    color: "#666",
  },
  optionsSection: {
    paddingHorizontal: 30,
    paddingBottom: 30,
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 3,
  },
  optionDescription: {
    fontSize: 14,
    color: "#888",
  },
  separator: {
    height: 1,
    backgroundColor: "#E5E5E5",
    marginVertical: 5,
  },
  logoutOption: {
    marginTop: 20,
  },
  logoutIcon: {
    backgroundColor: "#ffe5ec",
  },
  logoutText: {
    color: "#d8366f",
    fontWeight: "bold",
  },
  navbar: {
    position: "absolute",
    bottom: 10,
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 5,
    paddingVertical: 15,
    borderTopWidth: 0,
    borderTopColor: "#ddd",

    borderRadius: 10, // Added for rounded corners
    marginHorizontal: 10, // Added for margin from edges
  },
  navButton: {
    alignItems: "center",
  },
  chatButton: {
    width: 60,
    height: 60,
    borderRadius: 25,
    backgroundColor: "#696969",
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
  },
  chatIconContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
});

const ChatPageStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#555",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    padding: 5,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 5,
  },
  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
  },
  errorBanner: {
    backgroundColor: "#FF6B6B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  errorText: {
    color: "#fff",
    fontSize: 14,
    marginLeft: 5,
  },
  chatContainer: {
    flex: 1,
  },
  messageList: {
    paddingVertical: 15,
    paddingHorizontal: 10,
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyChatText: {
    color: "#888",
    fontSize: 16,
    textAlign: "center",
    maxWidth: "80%",
  },
  messageContainer: {
    flexDirection: "row",
    marginVertical: 5,
    maxWidth: "90%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
    marginLeft: 50,
  },
  otherMessageContainer: {
    alignSelf: "flex-start",
    marginRight: 50,
  },
  chatAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 5,
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  audioMessageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  userBubble: {
    backgroundColor: "#0084FF",
  },
  otherBubble: {
    backgroundColor: "#E4E6EB",
  },
  messageText: {
    fontSize: 16,
    marginBottom: 2,
  },
  userText: {
    color: "#fff",
  },
  otherText: {
    color: "#333",
  },
  messageTime: {
    fontSize: 12,
    color: "#999",
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  audioWaveform: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 10,
    height: 20,
  },
  waveformBar: {
    width: 3,
    marginHorizontal: 2,
    borderRadius: 3,
  },
  audioDuration: {
    fontSize: 14,
    marginLeft: 5,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 16,
    backgroundColor: "#f8f8f8",
  },
  sendButton: {
    backgroundColor: "#0084FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  micButtonSmall: {
    backgroundColor: "#0084FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  recordingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  recordingContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    width: "80%",
    alignItems: "center",
  },
  recordingText: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#333",
  },
  stopRecordingButton: {
    marginVertical: 10,
  },
  recordingHint: {
    fontSize: 14,
    color: "#666",
    marginTop: 10,
  },
  processingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  processingContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  processingText: {
    fontSize: 16,
    marginTop: 10,
    color: "#333",
  },
});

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
    paddingBottom: 20,
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: 15,
    marginBottom: 10,
    padding: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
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

const ConfidantChatPageStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#555",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    padding: 5,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 5,
  },
  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
  },
  errorBanner: {
    backgroundColor: "#FF6B6B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  errorText: {
    color: "#fff",
    fontSize: 14,
    marginLeft: 5,
  },
  chatContainer: {
    flex: 1,
  },
  messageList: {
    paddingVertical: 15,
    paddingHorizontal: 10,
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyChatText: {
    color: "#888",
    fontSize: 16,
    textAlign: "center",
    maxWidth: "80%",
  },
  messageContainer: {
    flexDirection: "row",
    marginVertical: 5,
    maxWidth: "90%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
    marginLeft: 50,
  },
  otherMessageContainer: {
    alignSelf: "flex-start",
    marginRight: 50,
  },
  chatAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 5,
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  audioMessageBubble: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  mediaButtonsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: 90, // Adjust width as needed
  },
  videoButtonSmall: {
    backgroundColor: "#4682B4", // A different blue to distinguish from mic button
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  // If your micButtonSmall wasn't defined before, add this too:
  micButtonSmall: {
    backgroundColor: "#1E90FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  userBubble: {
    backgroundColor: "#0084FF",
  },
  otherBubble: {
    backgroundColor: "#E4E6EB",
  },
  messageText: {
    fontSize: 16,
    marginBottom: 2,
  },
  userText: {
    color: "#fff",
  },
  otherText: {
    color: "#333",
  },
  messageTime: {
    fontSize: 12,
    color: "#999",
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  audioWaveform: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 10,
    height: 20,
  },
  waveformBar: {
    width: 3,
    marginHorizontal: 2,
    borderRadius: 3,
  },
  audioDuration: {
    fontSize: 14,
    marginLeft: 5,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 16,
    backgroundColor: "#f8f8f8",
  },
  sendButton: {
    backgroundColor: "#0084FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  micButtonSmall: {
    backgroundColor: "#0084FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  recordingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  recordingContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    width: "80%",
    alignItems: "center",
  },
  recordingText: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#333",
  },
  stopRecordingButton: {
    marginVertical: 10,
  },
  recordingHint: {
    fontSize: 14,
    color: "#666",
    marginTop: 10,
  },
  processingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  processingContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  processingText: {
    fontSize: 16,
    marginTop: 10,
    color: "#333",
  },
});

const ForgotPasswordStyles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginLeft: 20,
    color: "#333",
  },
  formContainer: {
    paddingHorizontal: 30,
    paddingTop: 30,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#333",
  },
  instructions: {
    fontSize: 16,
    color: "#555",
    marginBottom: 25,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D3D3D3",
    borderRadius: 8,
    marginBottom: 15,
    height: 50,
    paddingHorizontal: 20,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 50,
  },
  errorText: {
    color: "red",
    marginBottom: 10,
    marginLeft: 20,
  },
  button: {
    backgroundColor: "#00BFFF",
    borderRadius: 8,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 30,
  },
  buttonText: {
    color: "#F8F8FF",
    fontSize: 18,
    fontWeight: "bold",
  },
  resendContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  timerText: {
    fontSize: 16,
    color: "#555",
  },
  resendText: {
    fontSize: 16,
    color: "#00BFFF",
    fontWeight: "bold",
  },
});

// Export styles for different screens
export {
  theme,
  globalStyles,
  loginStyles,
  signupStyles,
  HomeStyles,
  ChatBoxStyles,
  SettingsStyles,
  ChatPageStyles,
  ConfidantChatBoxStyles,
  ConfidantChatPageStyles,
  ForgotPasswordStyles,
};
