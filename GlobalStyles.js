import { StyleSheet } from "react-native";
import { RFValue } from "react-native-responsive-fontsize";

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
  // Login styles
header: {
  paddingTop: theme.spacing.md,
  paddingBottom: 0,
},
title: {
  fontSize: RFValue(45.5),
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
  width: RFValue(227.5),
  height: RFValue(65),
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
  height: RFValue(32.5),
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
  height: RFValue(32.5),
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
  height: RFValue(26),
  width: "40%",
  alignSelf: "center",
  justifyContent: "center",
  alignItems: "center",
  marginBottom: theme.spacing.xl + RFValue(3.25),
},
loginButtonText: {
  color: theme.colors.background,
  fontSize: RFValue(16.9),
  fontWeight: "bold",
},
orContainer: {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
},
orText: {
  fontSize: RFValue(11.7),
  fontWeight: "normal",
  marginRight: theme.spacing.sm,
  color: theme.colors.text,
},
usingText: {
  fontSize: RFValue(16.9),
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
  width: RFValue(15.6),
  height: RFValue(15.6),
},
signupContainer: {
  flexDirection: "row",
  justifyContent: "center",
  marginTop: theme.spacing.md,
},
noAccountText: {
  fontSize: RFValue(10.4),
  color: theme.colors.text,
},
signupText: {
  fontSize: RFValue(10.4),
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
    paddingTop: RFValue(13),
    paddingBottom: 0,
  },
  title: {
    fontSize: RFValue(39),
    fontWeight: "bold",
    fontFamily: "KolkerBrush_400Regular",
    paddingLeft: RFValue(19.5),
    paddingTop: RFValue(6.5),
    color: "#041E42",
  },
  illustrationContainer: {
    backgroundColor: "#fbe7e7",
    borderRadius: RFValue(13),
    marginHorizontal: RFValue(39),
    marginVertical: RFValue(9.75),
    padding: RFValue(9.75),
    alignItems: "center",
  },
  illustration: {
    width: RFValue(227.5),
    height: RFValue(65),
  },
  formContainer: {
    paddingHorizontal: RFValue(26),
    paddingTop: RFValue(39),
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D3D3D3",
    borderRadius: RFValue(6.5),
    marginBottom: RFValue(6.5),
    height: RFValue(32.5),
    paddingHorizontal: RFValue(13),
  },
  inputIcon: {
    marginRight: RFValue(6.5),
  },
  input: {
    flex: 1,
    height: RFValue(32.5),
  },
  loginButton: {
    backgroundColor: "#00BFFF",
    borderRadius: RFValue(5.2),
    height: RFValue(26),
    width: "40%",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: RFValue(22.75),
  },
  loginButtonText: {
    color: "#F8F8FF",
    fontSize: RFValue(13),
    fontWeight: "bold",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 0,
  },
  noAccountText: {
    fontSize: RFValue(10.4),
    color: "#333",
  },
  signupText: {
    fontSize: RFValue(10.4),
    color: "#d8366f",
    fontWeight: "bold",
  },
  errorText: {
    color: "red",
    fontSize: RFValue(7.8),
    marginBottom: RFValue(6.5),
    marginLeft: 0,
  },
});

