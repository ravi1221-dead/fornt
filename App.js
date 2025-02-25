import React, { useRef, useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions } from "react-native";
import LottieView from "lottie-react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from "expo-app-loading";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

const { width, height } = Dimensions.get("window");

const App = () => {
  const [fontsLoaded] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
  });

  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [listeningText, setListeningText] = useState("");
  const micAnimation = useRef(null);
  const micScale = useRef(new Animated.Value(1)).current;
  const listeningOpacity = useRef(new Animated.Value(0)).current;
  const micFadeOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(null);
  const wordChangeTimer = useRef(null);

  // Array of words to display while listening
  const listeningWords = [
    "I'm listening...",
    "Tell me more...",
    "Go on...",
    "I hear you...",
    "Speak freely...",
    "Express yourself..."
  ];

  // Handle the changing words effect
  useEffect(() => {
    if (isListening) {
      let wordIndex = 0;
      
      // Clear any existing timer
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
      }
      
      // Set initial text
      setListeningText(listeningWords[0]);
      
      // Set up a timer to change words
      wordChangeTimer.current = setInterval(() => {
        wordIndex = (wordIndex + 1) % listeningWords.length;
        
        // Animate opacity for smooth transition
        Animated.sequence([
          Animated.timing(listeningOpacity, {
            toValue: 0.3,
            duration: 150,
            useNativeDriver: true,
          }),
          Animated.timing(listeningOpacity, {
            toValue: 1,
            duration: 150,
            useNativeDriver: true,
          })
        ]).start();
        
        setListeningText(listeningWords[wordIndex]);
      }, 2000); // Change word every 2 seconds
    } else {
      // Clear the timer when not listening
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
        wordChangeTimer.current = null;
      }
      setListeningText("");
    }
    
    // Cleanup function
    return () => {
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
      }
    };
  }, [isListening]);

  const startPulsing = () => {
    setIsListening(true);

    Animated.timing(listeningOpacity, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    Animated.timing(micFadeOpacity, {
      toValue: 0.7,
      duration: 300,
      useNativeDriver: true,
    }).start();

    pulseAnimation.current = Animated.loop(
      Animated.sequence([
        Animated.timing(micScale, {
          toValue: 1.3,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(micScale, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnimation.current.start();
  };

  const stopPulsing = () => {
    setIsListening(false);
    if (pulseAnimation.current) {
      pulseAnimation.current.stop();
    }

    Animated.parallel([
      Animated.timing(listeningOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(micFadeOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(micScale, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleMicPress = () => {
    if (isRecording) return;
    setIsRecording(true);
    
    if (micAnimation.current) {
      micAnimation.current.play();
    }

    setTimeout(() => {
      setIsRecording(false);
    }, 1000);
  };

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  return (
    <LinearGradient
      colors={['#f8e9fa', '#f3d9f2', '#edc7e9', '#e5b3df', '#ffd1dc']}
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Text style={styles.speakNow}>"Speak Now, Feel Lighter"</Text>

      <View style={styles.mainContent}>
        <TouchableOpacity
          onPress={handleMicPress}
          onLongPress={startPulsing}
          onPressOut={stopPulsing}
          style={styles.micContainer}
          activeOpacity={1}
        >
          <Animated.View style={{ transform: [{ scale: micScale }] }}>
            <LottieView
              ref={micAnimation}
              source={require("/Users/ravis/SayItHere/Animation - 1740155259207.json")}
              autoPlay={true}
              loop={false}
              style={styles.mic}
            />
          </Animated.View>
        </TouchableOpacity>

        <Animated.Text style={[styles.listeningText, { opacity: listeningOpacity }]}>
          {listeningText}
        </Animated.Text>
      </View>

      {/* Navbar */}
      <View style={styles.navbar}>
        <TouchableOpacity style={styles.navButton} activeOpacity={0.7}>
          <FontAwesome5 name="home" size={28} color="#FF007F" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.chatButton} activeOpacity={0.7}>
          <Ionicons name="chatbubbles" size={28} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.navButton} activeOpacity={0.7}>
          <Ionicons name="settings" size={28} color="#FF007F" />
          <Text style={styles.navText}>Settings</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  micContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  mic: {
    width: 200,
    height: 200,
  },
  speakNow: {
    fontSize: 50,
    fontFamily: "KolkerBrush",
    color: "#C2185B",
    textAlign: "center",
    marginTop: 100,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  listeningText: {
    fontSize: 50,
    fontFamily: "KolkerBrush",
    color: "#2E86C1", // Changed to blue color
    textAlign: "center",
    position: "absolute",
    bottom: height / 5.5,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    minWidth: 200,
  },
  chatButton: {
    width: 65,
    height: 65,
    borderRadius: 50,
    backgroundColor: "#C2185B",
    justifyContent: "center",
    alignItems: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.27,
    shadowRadius: 4.65,
  },
  navbar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingHorizontal: 30,
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    paddingVertical: 15,
    borderRadius: 30,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 3.84,
    elevation: 5,
  },
  navButton: {
    alignItems: "center",
  },
  navText: {
    fontSize: 14,
    color: "#FF007F",
    fontFamily: "Knewave",
  },
});

export default App;