import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
} from "react-native";
import LottieView from "lottie-react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
//import AppLoading from "expo-app-loading";
import * as SplashScreen from "expo-splash-screen";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { theme, globalStyles } from "./GlobalStyles";
import * as Device from "expo-device";

SplashScreen.preventAutoHideAsync();

// Logger utility for consistent and informative logging
const Logger = {
  info: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔵 INFO:`;

    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },

  warn: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟠 WARNING:`;

    if (data) {
      console.warn(`${prefix} ${message}`, data);
    } else {
      console.warn(`${prefix} ${message}`);
    }
  },

  error: (component, message, error) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🔴 ERROR:`;

    if (error && error.response) {
      console.error(`${prefix} ${message} - Status: ${error.response.status}`);
      console.error(`Response data:`, error.response.data);
    } else if (error) {
      console.error(`${prefix} ${message}`, error);
    } else {
      console.error(`${prefix} ${message}`);
    }
  },

  debug: (component, message, data) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][${component}] 🟢 DEBUG:`;

    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },

  audio: (action, details) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][AUDIO] 🎙️ ${action}:`;

    console.log(`${prefix}`, details || "");
  },

  timer: (action, timeData) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][TIMER] ⏱️ ${action}:`;

    console.log(`${prefix}`, timeData || "");
  },

  animation: (action, details) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][ANIMATION] 🎬 ${action}:`;

    console.log(`${prefix}`, details || "");
  },

  navigation: (action, route, params) => {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}][NAVIGATION] 🧭 ${action}:`;

    console.log(`${prefix} ${route}`, params || "");
  },
};

const { width, height } = Dimensions.get("window");
const COMPONENT = "HomePage";