// Home Styles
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
    width: RFValue(195),
    height: RFValue(182),
    alignItems: "center",
    justifyContent: "center",
  },
  mic: {
    width: RFValue(195),
    height: RFValue(182),
  },
  textContainer: {
    zIndex: 2,
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  speakNow: {
    fontSize: RFValue(39),
    fontFamily: "KolkerBrush",
    color: "#DA291C",
    textAlign: "center",
    marginTop: RFValue(65),
    textShadowColor: "rgba(195, 41, 41, 0.4)",
    textShadowOffset: { width: RFValue(0.65), height: RFValue(0.65) },
    textShadowRadius: RFValue(1.95),
  },
  listeningText: {
    fontSize: RFValue(39),
    fontFamily: "KolkerBrush",
    color: "#006400",
    textAlign: "left",
    lineHeight: RFValue(42.25),
    textShadowColor: "rgba(118, 65, 65, 0.4)",
    textShadowOffset: { width: RFValue(0.65), height: RFValue(0.65) },
    textShadowRadius: RFValue(1.3),
    minWidth: RFValue(130),
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  timerSection: {
    alignItems: "center",
    position: "absolute",
    bottom: RFValue(130),
    width: "100%",
  },
  timerContainer: {
    borderRadius: RFValue(6.5),
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1.3) },
    shadowOpacity: 0.3,
    shadowRadius: RFValue(2.6),
  },
  timerGradient: {
    paddingVertical: RFValue(6.5),
    paddingHorizontal: RFValue(45.5),
    borderRadius: RFValue(13),
  },
  timerText: {
    fontSize: RFValue(23.4),
    fontWeight: "bold",
    color: "dark red",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: RFValue(0.65), height: RFValue(0.65) },
    textShadowRadius: RFValue(1.3),
  },
  warningText: {
    color: "#FFF",
    textShadowColor: "rgba(0, 0, 0, 0.4)",
  },
  messageContainer: {
    marginTop: RFValue(6.5),
    paddingHorizontal: RFValue(13),
    paddingVertical: RFValue(5.2),
    borderRadius: RFValue(9.75),
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  messageText: {
    fontSize: RFValue(11.7),
    fontWeight: "600",
    color: "#4A6FA5",
    textAlign: "center",
  },
  warningMessage: {
    color: "#D32F2F",
    fontWeight: "bold",
  },
  chatButton: {
    width: RFValue(60),
    height: RFValue(60),
    borderRadius: RFValue(25),
    backgroundColor: "#696969",
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
  },
  navbar: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: RFValue(6.5),
    paddingVertical: RFValue(9.75),
    marginHorizontal: RFValue(6.5),
    marginBottom: RFValue(6.5),
  },
  navButton: {
    alignItems: "center",
  },
});

// ChatBox Styles
const ChatBoxStyles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "transparent",
  },
  container: {
    flex: 1,
    padding: RFValue(10.4),
    paddingBottom: RFValue(52),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(10.4),
    paddingTop: RFValue(19.5),
  },
  messagesTitle: {
    fontSize: RFValue(18.2),
    fontWeight: "bold",
    color: "#333",
  },
  newMessageBtn: {
    padding: RFValue(5.2),
    borderRadius: RFValue(13),
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: RFValue(16.25),
    paddingHorizontal: RFValue(10.4),
    marginBottom: RFValue(13),
    height: RFValue(28.6),
  },
  searchInput: {
    flex: 1,
    marginLeft: RFValue(6.5),
    fontSize: RFValue(10.4),
    color: "#333",
  },
  recentLabel: {
    fontSize: RFValue(11.7),
    fontWeight: "600",
    color: "#555",
    marginBottom: RFValue(7.8),
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: RFValue(13),
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: RFValue(9.75),
    marginBottom: RFValue(7.8),
    padding: RFValue(9.1),
  },
  newMessageItem: {
    backgroundColor: "rgba(173, 216, 230, 0.3)",
    borderLeftWidth: RFValue(2.6),
    borderLeftColor: "#ADD8E6",
  },
  avatarContainer: {
    position: "relative",
    marginRight: RFValue(10.4),
  },
  profileImage: {
    width: RFValue(32.5),
    height: RFValue(32.5),
    borderRadius: RFValue(16.25),
  },
  unreadBadge: {
    position: "absolute",
    top: RFValue(-3.25),
    right: RFValue(-3.25),
    backgroundColor: "#FF6B6B",
    width: RFValue(13),
    height: RFValue(13),
    borderRadius: RFValue(6.5),
    justifyContent: "center",
    alignItems: "center",
  },
  unreadText: {
    color: "white",
    fontSize: RFValue(7.8),
    fontWeight: "bold",
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(2.6),
  },
  name: {
    fontSize: RFValue(10.4),
    fontWeight: "600",
    color: "#333",
  },
  timeText: {
    fontSize: RFValue(9.75),
    fontWeight: "bold",
    color: "#777",
  },
  messageText: {
    fontSize: RFValue(9.75),
    color: "#555",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: RFValue(26),
    paddingHorizontal: RFValue(13),
  },
  emptyIcon: {
    width: RFValue(52),
    height: RFValue(52),
    marginBottom: RFValue(13),
    opacity: 0.7,
  },
  emptyTitle: {
    fontSize: RFValue(14.3),
    fontWeight: "bold",
    color: "#555",
    marginBottom: RFValue(6.5),
  },
  emptyText: {
    fontSize: RFValue(10.4),
    color: "#777",
    textAlign: "center",
    lineHeight: RFValue(15.6),
  },
  navbar: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: RFValue(6.5),
    paddingVertical: RFValue(6.5),
    marginHorizontal: RFValue(6.5),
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
    width: RFValue(60),
    height: RFValue(60),
    borderRadius: RFValue(25),
    backgroundColor: "#696969",
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
  },
  chatIconContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  navLabel: {
    fontSize: RFValue(7.8),
    color: "#696969",
    marginTop: RFValue(1.3),
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
  },
  loadingText: {
    marginTop: RFValue(10.4),
    fontSize: RFValue(10.4),
    color: "#555",
  },
});

