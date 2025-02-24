import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions } from "react-native";
import LottieView from "lottie-react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from "expo-app-loading";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";

const { width, height } = Dimensions.get("window");

const App = () => {
  const [fontsLoaded] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
  });

  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const micAnimation = useRef(null);
  const micScale = useRef(new Animated.Value(1)).current;
  const listeningOpacity = useRef(new Animated.Value(0)).current;
  const micFadeOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(null);

  const startPulsing = () => {
    setIsListening(true);
    // Reset any ongoing animations
    if (pulseAnimation.current) {
      pulseAnimation.current.stop();
    }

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
      })
    ]).start();
  };

  const handleMicPress = () => {
    if (isRecording) return;
    setIsRecording(true);
    micAnimation.current?.play();

    // Changed from 2000 to 1000 milliseconds
    setTimeout(() => {
      setIsRecording(false);
    }, 1000);
  };

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  return (
    <View style={styles.container}>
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
              autoPlay={false}
              loop={false}
              style={styles.mic}
            />
            <Animated.View 
              style={[
                styles.micFadeOverlay,
                { opacity: micFadeOpacity }
              ]} 
            />
          </Animated.View>
        </TouchableOpacity>

        <Animated.Text style={[styles.listeningText, { opacity: listeningOpacity }]}>Listening...</Animated.Text>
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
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
    width: 180,
    height: 350,
    backgroundColor: "transparent",
  },
  micFadeOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
  },
  speakNow: {
    fontSize: 55,
    fontFamily: "KolkerBrush",
    color: "#C2185B",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
    marginTop: 100,
  },
  listeningText: {
    fontSize: 55,
    fontFamily: "KolkerBrush",
    color: "#C2185B",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
    position: "absolute",
    bottom: height / 5.5,
  },
  chatButton: {
    width: 65,
    height: 65,
    borderRadius: 50,
    backgroundColor: "#C2185B",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FF007F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 5,
  },
  navbar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingHorizontal: 30,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    paddingVertical: 15,
    borderRadius: 30,
    marginHorizontal: 20,
    marginBottom: 20,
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