const HomePage = () => {
  Logger.info(COMPONENT, "Component initialized");
  const navigation = useNavigation();
  const route = useRoute();
  const userId = route.params?.userId;
  Logger.debug(COMPONENT, "Route params received", { userId });

  const [fontsLoaded] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
  });
  Logger.debug(COMPONENT, "Fonts loading status", { fontsLoaded });

  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [displayText, setDisplayText] = useState("");
  const [recording, setRecording] = useState(null);
  const [audioUri, setAudioUri] = useState(null);
  const [recordingStartTime, setRecordingStartTime] = useState(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isPreparingRecording, setIsPreparingRecording] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState(299); // 4:59 in seconds
  const [timerMessage, setTimerMessage] = useState("");
  const [isWarning, setIsWarning] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const timerInterval = useRef(null);

  const micAnimation = useRef(null);
  const micScale = useRef(new Animated.Value(1)).current;
  const listeningOpacity = useRef(new Animated.Value(0)).current;
  const micPosition = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(null);
  const textAnimationTimer = useRef(null);
  const [countdown, setCountdown] = useState(null); // null = no countdown

  // Cross-platform recording options
  const RECORDING_OPTIONS = {
    android: {
      extension: ".m4a",
      outputFormat: Audio.RECORDING_OPTION_ANDROID_OUTPUT_FORMAT_MPEG_4,
      audioEncoder: Audio.RECORDING_OPTION_ANDROID_AUDIO_ENCODER_AAC,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
    },
    ios: {
      extension: ".m4a",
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
  Logger.debug(COMPONENT, "Recording options initialized", {
    platform: Platform.OS,
    options: RECORDING_OPTIONS[Platform.OS],
  });

  // Timer animation functions
  const startTimerPulseAnimation = () => {
    Logger.animation(
      "startTimerPulseAnimation",
      "Starting timer pulse animation"
    );
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  // Timer management
  useEffect(() => {
    Logger.timer("Timer management", { isRecording, timeLeft: timeLeft });

    if (isRecording) {
      // Start timer animation
      startTimerPulseAnimation();

      // Reset timer state
      setTimeLeft(299); // 4:59
      setTimerMessage("");
      setIsWarning(false);
      Logger.timer("Timer reset", { newValue: "4:59" });

      // Start countdown
      timerInterval.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 0) {
            Logger.timer("Timer reached zero", { action: "clearing interval" });
            clearInterval(timerInterval.current);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
      Logger.timer("Timer countdown started", { interval: "1 second" });
    } else {
      // Clean up timer
      Logger.timer("Cleaning up timer", { isRecording });
      clearInterval(timerInterval.current);
      pulseAnim.setValue(1);
    }

    return () => {
      Logger.timer("Timer useEffect cleanup", {
        timerInterval: timerInterval.current ? "active" : "inactive",
      });
      clearInterval(timerInterval.current);
    };
  }, [isRecording]);

  // Handle minute transitions and warning messages
  useEffect(() => {
    // Calculate minutes and seconds
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    // Check for minute transitions to show messages
    if (seconds === 59 && minutes < 4) {
      Logger.timer("Minute transition", {
        message: `${minutes + 1} minutes left`,
      });
      setTimerMessage(`You have ${minutes + 1} minutes left`);
      setTimeout(() => {
        Logger.timer("Clearing timer message", { after: "3 seconds" });
        setTimerMessage("");
      }, 3000); // Clear message after 3 seconds
    }

    // Special case for 1 minute left
    if (minutes === 1 && seconds === 1) {
      Logger.timer("Warning: one minute left", { isWarning: true });
      setTimerMessage("Hurry up! You have only one minute left");
      setIsWarning(true);
    }

    // When timer hits zero
    if (timeLeft === 0) {
      Logger.timer("Timer complete", { message: "Time is up!" });
      setTimerMessage("Time is up!");
      setIsWarning(true);
    }
  }, [timeLeft]);

  // Request permissions on component mount
  useEffect(() => {
    Logger.info(COMPONENT, "Component mount - requesting permissions");
    const requestPermissions = async () => {
      try {
        Logger.debug(COMPONENT, "Requesting audio recording permissions");
        const { status } = await Audio.requestPermissionsAsync();
        Logger.debug(COMPONENT, "Permission request result", { status });

        setHasPermission(status === "granted");

        if (status !== "granted") {
          Logger.warn(COMPONENT, "Permission denied for microphone access");
          alert("Permission to access microphone is required!");
        } else {
          Logger.info(COMPONENT, "Microphone permission granted");
        }
      } catch (error) {
        Logger.error(COMPONENT, "Error requesting permissions", error);
      }
    };

    requestPermissions();

    // Clean up any existing recordings when component mounts
    return () => {
      Logger.info(COMPONENT, "Component mount useEffect cleanup");
      cleanupRecording();
    };
  }, []);

  // Create standardized directory for storing recordings across platforms
  useEffect(() => {
    Logger.info(COMPONENT, "Setting up recordings directory");
    const setupRecordingsDirectory = async () => {
      try {
        const dirInfo = await FileSystem.getInfoAsync(
          FileSystem.documentDirectory + "recordings/"
        );
        Logger.debug(COMPONENT, "Recordings directory info", dirInfo);

        if (!dirInfo.exists) {
          Logger.debug(
            COMPONENT,
            "Recordings directory doesn't exist, creating it"
          );
          await FileSystem.makeDirectoryAsync(
            FileSystem.documentDirectory + "recordings/",
            {
              intermediates: true,
            }
          );
          Logger.info(COMPONENT, "Created recordings directory successfully");
        } else {
          Logger.debug(COMPONENT, "Recordings directory already exists");
        }
      } catch (error) {
        Logger.error(COMPONENT, "Error setting up recordings directory", error);
      }
    };

    setupRecordingsDirectory();
  }, []);

  // Function to safely check recording status
  const isRecordingActive = async (rec) => {
    if (!rec) {
      Logger.debug(
        COMPONENT,
        "isRecordingActive: No recording object provided"
      );
      return false;
    }

    try {
      const status = await rec.getStatusAsync();
      Logger.debug(COMPONENT, "Recording status check", status);
      return status && status.isRecording && status.canRecord;
    } catch (error) {
      Logger.error(COMPONENT, "Error checking recording status", error);
      return false;
    }
  };

  // Safe cleanup recording function
  const cleanupRecording = async () => {
    try {
      Logger.debug(COMPONENT, "Cleaning up recording");
      if (recording) {
        // First check if the recording object is valid
        Logger.debug(COMPONENT, "Recording object exists, checking status");
        const status = await recording.getStatusAsync().catch(() => {
          Logger.warn(COMPONENT, "Failed to get recording status");
          return null;
        });

        // Only try to stop if we got a valid status and it's recording
        if (status && status.isRecording) {
          Logger.audio("Stopping active recording during cleanup", {
            wasRecording: true,
          });
          await recording.stopAndUnloadAsync();
          Logger.audio("Recording stopped and unloaded", { success: true });
        } else {
          Logger.debug(COMPONENT, "Recording not active, no need to stop");
        }
        Logger.debug(COMPONENT, "Setting recording state to null");
        setRecording(null);
      } else {
        Logger.debug(COMPONENT, "No recording to clean up");
      }
    } catch (error) {
      Logger.error(COMPONENT, "Safe recording cleanup error", error);
      setRecording(null);
    }
  };

  // Function to format recording duration
  const formatDuration = (startTime) => {
    if (!startTime) {
      Logger.debug(COMPONENT, "formatDuration: No start time provided");
      return "0:00";
    }

    const durationMs = new Date() - startTime;
    const seconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    const formattedTime = `${minutes}:${remainingSeconds
      .toString()
      .padStart(2, "0")}`;
    Logger.debug(COMPONENT, "Formatted recording duration", {
      formattedTime,
      durationMs,
      seconds,
      minutes,
      remainingSeconds,
    });
    return formattedTime;
  };

  // Function to animate text appearing letter by letter
  const animateTextLetterByLetter = () => {
    Logger.animation(
      "animateTextLetterByLetter",
      "Starting letter-by-letter text animation"
    );
    const fullText = "I'm listening ...";
    let currentIndex = 0;
    setDisplayText("");

    // Clear previous timer if any
    if (textAnimationTimer.current) {
      Logger.debug(COMPONENT, "Clearing previous text animation timer");
      clearInterval(textAnimationTimer.current);
    }

    textAnimationTimer.current = setInterval(() => {
      if (currentIndex <= fullText.length) {
        const newText = fullText.slice(0, currentIndex);
        Logger.animation("Text animation progress", { newText, currentIndex });
        setDisplayText(newText);
        currentIndex++;
      } else {
        // Restart animation
        Logger.animation("Text animation restart", { currentIndex: 0 });
        currentIndex = 0;
        setDisplayText("");
      }
    }, 100);
  };

  // Setup audio recording with standardized file management and improved error handling
  async function startRecording() {
    Logger.audio("startRecording", "Function called");
    try {
      if (!hasPermission) {
        Logger.warn(COMPONENT, "No permission to record audio");
        return;
      }

      if (isPreparingRecording || isStoppingRecording) {
        Logger.warn(COMPONENT, "Recording operation already in progress", {
          isPreparingRecording,
          isStoppingRecording,
        });
        return;
      }

      Logger.debug(COMPONENT, "Setting isPreparingRecording to true");
      setIsPreparingRecording(true);

      // Clean up any existing recording first
      Logger.debug(COMPONENT, "Cleaning up any existing recording");
      await cleanupRecording();

      if (__DEV__) {
        Logger.debug(COMPONENT, "Adding development mode safety delay", {
          delay: "300ms",
        });
        await new Promise((resolve) => setTimeout(resolve, 300));
      }

      // Ensure we release and re-acquire audio mode
      Logger.audio("Setting audio mode", {
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });
      Logger.audio("Audio mode set successfully", { success: true });

      // Create recording object with cross-platform options
      Logger.audio("Creating new recording object", { platform: Platform.OS });
      const newRecording = new Audio.Recording();
      Logger.audio("New recording object created", { object: "initialized" });

      try {
        const deviceInfo =
          Platform.OS === "ios"
            ? {
                brand: "Apple",
                model:
                  Device.modelName ||
                  Platform.constants?.deviceName ||
                  "iOS Device",
                version: Platform.Version,
                systemVersion:
                  Device.osVersion || Platform.constants?.systemVersion,
              }
            : {
                brand:
                  Device.manufacturer || Platform.constants?.Brand || "Unknown",
                model:
                  Device.modelName || Platform.constants?.Model || "Unknown",
                version: Platform.Version,
                systemVersion: Device.osVersion,
              };

        Logger.audio("Preparing to record", {
          platform: Platform.OS,
          options: RECORDING_OPTIONS[Platform.OS],
          deviceInfo,
        });

        await newRecording.prepareToRecordAsync(RECORDING_OPTIONS);
        Logger.audio("Recording prepared", { status: "ready" });

        Logger.audio("Starting recording", { action: "start" });
        await newRecording.startAsync();
        Logger.audio("Recording started successfully", { status: "recording" });

        // Set recording start time
        const now = new Date();
        Logger.debug(COMPONENT, "Setting recording start time", {
          time: now.toISOString(),
        });
        setRecordingStartTime(now);

        Logger.debug(COMPONENT, "Updating recording state", {
          isRecording: true,
          hasRecordingObject: true,
        });
        setRecording(newRecording);
        setIsRecording(true);
        Logger.info(COMPONENT, "Recording successfully started", {
          platform: Platform.OS,
          time: now.toISOString(),
        });
      } catch (prepareError) {
        Logger.error(COMPONENT, "Error preparing recording", prepareError);

        // Additional cleanup if preparation fails
        Logger.debug(COMPONENT, "Attempting cleanup after failed preparation");
        try {
          if (newRecording) {
            Logger.debug(COMPONENT, "Checking new recording status");
            const status = await newRecording.getStatusAsync();
            Logger.debug(COMPONENT, "New recording status", status);
            if (status.canRecord) {
              Logger.audio("Stopping recording after preparation failure", {
                cleanup: true,
              });
              await newRecording.stopAndUnloadAsync();
              Logger.audio("Recording stopped successfully", {
                cleanup: "complete",
              });
            }
          }
        } catch (cleanupError) {
          Logger.error(
            COMPONENT,
            "Cleanup after failed preparation",
            cleanupError
          );
        }

        throw prepareError;
      }
    } catch (err) {
      Logger.error(COMPONENT, "Failed to start recording", err);
      alert(`Recording error: ${err.message}`);
      // Reset state on error
      Logger.debug(COMPONENT, "Resetting state after recording error");
      setIsRecording(false);
      setIsListening(false);
      resetMicAnimations();
    } finally {
      Logger.debug(COMPONENT, "Setting isPreparingRecording to false");
      setIsPreparingRecording(false);
    }
  }

  async function stopRecording() {
    Logger.audio("stopRecording", "Function called");
    try {
      if (!recording || isStoppingRecording) {
        Logger.warn(COMPONENT, "No recording to stop or already stopping", {
          hasRecording: !!recording,
          isStoppingRecording,
        });
        return null;
      }

      Logger.debug(COMPONENT, "Setting isStoppingRecording to true");
      setIsStoppingRecording(true);
      Logger.audio("Stopping recording", { action: "stop" });

      // Check if recording is active
      Logger.audio("Checking if recording is active", { verifying: true });
      const isActive = await isRecordingActive(recording);
      Logger.audio("Recording active status", { isActive });

      if (!isActive) {
        Logger.warn(
          COMPONENT,
          "Recording is not active, skipping stop procedure"
        );
        setRecording(null);
        setIsRecording(false);
        setIsStoppingRecording(false);
        return null;
      }

      // Calculate duration
      Logger.debug(COMPONENT, "Calculating recording duration");
      const duration = formatDuration(recordingStartTime);
      Logger.debug(COMPONENT, "Recording duration calculated", { duration });

      // Stop recording safely
      Logger.debug(COMPONENT, "Storing reference to current recording");
      const currentRecording = recording;
      Logger.debug(COMPONENT, "Clearing recording state reference");
      setRecording(null); // Clear reference before async operation

      Logger.audio("Stopping and unloading recording", { inProgress: true });
      await currentRecording.stopAndUnloadAsync();
      Logger.audio("Recording stopped successfully", { status: "stopped" });

      Logger.audio("Getting recording URI", { retrieving: true });
      const originalUri = currentRecording.getURI();
      Logger.audio("Original URI retrieved", { originalUri });

      if (!originalUri) {
        Logger.error(COMPONENT, "No URI available from recording", {
          originalUri,
        });
        setIsRecording(false);
        setIsStoppingRecording(false);
        return null;
      }

      Logger.audio("Recording stopped successfully", { originalUri });

      // Create standardized filename with metadata
      const timestamp = new Date().getTime();
      const platform = Platform.OS;
      const fileExtension = RECORDING_OPTIONS[platform].extension || ".m4a";
      const fileName = `recording_${timestamp}_${platform}${fileExtension}`;
      const standardizedPath =
        FileSystem.documentDirectory + "recordings/" + fileName;

      Logger.debug(COMPONENT, "Generated standardized file path", {
        standardizedPath,
      });

      // Move the recording to our standardized location
      Logger.debug(COMPONENT, "Moving recording to standardized location", {
        from: originalUri,
        to: standardizedPath,
      });

      await FileSystem.moveAsync({
        from: originalUri,
        to: standardizedPath,
      });

      Logger.audio("Recording saved", { standardizedPath });

      // Create metadata for the recording
      Logger.debug(COMPONENT, "Creating recording metadata");
      const metadata = {
        platform: platform,
        timestamp: timestamp,
        duration: duration,
        originalFormat: fileExtension,
        path: standardizedPath,
      };
      Logger.debug(COMPONENT, "Metadata created", metadata);

      // Save metadata alongside recording
      const metadataPath =
        FileSystem.documentDirectory +
        "recordings/" +
        `metadata_${timestamp}.json`;
      Logger.debug(COMPONENT, "Saving metadata to", { metadataPath });
      await FileSystem.writeAsStringAsync(
        metadataPath,
        JSON.stringify(metadata)
      );

      Logger.debug(COMPONENT, "Metadata saved successfully");

      Logger.debug(COMPONENT, "Updating audioUri state", { standardizedPath });
      setAudioUri(standardizedPath);
      Logger.debug(COMPONENT, "Setting isRecording to false");
      setIsRecording(false);

      // Reset recording start time
      Logger.debug(COMPONENT, "Resetting recording start time");
      setRecordingStartTime(null);

      Logger.audio("Stop recording complete", {
        success: true,
        path: standardizedPath,
        duration,
        metadata,
      });
      return { path: standardizedPath, duration, metadata };
    } catch (err) {
      Logger.error(COMPONENT, "Failed to stop recording", err);
      // Reset state on error
      Logger.debug(COMPONENT, "Resetting state after stop recording error");
      setIsRecording(false);
      setRecording(null);
      return null;
    } finally {
      Logger.debug(COMPONENT, "Setting isStoppingRecording to false");
      setIsStoppingRecording(false);
    }
  }

  useEffect(() => {
    Logger.debug(COMPONENT, "isListening effect triggered", { isListening });
    if (isListening) {
      Logger.animation("Text animation", "Starting letter-by-letter animation");
      animateTextLetterByLetter();

      Logger.animation("Listening opacity", "Animating to 1");
      Animated.timing(listeningOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      if (textAnimationTimer.current) {
        Logger.debug(COMPONENT, "Clearing text animation timer", {
          cleaning: true,
        });
        clearInterval(textAnimationTimer.current);
      }
      Logger.debug(COMPONENT, "Clearing display text");
      setDisplayText("");

      Logger.animation("Listening opacity", "Animating to 0");
      Animated.timing(listeningOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }

    return () => {
      Logger.debug(COMPONENT, "isListening effect cleanup");
      if (textAnimationTimer.current) {
        clearInterval(textAnimationTimer.current);
      }
    };
  }, [isListening]);

  const startListening = async () => {
    Logger.info(COMPONENT, "startListening called");
    // Prevent multiple calls when already processing
    if (isPreparingRecording || isStoppingRecording) {
      Logger.warn(COMPONENT, "Recording operation in progress");
      return;
    }

    // Start animations immediately for better perceived performance
    setIsListening(true);

    // Animate mic to the left side immediately
    Logger.animation("Mic position", "Animating mic to left side");
    Animated.timing(micPosition, {
      toValue: -width / 3.5,
      duration: 500,
      useNativeDriver: true,
    }).start();

    // Start blinking/pulsing animation immediately
    Logger.animation("Mic pulse", "Starting mic pulse animation");
    pulseAnimation.current = Animated.loop(
      Animated.sequence([
        Animated.timing(micScale, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(micScale, {
          toValue: 0.9,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnimation.current.start();

    if (micAnimation.current) {
      Logger.animation("Mic animation", "Playing mic animation");
      micAnimation.current.play();
    }

    try {
      // Start recording audio (after animations have started)
      Logger.audio("Start listening", "Starting audio recording");
      await startRecording();
    } catch (error) {
      Logger.error(COMPONENT, "Error in startListening", error);
      setIsListening(false);
      resetMicAnimations();
    }
  };
  const stopListening = async () => {
    Logger.info(COMPONENT, "stopListening called");
    // Prevent multiple calls when already processing
    if (isStoppingRecording) {
      Logger.warn(COMPONENT, "Already stopping recording", {
        isStoppingRecording,
      });
      return;
    }

    Logger.debug(COMPONENT, "Setting isListening to false");
    setIsListening(false);

    try {
      // Stop recording audio and get results
      Logger.audio(
        "Stop listening",
        "Stopping recording and waiting for results"
      );
      const result = await stopRecording();
      Logger.audio("Recording stopped with result", { success: !!result });

      Logger.debug(COMPONENT, "Resetting mic animations");
      resetMicAnimations();

      // Navigate only if we have a valid result
      if (result) {
        Logger.navigation("Navigate", "ChatBox", {
          path: result.path,
          duration: result.duration,
        });
        navigateToConfidantChat(result.path, result.duration, result.metadata);
      } else {
        Logger.warn(COMPONENT, "No valid recording result, not navigating");
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error in stopListening", error);
      resetMicAnimations();
    }
  };

  const resetMicAnimations = () => {
    Logger.animation("resetMicAnimations", "Function called");
    // Stop pulse animation
    if (pulseAnimation.current) {
      Logger.animation("Pulse animation", "Stopping");
      pulseAnimation.current.stop();
    }

    // Return mic to center
    Logger.animation("Mic position", "Returning to center");
    Animated.timing(micPosition, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start();

    // Reset mic scale
    Logger.animation("Mic scale", "Resetting to 1");
    Animated.timing(micScale, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  // const handleMicPress = async () => {
  //   Logger.info(COMPONENT, "Mic button pressed");
  //   // Prevent rapid toggle and overlapping operations
  //   if (isPreparingRecording || isStoppingRecording) {
  //     Logger.warn(COMPONENT, "Recording operation in progress", {
  //       isPreparingRecording,
  //       isStoppingRecording,
  //     });
  //     return;
  //   }

  //   Logger.debug(COMPONENT, "Mic pressed, current state", { isListening });
  //   if (isListening) {
  //     Logger.debug(COMPONENT, "Currently listening, will stop");
  //     await stopListening();
  //   } else {
  //     Logger.debug(COMPONENT, "Not listening, will start");
  //     await startListening();
  //   }
  // };
  const handleMicPress = async () => {
    Logger.info(COMPONENT, "Mic button pressed");

    // Prevent rapid toggle and overlapping operations
    if (isPreparingRecording || isStoppingRecording || countdown !== null) {
      Logger.warn(COMPONENT, "Recording operation in progress", {
        isPreparingRecording,
        isStoppingRecording,
        countdown,
      });
      return;
    }

    Logger.debug(COMPONENT, "Mic pressed, current state", { isListening });

    if (isListening) {
      Logger.debug(COMPONENT, "Currently listening, will stop");
      await stopListening();
    } else {
      Logger.debug(COMPONENT, "Not listening, will start countdown first");

      // ✅ Start the preparation state (this will hide the "Tap to record" prompt)
      setIsPreparingRecording(true);

      let countdownTime = 3; // seconds
      setCountdown(countdownTime);

      const interval = setInterval(() => {
        countdownTime -= 1;

        if (countdownTime <= 0) {
          clearInterval(interval);
          setCountdown(null);

          // ✅ Start recording
          (async () => {
            try {
              await startListening();
            } catch (err) {
              console.error("Error starting recording:", err);
            } finally {
              setIsPreparingRecording(false); // ✅ End the preparation state
            }
          })();
        } else {
          setCountdown(countdownTime);
        }
      }, 1000);
    }
  };

  const navigateToConfidantChat = (audioUri, duration, metadata) => {
    console.log("Navigating to ChatBox with:", {
      audioUri,
      duration,
      timestamp: new Date().toLocaleTimeString(),
      platform: Platform.OS,
      metadata,
    });

    navigation.navigate("ChatBox", {
      audioUri: audioUri,
      audioDuration: duration,
      timestamp: new Date().toLocaleTimeString(),
      isNewRecording: true,
      shouldForceReload: true,
      recordingMetadata: metadata,
    });
  };

  const isMounted = useRef(true);

  // Clean up resources on component unmount with improved safety
  useEffect(() => {
    console.log("Component unmount useEffect setup");
    return () => {
      console.log("Component unmounting, cleaning up resources");
      isMounted.current = false;
      // Safely clean up recording
      console.log("Final recording cleanup");
      cleanupRecording().catch((err) =>
        console.log("Final cleanup error (ignorable):", err)
      );

      if (__DEV__) {
        console.log(
          "Development mode detected, performing extra Audio cleanup"
        );
        if (Audio._cleanupForUnloadedRecorders) {
          Audio._cleanupForUnloadedRecorders();
          console.log("Extra Audio cleanup performed");
        } else {
          console.log("_cleanupForUnloadedRecorders not available");
        }
      }

      if (textAnimationTimer.current) {
        console.log("Clearing text animation timer on unmount");
        clearInterval(textAnimationTimer.current);
      }

      if (pulseAnimation.current) {
        console.log("Stopping pulse animation on unmount");
        pulseAnimation.current.stop();
      }

      // Reset all animation values
      console.log("Resetting animation values on unmount");
      micScale.setValue(1);
      listeningOpacity.setValue(0);
      micPosition.setValue(0);

      // Clear timer as well
      console.log("Clearing timer interval on unmount");
      clearInterval(timerInterval.current);
      pulseAnim.setValue(1);
      console.log("All cleanup complete");
    };
  }, []);

  if (!fontsLoaded) {
    console.log("Fonts loaded, hiding SplashScreen");
    return null;
  }

  // Format time for countdown display
  const formatCountdownTime = () => {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const formatted = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
    console.log("Formatted countdown time:", formatted);
    return formatted;
  };

  return (
    <LinearGradient
      colors={theme.gradients.main}
      style={HomeStyles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Text style={HomeStyles.speakNow}>"Speak Now, Feel Lighter"</Text>
      <View style={HomeStyles.mainContent}>
        {/* {countdown !== null && (
          <View style={HomeStyles.countdownContainer}>
            <Text style={HomeStyles.countdownText}>
              Recording starts in {countdown}...
            </Text>
          </View>
        )} */}

        {/* Text Container - Positioned to ensure it's not covered by mic */}
        <Animated.View
          style={[
            HomeStyles.textContainer,
            {
              opacity: listeningOpacity,
              // Positioned right of center to avoid the mic when it moves left
              transform: [{ translateX: width * 0.2 }],
            },
          ]}
        >
          <Text style={HomeStyles.listeningText}>{displayText}</Text>
        </Animated.View>

        {/* Mic Container */}
        <Animated.View
          style={[
            HomeStyles.micContainer,
            {
              transform: [{ translateX: micPosition }, { scale: micScale }],
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleMicPress}
            activeOpacity={0.8}
            style={HomeStyles.micTouchableArea}
            //disabled={isPreparingRecording || isStoppingRecording}
            disabled={
              isPreparingRecording || isStoppingRecording || countdown !== null
            }
          >
            <LottieView
              ref={micAnimation}
              source={require("./assets/Animation - 1740624439791 copy.json")}
              autoPlay={true}
              loop={false}
              style={HomeStyles.mic}
              pointerEvents="none"
            />
          </TouchableOpacity>
        </Animated.View>
      </View>
      {/* Tap prompts */}
      {!isRecording && !isPreparingRecording && (
        <Text style={HomeStyles.tapToRecordText}>Tap the mic to start</Text>
      )}
      {isRecording && (
        <Text style={HomeStyles.tapToStopText}>Tap the mic again to stop</Text>
      )}

      {/* Countdown Timer - Only visible during recording */}
      {(isRecording || countdown !== null) && (
        <View style={HomeStyles.timerSection}>
          <Animated.View
            style={[
              HomeStyles.timerContainer,
              { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <LinearGradient
              colors={
                isWarning ? ["#FDCB82", "#F7A1C4"] : ["#FC466B", "#3F5EFB"]
              }
              style={HomeStyles.timerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text
                style={[
                  countdown !== null
                    ? HomeStyles.countdownTextSmall
                    : HomeStyles.timerText,
                  isWarning && HomeStyles.warningText,
                ]}
              >
                {countdown !== null
                  ? `Recording starts in ${countdown}...`
                  : formatCountdownTime()}
              </Text>
            </LinearGradient>
          </Animated.View>

          {timerMessage.length > 0 && countdown === null && (
            <View style={HomeStyles.messageContainer}>
              <Text
                style={[
                  HomeStyles.messageText,
                  isWarning && HomeStyles.warningMessage,
                ]}
              >
                {timerMessage}
              </Text>
            </View>
          )}
        </View>
      )}
      {__DEV__ && (
        <TouchableOpacity
          style={HomeStyles.devButton}
          onPress={async () => {
            await cleanupRecording();
            await Audio._cleanupForUnloadedRecorders?.();
            alert("Audio system reset");
          }}
        >
          <Text></Text>
        </TouchableOpacity>
      )}

      {/* Navbar */}
      <View style={HomeStyles.navbar}>
        <TouchableOpacity style={HomeStyles.navButton} activeOpacity={0.7}>
          <FontAwesome5 name="home" size={48} color="#696969" />
        </TouchableOpacity>

        <TouchableOpacity
          style={HomeStyles.chatButton}
          activeOpacity={0.7}
          onPress={() => navigation.navigate("ChatBox")}
        >
          <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
        </TouchableOpacity>

        <TouchableOpacity
          style={HomeStyles.navButton}
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Settings")}
        >
          <Ionicons name="settings" size={48} color="#696969" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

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
    //zIndex: 2,
    //position: "relative",
  },
  micTouchable: {
    width: 300,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
  },
  //micTouchOverlay: {
  //position: "absolute",
  //top: 0,
  //left: 0,
  //width: 300, // Same as mic dimensions
  //height: 280, // Same as mic dimensions
  //right: 0,
  //bottom: 0,
  //justifyContent: "center",
  //alignItems: "center",
  //zIndex: 10,
  //},
  //micPressable: {
  //width: 300,
  //height: 280,
  //justifyContent: "center",
  //alignItems: "center",
  //},
  //micTouchableArea: {
  //position: "absolute",
  //width: 400,
  //height: 400,
  //alignItems: "center",
  //justifyContent: "center",
  // Uncomment the line below to see the touchable area during development
  // backgroundColor: "rgba(255, 0, 0, 0.1)",
  //},
  micTouchableArea: {
    position: "absolute",
    width: 400,
    height: 400,
    alignItems: "center",
    justifyContent: "center",
    //top: "50%",
    //left: "50%",
    //marginTop: -200, // Half of height to center
    //marginLeft: -200, // Half of width to center
    //zIndex: 1,
    // Uncomment the line below to see the touchable area during development
    // backgroundColor: "rgba(255, 0, 0, 0.1)",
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
  tapToRecordText: {
    fontSize: 18,
    color: "#333",
    textAlign: "center",
    marginTop: 20,
  },
  tapToStopText: {
    fontSize: 18,
    color: "#D32F2F",
    textAlign: "center",
    marginTop: 20,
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
  countdownContainer: {
    position: "absolute",
    top: 100,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    zIndex: 100,
  },
  // countdownText: {
  //   fontSize: 24,
  //   color: "#fff",
  //   fontWeight: "bold",
  // },
  countdownTextSmall: {
    fontSize: 18, // or 18 if you want it even smaller
    fontWeight: "600",
    color: "#fff",
    textAlign: "center",
  },
});

export default HomePage;