// Settings Styles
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
    paddingTop: RFValue(13),
    paddingHorizontal: RFValue(13),
    paddingBottom: RFValue(9.75),
  },
  backButton: {
    padding: RFValue(3.25),
  },
  headerTitle: {
    fontSize: RFValue(15.6),
    fontWeight: "bold",
    marginLeft: RFValue(9.75),
    color: "#333",
  },
  contentContainer: {
    flex: 1,
    marginBottom: RFValue(52),
  },
  profileSection: {
    alignItems: "center",
    paddingVertical: RFValue(19.5),
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: RFValue(9.75),
  },
  profileImage: {
    width: RFValue(65),
    height: RFValue(65),
    borderRadius: RFValue(32.5),
    borderWidth: RFValue(1.95),
    borderColor: "#fff",
    backgroundColor: "#f0f0f0",
  },
  profileImagePlaceholder: {
    width: RFValue(65),
    height: RFValue(65),
    borderRadius: RFValue(32.5),
    borderWidth: RFValue(1.95),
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
    width: RFValue(20.8),
    height: RFValue(20.8),
    borderRadius: RFValue(10.4),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  userName: {
    fontSize: RFValue(14.3),
    fontWeight: "bold",
    color: "#333",
    marginBottom: RFValue(3.25),
  },
  userEmail: {
    fontSize: RFValue(10.4),
    color: "#666",
  },
  optionsSection: {
    paddingHorizontal: RFValue(19.5),
    paddingBottom: RFValue(19.5),
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: RFValue(6.5),
  },
  optionIconContainer: {
    width: RFValue(26),
    height: RFValue(26),
    borderRadius: RFValue(13),
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: RFValue(9.75),
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: RFValue(10.4),
    fontWeight: "500",
    color: "#333",
    marginBottom: RFValue(1.95),
  },
  optionDescription: {
    fontSize: RFValue(9.1),
    color: "#888",
  },
  separator: {
    height: 1,
    backgroundColor: "#E5E5E5",
    marginVertical: RFValue(3.25),
  },
  logoutOption: {
    marginTop: RFValue(13),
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
    bottom: RFValue(6.5),
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: RFValue(3.25),
    paddingVertical: RFValue(9.75),
    borderTopWidth: 0,
    borderTopColor: "#ddd",
    borderRadius: RFValue(6.5),
    marginHorizontal: RFValue(6.5),
  },
  navButton: {
    alignItems: "center",
  },
  // chatButton: {
  //   width: RFValue(39),
  //   height: RFValue(39),
  //   borderRadius: RFValue(16.25),
  //   backgroundColor: "#696969",
  //   justifyContent: "center",
  //   alignItems: "center",
  //   elevation: 10,
  // },
  chatButton: {
    width: RFValue(60),
    height: RFValue(60),
    borderRadius: RFValue(25),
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

// ChatPage Styles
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
    marginTop: RFValue(6.5),
    fontSize: RFValue(10.4),
    color: "#555",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: RFValue(7.8),
    paddingHorizontal: RFValue(9.75),
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(1.3) },
    shadowOpacity: 0.1,
    shadowRadius: RFValue(1.3),
  },
  backButton: {
    padding: RFValue(3.25),
  },
  headerAvatar: {
    width: RFValue(26),
    height: RFValue(26),
    borderRadius: RFValue(13),
    marginLeft: RFValue(3.25),
  },
  headerInfo: {
    marginLeft: RFValue(6.5),
    flex: 1,
  },
  headerTitle: {
    fontSize: RFValue(11.7),
    fontWeight: "bold",
    color: "#333",
  },
  headerSubtitle: {
    fontSize: RFValue(9.1),
    color: "#666",
  },
  errorBanner: {
    backgroundColor: "#FF6B6B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: RFValue(5.2),
    paddingHorizontal: RFValue(9.75),
  },
  errorText: {
    color: "#fff",
    fontSize: RFValue(9.1),
    marginLeft: RFValue(3.25),
  },
  chatContainer: {
    flex: 1,
  },
  messageList: {
    paddingVertical: RFValue(9.75),
    paddingHorizontal: RFValue(6.5),
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: RFValue(65),
  },
  emptyChatText: {
    color: "#888",
    fontSize: RFValue(10.4),
    textAlign: "center",
    maxWidth: "80%",
  },
  messageContainer: {
    flexDirection: "row",
    marginVertical: RFValue(3.25),
    maxWidth: "90%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
    marginLeft: RFValue(32.5),
  },
  otherMessageContainer: {
    alignSelf: "flex-start",
    marginRight: RFValue(32.5),
  },
  chatAvatar: {
    width: RFValue(19.5),
    height: RFValue(19.5),
    borderRadius: RFValue(9.75),
    marginRight: RFValue(3.25),
  },
  messageBubble: {
    borderRadius: RFValue(11.7),
    paddingHorizontal: RFValue(7.8),
    paddingVertical: RFValue(5.2),
    maxWidth: "100%",
  },
  audioMessageBubble: {
    borderRadius: RFValue(11.7),
    paddingHorizontal: RFValue(7.8),
    paddingVertical: RFValue(5.2),
    maxWidth: "100%",
  },
  userBubble: {
    backgroundColor: "#0084FF",
  },
  otherBubble: {
    backgroundColor: "#E4E6EB",
  },
  messageText: {
    fontSize: RFValue(10.4),
    marginBottom: RFValue(1.3),
  },
  userText: {
    color: "#fff",
  },
  otherText: {
    color: "#333",
  },
  messageTime: {
    fontSize: RFValue(7.8),
    color: "#999",
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: RFValue(3.25),
  },
  audioWaveform: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: RFValue(6.5),
    height: RFValue(13),
  },
  waveformBar: {
    width: RFValue(1.95),
    marginHorizontal: RFValue(1.3),
    borderRadius: RFValue(1.95),
  },
  audioDuration: {
    fontSize: RFValue(9.1),
    marginLeft: RFValue(3.25),
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: RFValue(6.5),
    paddingVertical: RFValue(5.2),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: RFValue(13),
    paddingHorizontal: RFValue(9.75),
    paddingVertical: RFValue(5.2),
    maxHeight: RFValue(65),
    fontSize: RFValue(10.4),
    backgroundColor: "#f8f8f8",
  },
  sendButton: {
    backgroundColor: "#0084FF",
    width: RFValue(26),
    height: RFValue(26),
    borderRadius: RFValue(13),
    justifyContent: "center",
    alignItems: "center",
    marginLeft: RFValue(5.2),
  },
  micButtonSmall: {
    backgroundColor: "#0084FF",
    width: RFValue(26),
    height: RFValue(26),
    borderRadius: RFValue(13),
    justifyContent: "center",
    alignItems: "center",
    marginLeft: RFValue(5.2),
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
    borderRadius: RFValue(7.8),
    padding: RFValue(13),
    width: "80%",
    alignItems: "center",
  },
  recordingText: {
    fontSize: RFValue(11.7),
    fontWeight: "bold",
    marginBottom: RFValue(13),
    color: "#333",
  },
  stopRecordingButton: {
    marginVertical: RFValue(6.5),
  },
  recordingHint: {
    fontSize: RFValue(9.1),
    color: "#666",
    marginTop: RFValue(6.5),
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
    borderRadius: RFValue(7.8),
    padding: RFValue(13),
    alignItems: "center",
  },
  processingText: {
    fontSize: RFValue(10.4),
    marginTop: RFValue(6.5),
    color: "#333",
  },
});

