import { StyleSheet } from 'react-native';

// Shared theme variables
const theme = {
  colors: {
    primary: '#00BFFF',
    secondary: '#DA70D6',
    background: '#F8F8FF',
    accent: '#d8366f',
    text: '#333',
    lightText: '#888',
    input: '#D3D3D3',
    error: 'red',
  },
  gradients: {
    main: ['#DA70D6', '#ADD8E6', '#FFFACD', '#F8F8FF', '#F8F8FF', '#FFFACD', '#ADD8E6', '#DA70D6'],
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
  }
};

// Global styles that can be used across the app
const globalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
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
    fontWeight: 'bold',
    fontFamily: 'KolkerBrush_400Regular',
    paddingLeft: theme.spacing.xl,
    paddingTop: theme.spacing.sm,
    color: '#041E42',
  },
  illustrationContainer: {
    backgroundColor: '#fbe7e7',
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: theme.spacing.xl * 2,
    marginVertical: theme.spacing.md,
    padding: theme.spacing.md,
    alignItems: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    textAlign: 'right',
    color: theme.colors.text,
    marginBottom: theme.spacing.lg,
    textDecorationLine: 'underline',
  },
  loginButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.sm,
    height: 40,
    width: '40%',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.xl + 5,
  },
  loginButtonText: {
    color: theme.colors.background,
    fontSize: 26,
    fontWeight: 'bold',
  },
  orContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orText: {
    fontSize: 18,
    fontWeight: 'normal',
    marginRight: theme.spacing.sm,
    color: theme.colors.text,
  },
  usingText: {
    fontSize: 26,
    marginRight: theme.spacing.sm,
    color: theme.colors.text,
  },
  socialContainer: {
    flexDirection: 'row',
  },
  socialButton: {
    marginHorizontal: theme.spacing.xs,
  },
  socialIcon: {
    width: 24,
    height: 24,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: theme.spacing.md,
  },
  noAccountText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  signupText: {
    fontSize: 16,
    color: theme.colors.accent,
    fontWeight: 'bold',
  },
});


// Signup screen specific styles
const signupStyles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    paddingTop: 20,
    paddingBottom: 0,
  },
  title: {
    fontSize: 60,
    fontWeight: 'bold',
    fontFamily: 'KolkerBrush_400Regular',
    paddingLeft: 30,
    paddingTop: 10,
    color: '#041E42',
  },
  illustrationContainer: {
    backgroundColor: '#fbe7e7',
    borderRadius: 20,
    marginHorizontal: 60,
    marginVertical: 15,
    padding: 15,
    alignItems: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D3D3D3',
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
    backgroundColor: '#00BFFF',
    borderRadius: 8,
    height: 40,
    width: '40%',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 35,
  },
  loginButtonText: {
    color: '#F8F8FF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 0,
  },
  noAccountText: {
    fontSize: 16,
    color: '#333',
  },
  signupText: {
    fontSize: 16,
    color: '#d8366f',
    fontWeight: 'bold',
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 0,
  }

});
const HomeStyles = StyleSheet.create({
    container: { 
    flex: 1 
  },
  mainContent: { 
    flex: 1, 
    alignItems: "center", 
    justifyContent: "center",
    position: "relative"
  },
  micContainer: { 
    alignItems: "center", 
    justifyContent: "center", 
    backgroundColor: "transparent",
    zIndex: 1,
    position: "absolute"
  },
  micTouchable: {
    width: 300, 
    height: 280,
    alignItems: "center",
    justifyContent: "center"
  },
  mic: { 
    width: 300, 
    height: 280 
  },
  textContainer: {
    zIndex: 2,
    position: "absolute",
    alignItems: "center",
    justifyContent: "center"
  },
  speakNow: {
    fontSize: 60,
    fontFamily: "KolkerBrush",
    color: "#DA291C",
    textAlign: "center",
    marginTop: 100,
    textShadowColor: 'rgba(195, 41, 41, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  listeningText: {
    fontSize: 60,
    fontFamily: "KolkerBrush",
    color: "#006400",
    textAlign: "left",
    lineHeight: 65,
    textShadowColor: 'rgba(118, 65, 65, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    minWidth: 200,
    includeFontPadding: false,
    textAlignVertical: 'center'
  },
  chatButton: { 
    width: 60, 
    height: 60, 
    borderRadius: 25, 
    backgroundColor: "#696969", 
    justifyContent: "center", 
    alignItems: "center", 
    elevation: 10 
  },
  navbar: { 
    flexDirection: "row", 
    justifyContent: "space-around", 
    paddingHorizontal: 10, 
    paddingVertical: 15, 
    marginHorizontal: 10, 
    marginBottom: 10 
  },
  navButton: { 
    alignItems: "center" 
  },
});

const ChatBoxStyles = StyleSheet.create ({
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

// Export styles for different screens
export { theme, globalStyles, loginStyles, signupStyles, HomeStyles, ChatBoxStyles };