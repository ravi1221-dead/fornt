import React, { useRef, useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions } from "react-native";
import LottieView from "lottie-react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from "expo-app-loading";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";

const { width, height } = Dimensions.get("window");

const HomePage = () => {
  const navigation = useNavigation(); 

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

  const listeningWords = [
    "I'm listening...",
  ];

  useEffect(() => {
    if (isListening) {
      let wordIndex = 0;
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
      }
      setListeningText(listeningWords[0]);

      wordChangeTimer.current = setInterval(() => {
        wordIndex = (wordIndex + 1) % listeningWords.length;
        Animated.sequence([
          Animated.timing(listeningOpacity, { toValue: 0.3, duration: 150, useNativeDriver: true }),
          Animated.timing(listeningOpacity, { toValue: 1, duration: 150, useNativeDriver: true })
        ]).start();
        setListeningText(listeningWords[wordIndex]);
      }, 2000);
    } else {
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
        wordChangeTimer.current = null;
      }
      setListeningText("");
    }

    return () => {
      if (wordChangeTimer.current) {
        clearInterval(wordChangeTimer.current);
      }
    };
  }, [isListening]);

  const startPulsing = () => {
    setIsListening(true);
    Animated.timing(listeningOpacity, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    Animated.timing(micFadeOpacity, { toValue: 0.7, duration: 300, useNativeDriver: true }).start();
    pulseAnimation.current = Animated.loop(
      Animated.sequence([
        Animated.timing(micScale, { toValue: 1.3, duration: 300, useNativeDriver: true }),
        Animated.timing(micScale, { toValue: 1, duration: 300, useNativeDriver: true }),
      ])
    );
    pulseAnimation.current.start();
  };

  const stopPulsing = () => {
    setIsListening(false);
    if (pulseAnimation.current) pulseAnimation.current.stop();

    Animated.parallel([
      Animated.timing(listeningOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.timing(micFadeOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(micScale, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  const handleMicPress = () => {
    if (isRecording) return;
    setIsRecording(true);
    if (micAnimation.current) micAnimation.current.play();
    setTimeout(() => setIsRecording(false), 1000);
  };

  // Navigate to ChatBox
  const navigateToChatBox = () => {
    navigation.navigate("ChatBox");
  };

  if (!fontsLoaded) {
    return <AppLoading />;
  }

  return (
    <LinearGradient
      colors={['#FFB6C1', '#ADD8E6', '#FFFFF0', '#FFFFF0','#ADD8E6', '#FFB6C1']}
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
              source={require("/Users/ravis/SayItHere/assets/Animation - 1740624439791.json")}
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
          <FontAwesome5 name="home" size={48} color="#696969" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.chatButton} 
          activeOpacity={0.7}
          onPress={navigateToChatBox}
        >
          <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Settings")}
        >
          <Ionicons name="settings" size={48} color="#696969" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  mainContent: { flex: 1, alignItems: "center", justifyContent: "center" },
  micContainer: { alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  mic: { width: 300, height: 280 },
  speakNow: {
    fontSize: 50,
    fontFamily: "KolkerBrush",
    color: "#DA291C",
    textAlign: "center",
    marginTop: 100,
    textShadowColor: 'rgba(195, 41, 41, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  listeningText: {
    fontSize: 50,
    fontFamily: "KolkerBrush",
    color: "#006400",
    textAlign: "center",
    position: "absolute",
    bottom: height / 5.5,
    textShadowColor: 'rgba(118, 65, 65, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    minWidth: 200,
  },
  chatButton: { 
    width: 75, 
    height: 55, 
    borderRadius: 50, 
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

export default HomePage;