// ConfidantChatBox Styles
const ConfidantChatBoxStyles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#F7F7F7",
  },
  container: {
    flex: 1,
    padding: RFValue(9.75),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(10.4),
    paddingTop: RFValue(19.5),
  },
  messagesTitle: {
    fontSize: RFValue(15.6),
    fontWeight: "700",
    color: "#333",
  },
  newMessageBtn: {
    width: RFValue(26),
    height: RFValue(26),
    borderRadius: RFValue(13),
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(0.65) },
    shadowOpacity: 0.2,
    shadowRadius: RFValue(0.65),
    elevation: 2,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: RFValue(9.75),
    paddingHorizontal: RFValue(9.75),
    marginBottom: RFValue(9.75),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(0.65) },
    shadowOpacity: 0.1,
    shadowRadius: RFValue(0.65),
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    height: RFValue(29.25),
    paddingLeft: RFValue(6.5),
    color: "#333",
  },
  recentLabel: {
    fontSize: RFValue(10.4),
    fontWeight: "600",
    color: "#555",
    marginBottom: RFValue(6.5),
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: RFValue(13),
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6D6FF",
    borderRadius: RFValue(9.75),
    marginBottom: RFValue(6.5),
    padding: RFValue(6.5),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(0.65) },
    shadowOpacity: 0.1,
    shadowRadius: RFValue(0.65),
    elevation: 1,
  },
  newMessageItem: {
    backgroundColor: "#F0F8FF",
    borderLeftWidth: RFValue(1.95),
    borderLeftColor: "#4682B4",
  },
  avatarContainer: {
    position: "relative",
    marginRight: RFValue(7.8),
  },
  profileImage: {
    width: RFValue(32.5),
    height: RFValue(32.5),
    borderRadius: RFValue(16.25),
  },
  unreadBadge: {
    position: "absolute",
    top: RFValue(-3.25),
    right: RFValue(-3.25),
    backgroundColor: "#FF6B6B",
    borderRadius: RFValue(6.5),
    minWidth: RFValue(13),
    height: RFValue(13),
    justifyContent: "center",
    alignItems: "center",
  },
  unreadText: {
    color: "#FFF",
    fontSize: RFValue(7.8),
    fontWeight: "bold",
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: RFValue(2.6),
  },
  name: {
    fontSize: RFValue(10.4),
    fontWeight: "600",
    color: "#333",
  },
  timeText: {
    fontSize: RFValue(7.8),
    color: "#888",
  },
  messageText: {
    fontSize: RFValue(9.1),
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: RFValue(32.5),
  },
  emptyIcon: {
    width: RFValue(52),
    height: RFValue(52),
    opacity: 0.5,
    marginBottom: RFValue(13),
  },
  emptyTitle: {
    fontSize: RFValue(11.7),
    fontWeight: "600",
    color: "#555",
    marginBottom: RFValue(5.2),
  },
  emptyText: {
    fontSize: RFValue(9.1),
    color: "#888",
    textAlign: "center",
    paddingHorizontal: RFValue(19.5),
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: RFValue(6.5),
    fontSize: RFValue(10.4),
    color: "#555",
  },
});

