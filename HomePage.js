import React, { useRef, useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Platform } from "react-native";
import LottieView from "lottie-react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import AppLoading from "expo-app-loading";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

const { width, height } = Dimensions.get("window");

const HomePage = () => {
  const navigation = useNavigation(); 
  const route = useRoute();
  const userId = route.params?.userId;

  const [fontsLoaded] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
  });

  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [displayText, setDisplayText] = useState("");
  const [recording, setRecording] = useState(null);
  const [audioUri, setAudioUri] = useState(null);
  const [recordingStartTime, setRecordingStartTime] = useState(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isPreparingRecording, setIsPreparingRecording] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);
  
  const micAnimation = useRef(null);
  const micScale = useRef(new Animated.Value(1)).current;
  const listeningOpacity = useRef(new Animated.Value(0)).current;
  const micPosition = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(null);
  const textAnimationTimer = useRef(null);

  // Cross-platform recording options
  const RECORDING_OPTIONS = {
    android: {
      extension: '.m4a',
      outputFormat: Audio.RECORDING_OPTION_ANDROID_OUTPUT_FORMAT_MPEG_4,
      audioEncoder: Audio.RECORDING_OPTION_ANDROID_AUDIO_ENCODER_AAC,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
    },
    ios: {
      extension: '.m4a',
      outputFormat: Audio.RECORDING_OPTION_IOS_OUTPUT_FORMAT_MPEG4AAC,
      audioQuality: Audio.RECORDING_OPTION_IOS_AUDIO_QUALITY_MEDIUM,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
  };

  // Request permissions on component mount
  useEffect(() => {
    const requestPermissions = async () => {
      try {
        console.log("Requesting audio recording permissions...");
        const { status } = await Audio.requestPermissionsAsync();
        console.log("Permission status:", status);
        
        setHasPermission(status === "granted");
        
        if (status !== "granted") {
          alert("Permission to access microphone is required!");
        }
      } catch (error) {
        console.error("Error requesting permissions:", error);
      }
    };
    
    requestPermissions();
    
    // Clean up any existing recordings when component mounts
    return () => {
      cleanupRecording();
    };
  }, []);

  // Create standardized directory for storing recordings across platforms
  useEffect(() => {
    const setupRecordingsDirectory = async () => {
      try {
        const dirInfo = await FileSystem.getInfoAsync(FileSystem.documentDirectory + 'recordings/');
        if (!dirInfo.exists) {
          await FileSystem.makeDirectoryAsync(FileSystem.documentDirectory + 'recordings/', {
            intermediates: true
          });
          console.log("Created recordings directory");
        }
      } catch (error) {
        console.error("Error setting up recordings directory:", error);
      }
    };
    
    setupRecordingsDirectory();
  }, []);

  // Function to safely check recording status
  const isRecordingActive = async (rec) => {
    if (!rec) return false;
    
    try {
      const status = await rec.getStatusAsync();
      return status.isRecording && status.canRecord;
    } catch (error) {
      console.log("Error checking recording status:", error);
      return false;
    }
  };

  // Safe cleanup recording function
  const cleanupRecording = async () => {
    try {
      if (recording) {
        const isActive = await isRecordingActive(recording);
        if (isActive) {
          console.log("Stopping active recording during cleanup");
          await recording.stopAndUnloadAsync();
        }
        setRecording(null);
      }
    } catch (error) {
      console.log("Safe recording cleanup error (already unloaded):", error);
      setRecording(null);
    }
  };

  // Function to format recording duration
  const formatDuration = (startTime) => {
    if (!startTime) return "0:00";
    
    const durationMs = new Date() - startTime;
    const seconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Function to animate text appearing letter by letter
  const animateTextLetterByLetter = () => {
    const fullText = "I'm listening ...";
    let currentIndex = 0;
    setDisplayText("");
  
    // Clear previous timer if any
    if (textAnimationTimer.current) {
      clearInterval(textAnimationTimer.current);
    }
  
    textAnimationTimer.current = setInterval(() => {
      if (currentIndex <= fullText.length) {
        setDisplayText(fullText.slice(0, currentIndex));
        currentIndex++;
      } else {
        // Restart animation
        currentIndex = 0;
        setDisplayText("");
      }
    }, 100);
  };
  
  // Setup audio recording with standardized file management and improved error handling
  async function startRecording() {
    try {
      if (!hasPermission) {
        console.log("No permission to record");
        return;
      }
      
      if (isPreparingRecording || isStoppingRecording) {
        console.log("Recording operation already in progress, please wait");
        return;
      }
      
      setIsPreparingRecording(true);
      
      // Clean up any existing recording first
      await cleanupRecording();
  
      // Prepare audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });
  
      // Create recording object with cross-platform options
      console.log("Creating new recording object");
      const newRecording = new Audio.Recording();
      
      try {
        await newRecording.prepareToRecordAsync(RECORDING_OPTIONS);
        await newRecording.startAsync();
        
        // Set recording start time
        setRecordingStartTime(new Date());
        
        setRecording(newRecording);
        setIsRecording(true);
        console.log("Recording started with cross-platform settings");
        console.log("Platform:", Platform.OS);
      } catch (prepareError) {
        console.error("Error preparing recording:", prepareError);
        
        // Additional cleanup if preparation fails
        try {
          if (newRecording) {
            const status = await newRecording.getStatusAsync();
            if (status.canRecord) {
              await newRecording.stopAndUnloadAsync();
            }
          }
        } catch (cleanupError) {
          console.log("Cleanup after failed preparation:", cleanupError);
        }
        
        throw prepareError;
      }
    } catch (err) {
      console.error("Failed to start recording", err);
      alert(`Recording error: ${err.message}`);
      // Reset state on error
      setIsRecording(false);
      setIsListening(false);
      resetMicAnimations();
    } finally {
      setIsPreparingRecording(false);
    }
  }

  async function stopRecording() {
    try {
      if (!recording || isStoppingRecording) {
        console.log("No recording to stop or already stopping");
        return null;
      }
      
      setIsStoppingRecording(true);
      console.log("Stopping recording...");
      
      // Check if recording is active
      const isActive = await isRecordingActive(recording);
      if (!isActive) {
        console.log("Recording is not active, skipping stop procedure");
        setRecording(null);
        setIsRecording(false);
        setIsStoppingRecording(false);
        return null;
      }
      
      // Calculate duration
      const duration = formatDuration(recordingStartTime);
      
      // Stop recording safely
      const currentRecording = recording;
      setRecording(null); // Clear reference before async operation
      
      await currentRecording.stopAndUnloadAsync();
      const originalUri = currentRecording.getURI();
      
      if (!originalUri) {
        console.log("No URI available from recording");
        setIsRecording(false);
        setIsStoppingRecording(false);
        return null;
      }
      
      console.log("Recording stopped, original URI:", originalUri);
      
      // Create standardized filename with metadata
      const timestamp = new Date().getTime();
      const platform = Platform.OS;
      const fileExtension = RECORDING_OPTIONS[platform].extension || '.m4a';
      const fileName = `recording_${timestamp}_${platform}${fileExtension}`;
      const standardizedPath = FileSystem.documentDirectory + 'recordings/' + fileName;
      
      // Move the recording to our standardized location
      await FileSystem.moveAsync({
        from: originalUri,
        to: standardizedPath
      });
      
      console.log("Recording saved to standardized location:", standardizedPath);
      
      // Create metadata for the recording
      const metadata = {
        platform: platform,
        timestamp: timestamp,
        duration: duration,
        originalFormat: fileExtension,
        path: standardizedPath
      };
      
      // Save metadata alongside recording
      const metadataPath = FileSystem.documentDirectory + 'recordings/' + `metadata_${timestamp}.json`;
      await FileSystem.writeAsStringAsync(metadataPath, JSON.stringify(metadata));
      
      console.log("Metadata saved:", metadata);
      
      setAudioUri(standardizedPath);
      setIsRecording(false);
      
      // Reset recording start time
      setRecordingStartTime(null);
      
      return { path: standardizedPath, duration, metadata };
    } catch (err) {
      console.error("Failed to stop recording", err);
      // Reset state on error
      setIsRecording(false);
      setRecording(null);
      return null;
    } finally {
      setIsStoppingRecording(false);
    }
  }

  useEffect(() => {
    if (isListening) {
      animateTextLetterByLetter();
  
      Animated.timing(listeningOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      if (textAnimationTimer.current) {
        clearInterval(textAnimationTimer.current);
      }
      setDisplayText("");
  
      Animated.timing(listeningOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  
    return () => {
      if (textAnimationTimer.current) {
        clearInterval(textAnimationTimer.current);
      }
    };
  }, [isListening]);
  
  const startListening = async () => {
    // Prevent multiple calls when already processing
    if (isPreparingRecording || isStoppingRecording) {
      console.log("Recording operation in progress, please wait");
      return;
    }
    
    console.log("Starting listening...");
    setIsListening(true);
    
    try {
      // Start recording audio
      await startRecording();
      
      // Animate mic to the left side
      Animated.timing(micPosition, {
        toValue: -width / 3.5,
        duration: 500,
        useNativeDriver: true
      }).start();
      
      // Start blinking/pulsing animation
      pulseAnimation.current = Animated.loop(
        Animated.sequence([
          Animated.timing(micScale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
          Animated.timing(micScale, { toValue: 0.9, duration: 500, useNativeDriver: true }),
        ])
      );
      pulseAnimation.current.start();
      
      if (micAnimation.current) micAnimation.current.play();
    } catch (error) {
      console.error("Error in startListening:", error);
      setIsListening(false);
      resetMicAnimations();
    }
  };

  const stopListening = async () => {
    // Prevent multiple calls when already processing
    if (isStoppingRecording) {
      console.log("Already stopping recording, please wait");
      return;
    }
    
    console.log("Stopping listening...");
    setIsListening(false);
    
    try {
      // Stop recording audio and get results
      const result = await stopRecording();
      
      resetMicAnimations();
      
      // Navigate only if we have a valid result
      if (result) {
        navigateToConfidantChat(result.path, result.duration, result.metadata);
      }
    } catch (error) {
      console.error("Error in stopListening:", error);
      resetMicAnimations();
    }
  };

  const resetMicAnimations = () => {
    // Stop pulse animation
    if (pulseAnimation.current) {
      pulseAnimation.current.stop();
    }

    // Return mic to center
    Animated.timing(micPosition, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true
    }).start();
    
    // Reset mic scale
    Animated.timing(micScale, { 
      toValue: 1, 
      duration: 300, 
      useNativeDriver: true 
    }).start();
  };

  const handleMicPress = async () => {
    // Prevent rapid toggle and overlapping operations
    if (isPreparingRecording || isStoppingRecording) {
      console.log("Recording operation in progress, please wait");
      return;
    }
    
    console.log("Mic pressed, current isListening state:", isListening);
    if (isListening) {
      await stopListening();
    } else {
      await startListening();
    }
  };

  const navigateToConfidantChat = (audioUri, duration, metadata) => {
    console.log('Navigating to ChatBox with:', {
      audioUri,
      duration,
      timestamp: new Date().toLocaleTimeString(),
      platform: Platform.OS,
      metadata
    });
    
    navigation.navigate("ChatBox", { 
      audioUri: audioUri,
      audioDuration: duration,
      timestamp: new Date().toLocaleTimeString(),
      isNewRecording: true,
      shouldForceReload: true,
      recordingMetadata: metadata
    });
  };

  // Clean up resources on component unmount with improved safety
  useEffect(() => {
    return () => {
      console.log("Component unmounting, cleaning up resources");
      
      // Safely clean up recording
      cleanupRecording().catch(err => 
        console.log("Final cleanup error (ignorable):", err)
      );
      
      if (textAnimationTimer.current) {
        clearInterval(textAnimationTimer.current);
      }
      
      if (pulseAnimation.current) {
        pulseAnimation.current.stop();
      }
      
      // Reset all animation values
      micScale.setValue(1);
      listeningOpacity.setValue(0);
      micPosition.setValue(0);
    };
  }, []);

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
        {/* Text Container - Positioned to ensure it's not covered by mic */}
        <Animated.View 
          style={[
            styles.textContainer,
            {
              opacity: listeningOpacity,
              // Positioned right of center to avoid the mic when it moves left
              transform: [{translateX: width * 0.2}]
            }
          ]}
        >
          <Text style={styles.listeningText}>
            {displayText}
          </Text>
        </Animated.View>
        
        {/* Mic Container */}
        <Animated.View 
          style={[
            styles.micContainer, 
            { 
              transform: [
                { translateX: micPosition },
                { scale: micScale }
              ] 
            }
          ]}
        >
          <TouchableOpacity
            onPress={handleMicPress}
            activeOpacity={0.8}
            style={styles.micTouchable}
            disabled={isPreparingRecording || isStoppingRecording}
          >
            <LottieView
              ref={micAnimation}
              source={require("/Users/ravis/SayItHere/assets/Animation - 1740624439791 copy.json")}
              autoPlay={true}
              loop={false}
              style={styles.mic}
            />
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Recording status indicator */}
      {/* {isRecording && (
        <View style={styles.recordingStatus}>
          <Text style={styles.recordingText}>
           Recording • {formatDuration(recordingStartTime)}
          </Text>
        </View>
      )} */}

      {/* Processing indicator */}
      {/* {(isPreparingRecording || isStoppingRecording) && (
        <View style={styles.processingStatus}>
          <Text style={styles.processingText}>
            {isPreparingRecording ? "Preparing recording..." : "Processing recording..."}
          </Text>
        </View>
      )} */}

      {/* Navbar */}
      <View style={styles.navbar}>
        <TouchableOpacity style={styles.navButton} activeOpacity={0.7}>
          <FontAwesome5 name="home" size={48} color="#696969" />
          
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.chatButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("ChatBox")}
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

export default HomePage;