// ConfidantChatPage Styles
const ConfidantChatPageStyles = StyleSheet.create({
  container: {
  flex: 1,
  //backgroundColor: "#fff",
  backgroundColor: "transparent",
},
loadingContainer: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: "#f5f5f5",
},
loadingText: {
  marginTop: RFValue(6.5),
  fontSize: RFValue(10.4),
  color: "#555",
},

// Header styles
header: {
  flexDirection: "row",
  alignItems: "center",
  paddingVertical: RFValue(7.8),
  paddingHorizontal: RFValue(9.75),
  borderBottomWidth: 1,
  borderBottomColor: "#4A6CF7",
  elevation: 3,
  shadowColor: "#000",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.1,
  shadowRadius: RFValue(1.3),
},
backButton: {
  padding: RFValue(3.25),
},
headerAvatar: {
  width: RFValue(32.5),
  height: RFValue(32.5),
  borderRadius: RFValue(9.75),
  marginLeft: RFValue(3.25),
},
headerInfo: {
  marginLeft: RFValue(6.5),
  flex: 1,
},
headerTitle: {
  fontSize: RFValue(13),
  fontWeight: "bold",
  color: "#333",
  paddingTop: RFValue(6.5)
},
headerSubtitle: {
  fontSize: RFValue(9.1),
  color: "#666",
},

// Error banner
errorBanner: {
  backgroundColor: "#FF6B6B",
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: RFValue(5.2),
  paddingHorizontal: RFValue(9.75),
},
errorText: {
  color: "#fff",
  fontSize: RFValue(9.1),
  marginLeft: RFValue(3.25),
},

// Chat container
chatContainer: {
  flex: 1,
},
messageList: {
  paddingVertical: RFValue(9.75),
  paddingHorizontal: RFValue(6.5),
},
emptyChatContainer: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  paddingTop: RFValue(65),
},
emptyChatText: {
  color: "#888",
  fontSize: RFValue(10.4),
  textAlign: "center",
  maxWidth: "80%",
},

// Message container styles
messageContainer: {
  flexDirection: "row",
  marginVertical: RFValue(3.25),
  maxWidth: "90%",
},
userMessageContainer: {
  alignSelf: "flex-end",
  marginLeft: RFValue(32.5),
},
otherMessageContainer: {
  alignSelf: "flex-start",
  marginRight: RFValue(32.5),
},
chatAvatar: {
  width: RFValue(19.5),
  height: RFValue(19.5),
  borderRadius: RFValue(9.75),
  marginHorizontal: RFValue(3.25),
},
videoIconAvatar: {
  width: RFValue(19.5),
  height: RFValue(19.5),
  borderRadius: RFValue(9.75),
  backgroundColor: "#4D6D9A",
  justifyContent: "center",
  alignItems: "center",
  marginHorizontal: RFValue(3.25),
},

// Message bubble styles
messageBubble: {
  borderRadius: RFValue(11.7),
  paddingHorizontal: RFValue(7.8),
  paddingVertical: RFValue(5.2),
  maxWidth: "100%",
},
otherBubble: {
  backgroundColor: "#b9becb45",
  paddingTop: RFValue(3.25),
  paddingBottom: RFValue(3.25)
},
messageText: {
  fontSize: RFValue(10.4),
  marginBottom: RFValue(1.3),
},
userText: {
  color: "#1C1C1C",
  fontWeight: 'bold',
},
otherText: {
  color: "#333",
  fontWeight: 'bold',
},
messageTime: {
  fontSize: RFValue(7.8),
  color: "#999",
},
videoMessageWrapper: {
  flex: 1,
  maxWidth: '100%',
},
videoMessageBubble: {
  borderRadius: RFValue(13),
  padding: RFValue(9.75),
  marginVertical: RFValue(2.6),
  maxWidth: "85%",
  shadowColor: "#000",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.1,
  shadowRadius: RFValue(6.5),
  elevation: 3,
},
videoContainer: {
  position: 'relative',
  width: RFValue(130),
  height: RFValue(182),
  borderRadius: RFValue(9.1),
  marginVertical: RFValue(3.25),
  overflow: 'hidden',
  backgroundColor: '#000',
  alignSelf: 'flex-end',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
},
videoMessageTime: {
  fontSize: RFValue(7.8),
  color: '#999',
  marginTop: RFValue(2.6),
  alignSelf: 'flex-end',
},
userVideoMessageTime: {
  textAlign: 'right',
  alignSelf: 'flex-end',
  marginRight: 0,
},
otherVideoMessageTime: {
  textAlign: 'left',
  alignSelf: 'flex-start',
  marginLeft: 0,
},
videoPlayer: {
  width: RFValue(130),
  height: RFValue(182),
  backgroundColor: "#000",
  paddingBottom: RFValue(6.5)
},
playPauseButton: {
  width: RFValue(6.5),
  height: RFValue(6.5),
  borderRadius: RFValue(16.25),
  backgroundColor: "#4A6CF7",
  justifyContent: "center",
  alignItems: "center",
},
uploadingOverlay: {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: "rgba(0, 0, 0, 0.5)",
  justifyContent: "center",
  alignItems: "center",
  borderRadius: RFValue(7.8),
},
uploadingText: {
  color: "white",
  fontSize: RFValue(7.15),
  marginTop: RFValue(2.6),
  fontWeight: "500",
  textAlign: 'center',
},
// Fullscreen video modal styles
fullscreenContainer: {
  flex: 1,
  backgroundColor: "#000",
  justifyContent: "center",
  alignItems: "center",
},
fullscreenCloseButton: {
  position: "absolute",
  top: RFValue(32.5),
  right: RFValue(13),
  zIndex: 1000,
  width: RFValue(26),
  height: RFValue(26),
  borderRadius: RFValue(13),
  backgroundColor: "rgba(0, 0, 0, 0.5)",
  justifyContent: "center",
  alignItems: "center",
},
fullscreenVideoPlayer: {
  width: "100%",
  height: "100%",
},
fullscreenVideoInfo: {
  position: "absolute",
  bottom: RFValue(39),
  left: RFValue(13),
  right: RFValue(13),
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
},
fullscreenVideoDuration: {
  color: "white",
  fontSize: RFValue(9.1),
  fontWeight: "500",
},
fullscreenVideoTime: {
  color: "white",
  fontSize: RFValue(9.1),
},

// Audio message styles
audioMessageBubble: {
  borderRadius: RFValue(11.7),
  paddingHorizontal: RFValue(7.8),
  paddingVertical: RFValue(7.8),
  maxWidth: '100%',
  marginBottom: RFValue(2.6),
},
audioPlayer: {
  flexDirection: "row",
  alignItems: "center",
  paddingVertical: RFValue(5.2),
  paddingHorizontal: RFValue(2.6),
  minHeight: RFValue(39),
},

// New larger play button style
audioPlayButton: {
  width: RFValue(29.25),
  height: RFValue(29.25),
  borderRadius: RFValue(14.625),
  justifyContent: 'center',
  alignItems: 'center',
  marginRight: RFValue(6.5),
  borderWidth: Platform.OS === 'android' ? 1 : 0,
  borderColor: 'rgba(255,255,255,0.3)',
},
// New container for progress bar and time
progressAndTimeContainer: {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  minHeight: RFValue(13),
},

audioDuration: {
  fontSize: RFValue(9.75),
  marginLeft: RFValue(3.25),
},
// Processing overlay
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
  backgroundColor: "transparent",
  borderRadius: RFValue(7.8),
  padding: RFValue(13),
  alignItems: "center",
},
processingText: {
  fontSize: RFValue(10.4),
  marginTop: RFValue(6.5),
  color: "#333",
},
videoOverlay: {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: "rgba(130, 116, 116, 0.4)",
},
playButton: {
  backgroundColor: "rgba(0,0,0,0.7)",
  borderRadius: RFValue(22.75),
  width: RFValue(45.5),
  height: RFValue(45.5),
  justifyContent: "center",
  alignItems: "center",
  shadowColor: "#4A6CF7",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.25,
  shadowRadius: RFValue(2.5),
  elevation: 5,
},

// New fullscreen control styles
fullscreenControls: {
  position: "absolute",
  bottom: RFValue(19.5),
  left: RFValue(13),
  right: RFValue(13),
  flexDirection: "row",
  alignItems: "center",
  backgroundColor: "rgba(0,0,0,0.6)",
  borderRadius: RFValue(16.25),
  paddingHorizontal: RFValue(9.75),
  paddingVertical: RFValue(6.5),
},
fullscreenPlayButton: {
  width: RFValue(26),
  height: RFValue(26),
  borderRadius: RFValue(13),
  backgroundColor: "rgba(255,255,255,0.2)",
  justifyContent: "center",
  alignItems: "center",
  marginRight: RFValue(9.75),
},
progressContainer: {
  flex: 1,
  marginRight: RFValue(9.75),
},
progressBarBackground: {
  height: RFValue(2.6),
  backgroundColor: "rgba(255,255,255,0.3)",
  borderRadius: RFValue(1.3),
  overflow: "hidden",
},
progressBarFill: {
  height: "100%",
  backgroundColor: "#de7f0aff",
  borderRadius: RFValue(1.3),
},
timeDisplay: {
  color: "white",
  fontSize: RFValue(9.1),
  fontWeight: "500",
  minWidth: RFValue(52),
  textAlign: "right",
},
videoThumbnail: {
  width: '100%',
  height: '100%',
  backgroundColor: "#f0f0f0",
  borderRadius: RFValue(7.8),
},
centeredVideoButtonContainer: {
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: "transparent",
  paddingVertical: RFValue(10.4),
},
largeVideoButton: {
  backgroundColor: "#4682B4",
  width: RFValue(45.5),
  height: RFValue(45.5),
  borderRadius: RFValue(22.75),
  justifyContent: "center",
  alignItems: "center",
  position: "absolute",
  top: RFValue(-16.25),
  shadowColor: "#000",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.25,
  shadowRadius: RFValue(2.5),
  elevation: 5,
},
bottomButtonContainer: {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  height: RFValue(45.5),
  backgroundColor: 'rgba(223, 229, 234, 0.95)',
  borderTopWidth: 1,
  borderTopColor: '#1c1a1aff',
  justifyContent: 'center',
  alignItems: 'center',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: RFValue(-1.3) },
  shadowOpacity: 0.1,
  shadowRadius: RFValue(2.6),
  elevation: 5,
},
disabledButton: {
  opacity: 0.6,
},
audioProgressContainer: {
  flex: 1,
  justifyContent: 'center',
  marginRight: RFValue(2.6),
  height: RFValue(13),
},
audioProgressBackground: {
  height: RFValue(3.25),
  borderRadius: RFValue(1.95),
  overflow: 'hidden',
},
audioProgressFill: {
  height: '100%',
  borderRadius: RFValue(1.95),
  minWidth: 1,
},
// Add these new styles:
timeDisplayContainer: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'flex-end',
  minWidth: RFValue(26),
},
timeSeparator: {
  fontSize: RFValue(7.8),
  fontWeight: '500',
  marginHorizontal: RFValue(1.3),
  includeFontPadding: false,
  textAlignVertical: 'center',
},
audioTimeDisplay: {
  fontSize: RFValue(9.1),
  fontWeight: '500',
  textAlignVertical: 'center',
},  
audioCurrentTimeDisplay: {
  fontSize: RFValue(9.1),
  fontWeight: '500',
  textAlignVertical: 'center',
},

audioMessageWrapper: {
  flex: 1,
},
audioMessageTime: {
  fontSize: RFValue(7.8),
  color: '#999',
  marginTop: RFValue(1.3),
},
userMessageTime: {
  textAlign: 'center',
  paddingRight: RFValue(13),
  color: '#333',
  fontSize: RFValue(7.8),
  fontWeight: 'bold',
  marginRight: RFValue(1.3),
},
otherMessageTime: {
  textAlign: 'right',
  color: '#333',
  fontSize: RFValue(7.8),
  fontWeight: 'bold',
  paddingRight: RFValue(6.5)
},
uploadingPlayButton: {
  backgroundColor: "rgba(0, 0, 0, 0.8)",
  borderRadius: RFValue(22.75),
  width: RFValue(45.5),
  height: RFValue(45.5),
  justifyContent: "center",
  alignItems: "center",
  shadowColor: "#000",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.25,
  shadowRadius: RFValue(2.5),
  elevation: 5,
},

// Failed state for play button
failedPlayButton: {
  backgroundColor: "rgba(255, 107, 107, 0.9)",
  borderRadius: RFValue(22.75),
  width: RFValue(45.5),
  height: RFValue(45.5),
  justifyContent: "center",
  alignItems: "center",
  shadowColor: "#FF6B6B",
  shadowOffset: { width: 0, height: RFValue(1.3) },
  shadowOpacity: 0.25,
  shadowRadius: RFValue(2.5),
  elevation: 5,
},
uploadProgressIndicator: {
  position: 'absolute',
  zIndex: 10,
},
uploadIndicatorBackground: {
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  borderRadius: RFValue(7.8),
  padding: RFValue(2.6),
  minWidth: RFValue(15.6),
  minHeight: RFValue(15.6),
  justifyContent: 'center',
  alignItems: 'center',
},
});

// ForgotPassword Styles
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
    paddingHorizontal: RFValue(13),
    paddingVertical: RFValue(13),
  },
  backButton: {
    padding: RFValue(3.25),
  },
  headerTitle: {
    fontSize: RFValue(15.6),
    fontWeight: "bold",
    marginLeft: RFValue(13),
    color: "#333",
  },
  formContainer: {
    paddingHorizontal: RFValue(19.5),
    paddingTop: RFValue(19.5),
  },
  sectionTitle: {
    fontSize: RFValue(14.3),
    fontWeight: "bold",
    marginBottom: RFValue(6.5),
    color: "#333",
  },
  instructions: {
    fontSize: RFValue(10.4),
    color: "#555",
    marginBottom: RFValue(16.25),
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D3D3D3",
    borderRadius: RFValue(5.2),
    marginBottom: RFValue(9.75),
    height: RFValue(32.5),
    paddingHorizontal: RFValue(13),
  },
  inputIcon: {
    marginRight: RFValue(6.5),
  },
  input: {
    flex: 1,
    height: RFValue(32.5),
  },
  errorText: {
    color: "red",
    marginBottom: RFValue(6.5),
    marginLeft: RFValue(13),
  },
  button: {
    backgroundColor: "#00BFFF",
    borderRadius: RFValue(5.2),
    height: RFValue(32.5),
    justifyContent: "center",
    alignItems: "center",
    marginTop: RFValue(13),
    marginBottom: RFValue(19.5),
  },
  buttonText: {
    color: "#F8F8FF",
    fontSize: RFValue(11.7),
    fontWeight: "bold",
  },
  resendContainer: {
    alignItems: "center",
    marginBottom: RFValue(13),
  },
  timerText: {
    fontSize: RFValue(10.4),
    color: "#555",
  },
  resendText: {
    fontSize: RFValue(10.4),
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
