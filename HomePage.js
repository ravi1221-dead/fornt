import React, { useRef, useState, useEffect} from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  Image,
  Modal,
  AppState,
  BackHandler,
} from "react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import { FredokaOne_400Regular } from "@expo-google-fonts/fredoka-one";
import {Anton_400Regular} from "@expo-google-fonts/anton"
import { Bangers_400Regular } from "@expo-google-fonts/bangers";
//import * as SplashScreen from "expo-splash-screen";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { theme, globalStyles } from "./GlobalStyles";
import * as Device from "expo-device";
import { RFValue } from "react-native-responsive-fontsize";
// import { AutoSizeText, ResizeTextMode } from "react-native-auto-size-text";


// SplashScreen.preventAutoHideAsync();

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

  const [fontsLoaded, fontError] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
    fredoka: FredokaOne_400Regular,
    bangers: Bangers_400Regular,
    anton: Anton_400Regular
  });
  Logger.debug(COMPONENT, "Fonts loading status", { fontsLoaded });

  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState(null);
  const [audioUri, setAudioUri] = useState(null);
  const [recordingStartTime, setRecordingStartTime] = useState(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isPreparingRecording, setIsPreparingRecording] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);

  // Confirmation Modal State
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [recordingResult, setRecordingResult] = useState(null);

  // Audio Preview States
  const [previewSound, setPreviewSound] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Recording countdown timer state (separate from recording timer)
  const [timeLeft, setTimeLeft] = useState(299); // 4:59 in seconds
  const [timerMessage, setTimerMessage] = useState("");
  const [isWarning, setIsWarning] = useState(false);
  const timerInterval = useRef(null);

  // Countdown state (separate from recording timer)
  const [countdown, setCountdown] = useState(null); // null = no countdown

  // FIXED: Separate animation refs for mic only (removed synchronized animations)
  const micScale = useRef(new Animated.Value(1)).current;
  // 🔹 Timer reference (MUST be on top)
  const countdownTimerRef = useRef(null);
  // Navigation Confirmation Modal State (Only for countdown phase)
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [pausedCountdown, setPausedCountdown] = useState(null);
  // Add additional state for recording timer
  const [pausedRecordingTime, setPausedRecordingTime] = useState(null);
  const [wasRecording, setWasRecording] = useState(false);
  const [pauseTimestamp, setPauseTimestamp] = useState(null);
  const [totalPausedDuration, setTotalPausedDuration] = useState(0);
  const formatDurationFromMs = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };


  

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

  // FIXED: Independent mic animation (no synchronization with timer)
  const startMicPulseAnimation = () => {
    Logger.animation(
      "startMicPulseAnimation",
      "Starting independent mic pulse animation"
    );
    
    const micAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(micScale, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(micScale, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    
    micAnimation.start();
  };
   // Updated handleNavigationConfirmYes - Cancel everything
  const handleNavigationConfirmYes = async () => {
  // Stop recording if it was active
  if (wasRecording && recording) {
    await stopRecording();
    setIsRecording(false);
  }
  
  // Reset all states
  setCountdown(null);
  setPausedCountdown(null);
  setPausedRecordingTime(null);
  setWasRecording(false);
  setPauseTimestamp(null);
  setTotalPausedDuration(0); // Reset paused duration
  resetMicAnimations();
  
  // Close modal
  setShowNavigationModal(false);
  
  // Navigate to intended route
   if (pendingNavigation) {
    navigation.navigate(pendingNavigation);
    setPendingNavigation(null);
    }
  };

   // Updated handleNavigationConfirmNo - Resume from where stopped
  const handleNavigationConfirmNo = () => {
  // If it was during countdown - resume countdown
  if (pausedCountdown !== null && !wasRecording) {
    let countdownTime = pausedCountdown;
    setCountdown(countdownTime);
    
    // Restart the countdown timer
    countdownTimerRef.current = setInterval(() => {
      countdownTime -= 1;

      if (countdownTime <= 0) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);

        // Start recording when countdown finishes
        startListening().catch((err) => {
          console.error("Error starting recording:", err);
        });
      } else {
        setCountdown(countdownTime);
      }
    }, 1000);
  }
  
  // If it was during recording - calculate pause duration and resume
  if (wasRecording && pauseTimestamp) {
    const timeSpentInModal = new Date() - pauseTimestamp;
    Logger.timer("Time spent in modal", { milliseconds: timeSpentInModal });
    
    // Add to total paused duration
    setTotalPausedDuration(prev => {
      const newTotal = prev + timeSpentInModal;
      Logger.timer("Total paused duration updated", { totalMs: newTotal });
      return newTotal;
    });
    
    // Resume recording timer display
    if (pausedRecordingTime !== null) {
      setTimeLeft(pausedRecordingTime);
      
      // Restart recording timer
      timerInterval.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 0) {
            clearInterval(timerInterval.current);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }
  }
  
  // Reset paused states
  setPausedCountdown(null);
  setPausedRecordingTime(null);
  setWasRecording(false);
  setPauseTimestamp(null);
  
  // Close modal
  setShowNavigationModal(false);
  setPendingNavigation(null);
  };

 
// Cancel countdown + stop recording
const cancelCountdownAndStop = async () => {
  if (countdown !== null) {
    setCountdown(null);
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }
  if (isRecording) {
    const result = await stopRecording();
    if (result) {
      setRecordingResult(result);
      await loadAudioForPreview(result.path);
    }
    setIsRecording(false);
  }
  setShowConfirmationModal(true);
};

// Updated guardedNavigate function - for BOTH countdown and recording
  const guardedNavigate = async (routeName) => {
  // Show confirmation modal during countdown OR recording
  if ((countdown !== null || isRecording) && !showNavigationModal && !showConfirmationModal) {
    
    // If during countdown - stop countdown timer
    if (countdown !== null) {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setPausedCountdown(countdown);
      setWasRecording(false);
    }
    
    // If during recording - store pause timestamp and stop recording timer  
    if (isRecording) {
      clearInterval(timerInterval.current);
      setPausedRecordingTime(timeLeft);
      setWasRecording(true);
      
      // Store the exact pause moment
      const pauseTime = new Date();
      setPauseTimestamp(pauseTime);
      Logger.timer("Recording paused for navigation", { 
        timestamp: pauseTime.toISOString(),
        timeLeft: timeLeft 
      });
    }
    
    // Store the intended navigation route
    setPendingNavigation(routeName);
    
    // Show confirmation modal
    setShowNavigationModal(true);
    return;
  }
  
  // If no countdown/recording, navigate normally
  navigation.navigate(routeName);
  };


// Updated back button handler - for both countdown and recording
  useEffect(() => {
  const onBackPress = async () => {
    // Show navigation modal during countdown OR recording
    if ((countdown !== null || isRecording) && !showNavigationModal && !showConfirmationModal) {
      
      // If during countdown - stop countdown timer
      if (countdown !== null) {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setPausedCountdown(countdown);
        setWasRecording(false);
      }
      
      // If during recording - store pause timestamp and stop recording timer
      if (isRecording) {
        clearInterval(timerInterval.current);
        setPausedRecordingTime(timeLeft);
        setWasRecording(true);
        
        // Store the exact pause moment
        const pauseTime = new Date();
        setPauseTimestamp(pauseTime);
        Logger.timer("Recording paused for back navigation", { 
          timestamp: pauseTime.toISOString(),
          timeLeft: timeLeft 
        });
      }
      
      setShowNavigationModal(true);
      return true; // Prevent default back action
    }
    
    return false; // Allow default back action
  };

  BackHandler.addEventListener("hardwareBackPress", onBackPress);
  return () =>
    BackHandler.removeEventListener("hardwareBackPress", onBackPress);
  }, [isRecording, countdown, showConfirmationModal, showNavigationModal, timeLeft]);


  // Recording timer management (separate from countdown)
  useEffect(() => {
    Logger.timer("Recording timer management", { isRecording, timeLeft: timeLeft });

    if (isRecording) {
      // FIXED: Start only mic animation (removed timer animation)
      startMicPulseAnimation();

      // Reset recording timer state
      setTimeLeft(299); // 4:59
      setTimerMessage("");
      setIsWarning(false);
      Logger.timer("Recording timer reset", { newValue: "4:59" });

      // Start recording countdown
      timerInterval.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 0) {
            Logger.timer("Recording timer reached zero", { action: "clearing interval" });
            clearInterval(timerInterval.current);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
      Logger.timer("Recording timer countdown started", { interval: "1 second" });
    } else {
      // Clean up recording timer
      Logger.timer("Cleaning up recording timer", { isRecording });
      clearInterval(timerInterval.current);
      // FIXED: Reset only mic animation (no timer animation)
      micScale.setValue(1);
    }

    return () => {
      Logger.timer("Recording timer useEffect cleanup", {
        timerInterval: timerInterval.current ? "active" : "inactive",
      });
      clearInterval(timerInterval.current);
    };
  }, [isRecording]);

  // Handle minute transitions and warning messages for recording timer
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
      Logger.timer("Recording timer complete", { message: "Time is up!" });
      setTimerMessage("Time is up!");
      setIsWarning(true);
    }
  }, [timeLeft]);
// Request permissions on component mount - simplified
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
  }, [fontsLoaded]);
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

  // Clean up audio preview when modal closes
  useEffect(() => {
    if (!showConfirmationModal) {
      cleanupAudioPreview();
    }
  }, [showConfirmationModal]);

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

  // Audio Preview Functions
  const cleanupAudioPreview = async () => {
    try {
      Logger.audio("Cleanup audio preview", "Starting cleanup");
    
      if (previewSound) {
        Logger.audio("Stopping and unloading preview sound", { previewSound: true });
      
        // Stop playback first if playing
        const status = await previewSound.getStatusAsync().catch(() => null);
        if (status && status.isPlaying) {
          await previewSound.stopAsync().catch((err) => 
            Logger.warn(COMPONENT, "Error stopping during cleanup", err)
          );
        }
      
        // Then unload
        await previewSound.unloadAsync().catch((err) => 
          Logger.warn(COMPONENT, "Error unloading during cleanup", err)
        );
        setPreviewSound(null);
      }
  
      // Reset all preview states
      setIsPlaying(false);
      setPlaybackPosition(0);
      setPlaybackDuration(0);
      setIsLoading(false);
      setIsDragging(false);
  
      Logger.audio("Audio preview cleanup complete", { success: true });
    } catch (error) {
      Logger.error(COMPONENT, "Error cleaning up audio preview", error);
      // Force reset states even if cleanup fails
      setPreviewSound(null);
      setIsPlaying(false);
      setPlaybackPosition(0);
      setPlaybackDuration(0);
      setIsLoading(false);
      setIsDragging(false);
    }
  };
  const loadAudioForPreview = async (audioPath, correctedDurationMs = null) => {
  try {
    Logger.audio("Loading audio for preview", { 
      audioPath,
      correctedDurationMs 
    });
    setIsLoading(true);

    await cleanupAudioPreview();

    const { sound } = await Audio.Sound.createAsync(
      { uri: audioPath },
      { 
        shouldPlay: false,
        progressUpdateIntervalMillis: 100,
        positionMillis: 0,
        volume: 1.0,
        rate: 1.0,
        shouldCorrectPitch: true,
        isLooping: false,
      }
    );

    const initialStatus = await sound.getStatusAsync();
    if (!initialStatus.isLoaded) {
      throw new Error("Audio file failed to load properly");
    }

    // Use corrected duration if provided, otherwise use device duration
    const previewDuration = correctedDurationMs || initialStatus.durationMillis;

    Logger.audio("Audio loaded successfully", { 
      deviceDuration: initialStatus.durationMillis,
      correctedDuration: correctedDurationMs,
      usingDuration: previewDuration,
      isLoaded: initialStatus.isLoaded 
    });

    setPreviewSound(sound);
    setPlaybackDuration(previewDuration); // Use corrected duration
    setPlaybackPosition(0);
    setIsPlaying(false);

    // Status update with duration limiting
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded) {
        const currentPos = status.positionMillis || 0;
        
        if (!isDragging) {
          const limitedPos = Math.min(currentPos, previewDuration);
          setPlaybackPosition(limitedPos);
        }
      
        setIsPlaying(status.isPlaying || false);
      
        // Check for completion using corrected duration
        const isNearEnd = previewDuration > 0 && currentPos >= (previewDuration - 100);
        const hasFinished = status.didJustFinish;
        
        if (hasFinished || isNearEnd) {
          Logger.audio("Playback completion detected (corrected duration)");
          handleAudioCompletion(sound);
        }
      } else if (status.error) {
        Logger.error(COMPONENT, "Audio playback error", status.error);
        setIsPlaying(false);
      }
    });

    setIsLoading(false);
    Logger.audio("Audio preview setup complete with corrected duration");

  } catch (error) {
    Logger.error(COMPONENT, "Error loading audio for preview", error);
    setIsLoading(false);
    await cleanupAudioPreview();
    alert("Unable to load audio preview.");
   }
  };


  useEffect(() => {
    if (!showConfirmationModal && !recordingResult) {
      // Only cleanup when modal is closed AND no recording result exists
      cleanupAudioPreview();
    }
  }, [showConfirmationModal, recordingResult]);

  const handleAudioCompletion = async (sound) => {
    try {
      Logger.audio("Handling audio completion", { action: "stopping_and_resetting" });
      
      // Immediately stop playback to prevent any looping
      await sound.stopAsync();
      
      // Reset position to beginning
      await sound.setPositionAsync(0);
      
      // Update UI states
      setIsPlaying(false);
      setPlaybackPosition(0);
      
      Logger.audio("Audio completion handled", { success: true });
    } catch (error) {
      Logger.error(COMPONENT, "Error handling audio completion", error);
      // Force UI reset even if audio operations fail
      setIsPlaying(false);
      setPlaybackPosition(0);
    }
  };

  // Enhanced audio preview functions
  const seekToPosition = async (percentage) => {
    try {
      if (!previewSound || !playbackDuration) return;
    
      const newPosition = Math.max(0, Math.min(playbackDuration, (percentage / 100) * playbackDuration));
      Logger.audio("Seeking to position", { percentage, newPosition, duration: playbackDuration });
  
      await previewSound.setPositionAsync(newPosition);
      setPlaybackPosition(newPosition);
    } catch (error) {
      Logger.error(COMPONENT, "Error seeking audio position", error);
    }
  };

  const handleProgressBarPress = (event) => {
    if (!playbackDuration || isDragging) return;

    const { locationX } = event.nativeEvent;
    const progressBarWidth = width * 0.6; // Adjust based on your progress bar width
    const percentage = (locationX / progressBarWidth) * 100;

    seekToPosition(Math.max(0, Math.min(100, percentage)));
  };

  const togglePlayback = async () => {
    try {
      if (!previewSound) {
        Logger.warn(COMPONENT, "No preview sound available");
        return;
      }

      const status = await previewSound.getStatusAsync();
      Logger.audio("Toggle playback - Current status", { 
        isPlaying: status.isPlaying,
        position: status.positionMillis,
        duration: status.durationMillis,
        didJustFinish: status.didJustFinish 
      });

      // IMPROVED: Better completion detection for mobile
      const currentPosition = status.positionMillis || 0;
      const duration = status.durationMillis || 0;
      const isAtEnd = duration > 0 && currentPosition >= (duration - 50); // Within 50ms of end

      // If audio finished or is at the end, reset to beginning
      if (status.didJustFinish || isAtEnd) {
        Logger.audio("Audio at end, resetting to beginning", { 
          didJustFinish: status.didJustFinish,
          isAtEnd: isAtEnd,
          position: currentPosition,
          duration: duration
        });
        
        await previewSound.stopAsync();
        await previewSound.setPositionAsync(0);
        setPlaybackPosition(0);
        setIsPlaying(false);
      
        // Wait a moment for the position to be set
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      const updatedStatus = await previewSound.getStatusAsync();
    
      if (updatedStatus.isPlaying) {
        // Pause playback
        Logger.audio("Pausing playback", { action: "pause" });
        await previewSound.pauseAsync();
        setIsPlaying(false);
      } else {
        // Start/resume playback with explicit loop prevention
        Logger.audio("Starting/resuming playback", { action: "play" });
        
        // Ensure we're not at the end before playing
        const currentPos = updatedStatus.positionMillis || 0;
        const dur = updatedStatus.durationMillis || 0;
        
        if (dur > 0 && currentPos >= (dur - 50)) {
          // Reset to beginning if we're too close to the end
          await previewSound.setPositionAsync(0);
          setPlaybackPosition(0);
        }
        
        await previewSound.playAsync();
        setIsPlaying(true);
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error toggling playback", error);
      // Reset states on error
      setIsPlaying(false);
      setPlaybackPosition(0);
    }
  }

  const stopPlayback = async () => {
    try {
      if (!previewSound) return;

      Logger.audio("Stopping playback", { action: "stop" });
      await previewSound.stopAsync();
      await previewSound.setPositionAsync(0); // Ensure position is reset
      setPlaybackPosition(0);
      setIsPlaying(false);
      Logger.audio("Playback stopped and reset", { success: true });
    } catch (error) {
      Logger.error(COMPONENT, "Error stopping playback", error);
      // Ensure states are reset even if stop fails
      setIsPlaying(false);
      setPlaybackPosition(0);
    }
  };


  // Format playback time for display
  const formatPlaybackTime = (milliseconds) => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Function to delete recording file
  const deleteRecording = async (filePath) => {
    try {
      Logger.debug(COMPONENT, "Deleting recording file", { filePath });
      
      if (!filePath) {
        Logger.warn(COMPONENT, "No file path provided for deletion");
        return;
      }

      // Check if file exists
      const fileInfo = await FileSystem.getInfoAsync(filePath);
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(filePath);
        Logger.info(COMPONENT, "Recording file deleted successfully", { filePath });
        
        // Also delete metadata file if it exists
        const timestamp = filePath.match(/recording_(\d+)_/)?.[1];
        if (timestamp) {
          const metadataPath = 
            FileSystem.documentDirectory + 
            "recordings/" + 
            `metadata_${timestamp}.json`;
          
          const metadataInfo = await FileSystem.getInfoAsync(metadataPath);
          if (metadataInfo.exists) {
            await FileSystem.deleteAsync(metadataPath);
            Logger.info(COMPONENT, "Metadata file deleted successfully", { metadataPath });
          }
        }
      } else {
        Logger.warn(COMPONENT, "File does not exist, cannot delete", { filePath });
      }
    } catch (error) {
      Logger.error(COMPONENT, "Error deleting recording file", error);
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
      
    // Reset pause tracking for new recording
      setTotalPausedDuration(0);
      setPauseTimestamp(null);
      setPausedRecordingTime(null);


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
      Logger.warn(COMPONENT, "Recording is not active, skipping stop procedure");
      setRecording(null);
      setIsRecording(false);
      setIsStoppingRecording(false);
      return null;
    }

    // Calculate ACTUAL recording duration (excluding pause time)
    let duration;
    const now = new Date();
    const totalElapsed = now - recordingStartTime;
    const actualRecordingTime = totalElapsed - totalPausedDuration;
    
    duration = formatDurationFromMs(actualRecordingTime);
    
    Logger.audio("Recording duration calculation", {
      totalElapsed: `${totalElapsed}ms`,
      pausedDuration: `${totalPausedDuration}ms`,
      actualRecording: `${actualRecordingTime}ms`,
      formattedDuration: duration
    });

    // Stop recording safely
    Logger.debug(COMPONENT, "Storing reference to current recording");
    const currentRecording = recording;
    Logger.debug(COMPONENT, "Clearing recording state reference");
    setRecording(null);

    Logger.audio("Stopping and unloading recording", { inProgress: true });
    await currentRecording.stopAndUnloadAsync();
    Logger.audio("Recording stopped successfully", { status: "stopped" });

    Logger.audio("Getting recording URI", { retrieving: true });
    const originalUri = currentRecording.getURI();
    Logger.audio("Original URI retrieved", { originalUri });

    if (!originalUri) {
      Logger.error(COMPONENT, "No URI available from recording", { originalUri });
      setIsRecording(false);
      setIsStoppingRecording(false);
      return null;
    }

    // Get device duration for comparison
    let deviceDurationMs = totalElapsed;
    try {
      const { sound: tempSound } = await Audio.Sound.createAsync(
        { uri: originalUri },
        { shouldPlay: false }
      );
      const status = await tempSound.getStatusAsync();
      deviceDurationMs = status.isLoaded ? status.durationMillis : totalElapsed;
      await tempSound.unloadAsync();
      
      Logger.audio("Device recording duration", { 
        deviceDurationMs,
        actualRecordingMs: actualRecordingTime,
        difference: deviceDurationMs - actualRecordingTime
      });
    } catch (err) {
      Logger.warn(COMPONENT, "Could not get device duration", err);
    }

    Logger.audio("Recording stopped successfully", { originalUri });

    // Create standardized filename with metadata
    const timestamp = new Date().getTime();
    const platform = Platform.OS;
    const fileExtension = RECORDING_OPTIONS[platform].extension || ".m4a";
    const fileName = `recording_${timestamp}_${platform}${fileExtension}`;
    const standardizedPath = FileSystem.documentDirectory + "recordings/" + fileName;

    Logger.debug(COMPONENT, "Generated standardized file path", { standardizedPath });

    // Move the recording to our standardized location
    await FileSystem.moveAsync({
      from: originalUri,
      to: standardizedPath,
    });

    Logger.audio("Recording saved", { standardizedPath });

    // Create metadata with BOTH durations
    const metadata = {
      platform: platform,
      timestamp: timestamp,
      duration: duration, // Display duration (correct, excluding pauses)
      durationMs: actualRecordingTime, // Duration in milliseconds (excluding pauses)
      deviceDurationMs: deviceDurationMs, // Actual file duration from device
      totalPausedMs: totalPausedDuration, // Time spent in pauses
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
    await FileSystem.writeAsStringAsync(metadataPath, JSON.stringify(metadata));

    Logger.debug(COMPONENT, "Metadata saved successfully");

    Logger.debug(COMPONENT, "Updating audioUri state", { standardizedPath });
    setAudioUri(standardizedPath);
    Logger.debug(COMPONENT, "Setting isRecording to false");
    setIsRecording(false);

    // Reset recording start time and pause tracking
    Logger.debug(COMPONENT, "Resetting recording states");
    setRecordingStartTime(null);
    setPauseTimestamp(null);
    setTotalPausedDuration(0);

    Logger.audio("Stop recording complete", {
      success: true,
      path: standardizedPath,
      duration,
      actualRecordingMs: actualRecordingTime,
      deviceDurationMs: deviceDurationMs,
      pausedMs: totalPausedDuration,
      metadata,
    });
    
    return { 
      path: standardizedPath, 
      duration, 
      durationMs: actualRecordingTime, // Include corrected duration in ms
      metadata 
    };
  } catch (err) {
    Logger.error(COMPONENT, "Failed to stop recording", err);
    setIsRecording(false);
    setRecording(null);
    setTotalPausedDuration(0);
    return null;
  } finally {
    Logger.debug(COMPONENT, "Setting isStoppingRecording to false");
    setIsStoppingRecording(false);
   }
  }


  const startListening = async () => {
    Logger.info(COMPONENT, "startListening called");
    // Prevent multiple calls when already processing
    if (isPreparingRecording || isStoppingRecording) {
      Logger.warn(COMPONENT, "Recording operation in progress");
      return;
    }

    try {
      // Start recording audio
      Logger.audio("Start listening", "Starting audio recording");
      await startRecording();
    } catch (error) {
      Logger.error(COMPONENT, "Error in startListening", error);
      resetMicAnimations();
    }
  };
    const stopListening = async () => {
    Logger.info(COMPONENT, "stopListening called");
  
    if (isStoppingRecording) {
    Logger.warn(COMPONENT, "Already stopping recording", { isStoppingRecording });
    return;
    }

    try {
      Logger.audio("Stop listening", "Stopping recording and waiting for results");
      const result = await stopRecording();
      Logger.audio("Recording stopped with result", { success: !!result });

      Logger.debug(COMPONENT, "Resetting mic animations");
      resetMicAnimations();

       // Show confirmation modal if we have a valid result
     if (result) {
      Logger.info(COMPONENT, "Showing confirmation modal with audio preview");
      setRecordingResult(result);
      setShowConfirmationModal(true);
      
      // Load audio with corrected duration
      await loadAudioForPreview(result.path, result.durationMs);
     } else {
      Logger.warn(COMPONENT, "No valid recording result, not showing modal");
     }
    } catch (error) {
    Logger.error(COMPONENT, "Error in stopListening", error);
    resetMicAnimations();
    }
  };


  const resetMicAnimations = () => {
    Logger.animation("resetMicAnimations", "Function called");
    
    // Reset mic scale
    Logger.animation("Mic scale", "Resetting to 1");
    Animated.timing(micScale, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  // Handle Send button in confirmation modal
  const handleSendRecording = async () => {
    Logger.info(COMPONENT, "Send button pressed in confirmation modal");
  
    if (recordingResult) {
      Logger.navigation("Navigate", "ChatBox", {
        path: recordingResult.path,
        duration: recordingResult.duration,
      });
      
      navigateToConfidantChat(
        recordingResult.path, 
        recordingResult.duration, 
        recordingResult.metadata
      );
    
      // Clean up audio preview AFTER navigation
      await cleanupAudioPreview();
    
      // Close modal and reset
      setShowConfirmationModal(false);
      setRecordingResult(null);
      setAudioUri(null);
    
      // Note: We don't delete the file here as it's being used in the next screen
    }
  };

  // Handle Cancel button in confirmation modal
  const handleCancelRecording = async () => {
    Logger.info(COMPONENT, "Cancel button pressed in confirmation modal");
    
    // Clean up audio preview first
    await cleanupAudioPreview();
    
    if (recordingResult) {
      // Delete the recording file
      await deleteRecording(recordingResult.path);
      Logger.info(COMPONENT, "Recording cancelled and deleted");
    }
    
    // Close modal and reset
    setShowConfirmationModal(false);
    setRecordingResult(null);
    setAudioUri(null);
  };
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

  Logger.debug(COMPONENT, "Mic pressed, current state", { isRecording });

  if (isRecording) {
    Logger.debug(COMPONENT, "Currently recording, will stop");
    await stopListening();
  } else {
    Logger.debug(COMPONENT, "Not recording, will start countdown first");

    let countdownTime = 3;
    setCountdown(countdownTime);

    // 🔹 Save interval in countdownTimerRef so we can clear it later
    countdownTimerRef.current = setInterval(() => {
      countdownTime -= 1;

      if (countdownTime <= 0) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);

        // Start recording when countdown finishes
        startListening().catch((err) => {
          console.error("Error starting recording:", err);
        });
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
      
      // Clean up audio preview
      cleanupAudioPreview().catch((err) =>
        console.log("Audio preview cleanup error (ignorable):", err)
      );
      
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

      // Reset all animation values
      console.log("Resetting animation values on unmount");
      micScale.setValue(1);

      // Clear timer as well
      console.log("Clearing timer interval on unmount");
      clearInterval(timerInterval.current);
      console.log("All cleanup complete");
    };
  }, []);

  // Return null while fonts are loading
  if (!fontsLoaded) {
    console.log("Fonts loaded, hiding SplashScreen");
    return null;
  }
  // Format time for recording timer display
  const formatRecordingTime = () => {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const formatted = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
    console.log("Formatted recording time:", formatted);
    return formatted;
  };

  return (
    <LinearGradient
      colors={["#c4d4f1ff", '#ffff', '#ffff', "#ccccebff"]}
      style={HomeStyles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Text style={HomeStyles.speakNow}>SAY  IT  HERE</Text>
      <View style={HomeStyles.mainContent}> 
        {/* Mic Container with ONLY mic animation */}
         <Animated.View 
           style={[
             HomeStyles.micContainer,
             { 
            //  transform: [
            //     { translateX: -75 }, 
            //     { translateY: -94 },
            //     { scale: micScale } // Keep only the scale animation 
            // ]
            transform: [{ scale: micScale }],
             },
           ]}
        >
          <TouchableOpacity
            onPress={handleMicPress}
            activeOpacity={0.7}
            style={HomeStyles.micTouchableArea}
            disabled={
              isPreparingRecording || isStoppingRecording
            }
          >
            <Image
              source={require('./assets/homepage.png')}
              style={HomeStyles.micImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </Animated.View>

        {/* Tap prompts - positioned below the mic */}
        <View style={HomeStyles.promptContainer}>
          {!isRecording && countdown === null && !isPreparingRecording && (
            <Text style={HomeStyles.tapToRecordText}>
              Tap on Mic to{"\n"}Start Sharing Anonymously
            </Text>

          )}
          {isRecording && (
            <Text style={HomeStyles.tapToStopText}>
              Tap the Mic again to Stop
              </Text>
          )}
        </View>
      </View> 
      

      {/* Countdown Timer - Only visible during countdown */}
       {countdown !== null && (
        <View style={HomeStyles.timerSection}>
          <View style={HomeStyles.timerContainer}>
            <LinearGradient
              colors={["#FF6B6B", "#4ECDC4"]}
              style={HomeStyles.timerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={HomeStyles.countdownText}>
                Recording starts in {countdown}...
              </Text>
            </LinearGradient>
          </View>
        </View>
      )} 
       


      {/* Recording Timer - Only visible during recording */}
       {isRecording && (
        <View style={[HomeStyles.timerSection, { bottom: height * 0.23 }]}>
          <View style={HomeStyles.timerContainer}>
            <LinearGradient
              colors={
                isWarning ? ["#FDCB82", "#F7A1C4"] : ["#e6c5ccff", "#cceeecff"]
              }
              style={HomeStyles.timerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text
                style={[
                  HomeStyles.timerText,
                  isWarning && HomeStyles.warningText,
                ]}
              >
                {formatRecordingTime()}
              </Text>
            </LinearGradient>
          </View>

          {timerMessage.length > 0 && (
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
      {/* Confirmation Modal with Audio Preview */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={showConfirmationModal}
        onRequestClose={() => setShowConfirmationModal(false)}
      >
        <View style={HomeStyles.modalOverlay}>
          <View style={HomeStyles.modalContainer}>
            <LinearGradient
              colors={["#f0f8ff", "#e6f3ff"]}
              style={HomeStyles.modalContent}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={HomeStyles.modalTitle}>Recording Complete!</Text>
        
              {/* Audio Preview Section */}
              {recordingResult && (
                <View style={HomeStyles.audioPreviewSection}>
                  {/* <Text style={HomeStyles.previewLabel}>Review Your Recording</Text> */}

                  {/* Main Audio Controls Row */}
                  <View style={HomeStyles.audioControlsRow}>
                    {/* Play/Pause Button */}
                    <TouchableOpacity
                      style={[HomeStyles.primaryAudioButton, isPlaying && HomeStyles.primaryAudioButtonPlaying]}
                      onPress={togglePlayback}
                      disabled={isLoading}
                      activeOpacity={0.7}
                    >
                      <Ionicons 
                        name={isLoading ? "hourglass-outline" : (isPlaying ? "pause" : "play")} 
                        size={28} 
                        color="#fff" 
                      />
                    </TouchableOpacity>

                    {/* Progress Section */}
                    <View style={HomeStyles.progressSection}>
                      {/* Time Display Row - Above Progress Bar */}
                      <View style={HomeStyles.timeRow}>
                        <Text style={HomeStyles.currentTimeText}>
                          {formatPlaybackTime(playbackPosition)}
                        </Text>
                        <Text style={HomeStyles.totalTimeText}>
                          {formatPlaybackTime(playbackDuration)}
                        </Text>
                      </View>

                      {/* Progress Bar */}
                      <View style={HomeStyles.progressBarContainer}>
                        <TouchableOpacity
                          style={HomeStyles.progressBarTouchArea}
                          onPress={handleProgressBarPress}
                          activeOpacity={1}
                        >
                          <View style={HomeStyles.progressBarTrack}>
                            {/* Progress Fill */}
                            <View 
                              style={[
                                HomeStyles.progressBarFill, 
                                { 
                                  width: playbackDuration > 0 
                                    ? `${(playbackPosition / playbackDuration) * 100}%` 
                                    : '0%' 
                                }
                              ]} 
                            />
                  
                            {/* Progress Thumb */}
                            <View 
                              style={[
                                HomeStyles.progressThumb,
                                {
                                  left: playbackDuration > 0 
                                    ? `${(playbackPosition / playbackDuration) * 100}%` 
                                    : '0%',
                                  transform: [{ translateX: -8 }]
                                }
                              ]}
                            >
                              <View style={HomeStyles.thumbInner} />
                            </View>
                          </View>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              )}
        
              <View style={HomeStyles.modalButtonContainer}>
                <TouchableOpacity
                  style={[HomeStyles.modalButton, HomeStyles.cancelButton]}
                  onPress={handleCancelRecording}
                  activeOpacity={0.8}
                >
                  <Text style={HomeStyles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
          
                <TouchableOpacity
                  style={[HomeStyles.modalButton, HomeStyles.sendButton]}
                  onPress={handleSendRecording}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={["#4CAF50", "#45a049"]}
                    style={HomeStyles.sendButtonGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Text style={HomeStyles.sendButtonText}>Send</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>
        </View>
      </Modal>
      {/* Simplified Navigation Confirmation Modal */}
<Modal
  animationType="fade"
  transparent={true}
  visible={showNavigationModal}
  onRequestClose={() => setShowNavigationModal(false)}
>
  <View style={HomeStyles.modalOverlay}>
    <View style={HomeStyles.navigationModalContainer}>
      <LinearGradient
        colors={["#fff0f0", "#ffe6e6"]}
        style={HomeStyles.navigationModalContent}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={HomeStyles.warningIconContainer}>
          <Ionicons name="warning-outline" size={50} color="#FF6B6B" />
        </View>
        
        <Text style={HomeStyles.navigationModalTitle}>
          Do you want to cancel the recording?
        </Text>

        <View style={HomeStyles.navigationModalButtonContainer}>
          <TouchableOpacity
            style={[HomeStyles.navigationModalButton, HomeStyles.navigationNoButton]}
            onPress={handleNavigationConfirmNo}
            activeOpacity={0.8}
          >
            <Text style={HomeStyles.navigationNoButtonText}>No, Continue</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[HomeStyles.navigationModalButton, HomeStyles.navigationYesButton]}
            onPress={handleNavigationConfirmYes}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["#FF6B6B", "#FF5252"]}
              style={HomeStyles.navigationYesButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={HomeStyles.navigationYesButtonText}>Yes, Cancel</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  </View>
</Modal>
      {__DEV__ && (
        <TouchableOpacity
          style={HomeStyles.devButton}
          onPress={async () => {
            await cleanupRecording();
            await cleanupAudioPreview();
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
    onPress={() => guardedNavigate("ChatBox")}
  >
    <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
  </TouchableOpacity>

  <TouchableOpacity
    style={HomeStyles.navButton}
    activeOpacity={0.7}
    onPress={() => guardedNavigate("Settings")}
  >
    <Ionicons name="settings" size={48} color="#696969" />
  </TouchableOpacity>
</View>

    </LinearGradient>
  );
};

// Updated styles with new audio preview layout
const HomeStyles = StyleSheet.create({

  container: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: RFValue(40),
  },
  micContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    zIndex: 1,
    position: 'relative',
    marginTop: RFValue(40), // adjust this value as needed
  },
  micTouchableArea: {
    padding: RFValue(10),
  },
  micImage: {
    width: width * 0.3,
    height: width * 0.375,
    maxWidth: RFValue(150),
    maxHeight: RFValue(188),
  },

  speakNow: {
    fontSize: RFValue(40),
    color: "#333",
    fontFamily: "fredoka",
    textAlign: "center",
    fontWeight: "500",
    position: "absolute",
    top: height * 0.18,
    left: 0,
    right: 0,
  },
  promptContainer: {
    marginTop: RFValue(30), // small spacing below mic
    alignItems: "center",
    width: "100%",
    paddingHorizontal: RFValue(20),
  },
  
  tapToRecordText: {
    fontSize: RFValue(20),
    color: "#333",
    fontFamily: "fredoka",
    textAlign: "center",
    fontWeight: "500",
  },

  tapToStopText: {
    fontSize: RFValue(20),
    color: "#333",
    fontFamily: "fredoka",
    textAlign: "center",
    fontWeight: "500",
  },

  timerSection: {
    alignItems: "center",
    position: "absolute",
    bottom: height * 0.35, // Move higher to avoid overlap
    width: "100%",
    zIndex: 2, // Ensure it's above other elements
  },
  timerContainer: {
    borderRadius: RFValue(15),
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: RFValue(2), height: RFValue(2) },
    shadowOpacity: 0.3,
    shadowRadius: RFValue(4),
  },
  timerGradient: {
    paddingVertical: RFValue(10),
    paddingHorizontal: width * 0.175,
    borderRadius: RFValue(20),
  },
  timerText: {
    fontSize: RFValue(28),
    fontWeight: "bold",
    color: "#332f55ff",
    textShadowColor: "rgba(239, 228, 228, 0.89)",
    textShadowOffset: { width: RFValue(1), height: RFValue(1) },
    textShadowRadius: RFValue(1),
  },

  countdownText: {
    fontSize: RFValue(14),
    fontWeight: "600",
    color: "#fff",
    textAlign: "center",
  },

  warningText: {
    color: "#FFF",
    textShadowColor: "rgba(0, 0, 0, 0.4)",
  },
  messageContainer: {
    marginTop: RFValue(10),
    paddingHorizontal: RFValue(20),
    paddingVertical: RFValue(8),
    borderRadius: RFValue(15),
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  messageText: {
    fontSize: RFValue(14),
    fontWeight: "600",
    color: "#4A6FA5",
    textAlign: "center",
  },

  warningMessage: {
    color: "#D32F2F",
    fontWeight: "bold",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: width * 0.85,
    borderRadius: RFValue(20),
    overflow: "hidden",
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(10) },
    shadowOpacity: 0.3,
    shadowRadius: RFValue(10),
  },
  modalContent: {
    padding: RFValue(30),
    alignItems: "center",
  },
  modalTitle: {
    fontSize: RFValue(20),
    fontFamily: "fredoka",
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: RFValue(15),
    textAlign: "center",
  },

  previewLabel: {
    fontSize: RFValue(14),
    color: "#34495e",
    textAlign: "center",
    marginBottom: RFValue(35),
    fontWeight: "500",
  },
  
  audioControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: RFValue(16),
    paddingBottom: 0
  },
  
  primaryAudioButton: {
    width: RFValue(50),
    height: RFValue(50),
    borderRadius: RFValue(25),
    backgroundColor: "#3498db",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#3498db",
    shadowOffset: { width: 0, height: RFValue(4) },
    shadowOpacity: 0.5,
    shadowRadius: RFValue(8),

  },
  
  primaryAudioButtonPlaying: {
    backgroundColor: "#e74c3c",
    shadowColor: "#e74c3c",
  },

  progressSection: {
    flex: 1,
    justifyContent: "center",
  },

  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: RFValue(8),
    paddingHorizontal: RFValue(4),
  },
  
  currentTimeText: {
    fontSize: RFValue(14),
    color: "#2c3e50",
    fontWeight: "600",
    fontFamily: "monospace",
    textAlign: "left",
    paddingTop: RFValue(30)
  },
  
  totalTimeText: {
    fontSize: RFValue(14),
    color: "#7f8c8d",
    fontWeight: "500",
    fontFamily: "monospace",
    textAlign: "right",
    paddingTop: RFValue(30)
  },
  
  progressBarContainer: {
    width: "100%",
    alignItems: "center",
    paddingBottom: RFValue(20)
  },
  
  progressBarTouchArea: {
    width: "100%",
    paddingVertical: RFValue(12),
  },
  
  progressBarTrack: {
    width: "100%",
    height: RFValue(6),
    backgroundColor: "#9ca2a3ff",
    borderRadius: RFValue(3),
    position: "relative",
    overflow: "visible",
  },
  
  progressBarFill: {
    height: "100%",
    backgroundColor: "#3498db",
    borderRadius: RFValue(3),
    position: "absolute",
    top: 0,
    left: 0,
  },
  
  progressThumb: {
    position: "absolute",
    top: RFValue(-6),
    width: RFValue(16),
    height: RFValue(16),
    borderRadius: RFValue(8),
    backgroundColor: "#3498db",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: "#3498db",
    shadowOffset: { width: 0, height: RFValue(3) },
    shadowOpacity: 0.4,
    shadowRadius: RFValue(6),
  },
  
  thumbInner: {
    width: RFValue(8),
    height: RFValue(8),
    borderRadius: RFValue(4),
    backgroundColor: "#fff",
  },

  modalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: RFValue(25),
  },
  modalButton: {
    flex: 1,
    borderRadius: RFValue(12),
    overflow: "hidden",
  },
  cancelButton: {
    backgroundColor: "#95a5a6",
    paddingVertical: RFValue(12),
    paddingHorizontal: 0,
  },
  cancelButtonText: {
    color: "#fff",
    fontSize: RFValue(14),
    fontWeight: "600",
    textAlign: "center",
  },

  sendButton: {
    borderRadius: RFValue(12),
    overflow: "hidden",
  },
  sendButtonGradient: {
    paddingVertical: RFValue(12),
    paddingHorizontal: RFValue(10),
    borderRadius: RFValue(12),
  },
  sendButtonText: {
    color: "#fff",
    fontSize: RFValue(14),
    fontWeight: "600",
    textAlign: "center",
  },

  // Navigation Confirmation Modal Styles
  navigationModalContainer: {
    width: width * 0.85,
    borderRadius: RFValue(20),
    overflow: "hidden",
    elevation: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: RFValue(12) },
    shadowOpacity: 0.4,
    shadowRadius: RFValue(15),
  },

  navigationModalContent: {
    padding: RFValue(30),
    alignItems: "center",
  },

  warningIconContainer: {
    marginBottom: RFValue(20),
    padding: RFValue(15),
    borderRadius: RFValue(50),
    backgroundColor: "rgba(255, 107, 107, 0.1)",
  },

  navigationModalTitle: {
    fontSize: RFValue(18),
    fontFamily: "fredoka",
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: RFValue(15),
    textAlign: "center",
  },

  navigationModalMessage: {
    fontSize: RFValue(14),
    color: "#555",
    textAlign: "center",
    marginBottom: RFValue(25),
    lineHeight: RFValue(20),
    fontWeight: "400",
  },

  navigationModalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: RFValue(15),
  },

  navigationModalButton: {
    flex: 1,
    borderRadius: RFValue(12),
    overflow: "hidden",
  },

  navigationNoButton: {
    backgroundColor: "#95a5a6",
    paddingVertical: RFValue(14),
    paddingHorizontal: 0,
  },

  navigationNoButtonText: {
    color: "#fff",
    fontSize: RFValue(14),
    fontWeight: "600",
    textAlign: "center",
  },

  navigationYesButton: {
    borderRadius: RFValue(12),
    overflow: "hidden",
  },

  navigationYesButtonGradient: {
    paddingVertical: RFValue(14),
    paddingHorizontal: RFValue(10),
    borderRadius: RFValue(12),
  },

  navigationYesButtonText: {
    color: "#fff",
    fontSize: RFValue(14),
    fontWeight: "600",
    textAlign: "center",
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
    paddingHorizontal: RFValue(10),
    paddingVertical: RFValue(15),
    marginHorizontal: RFValue(10),
    marginBottom: RFValue(10),
  },
  navButton: {
    alignItems: "center",
  },
  devButton: {
    position: "absolute",
    top: RFValue(50),
    right: RFValue(20),
    width: RFValue(50),
    height: RFValue(50),
    backgroundColor: "transparent"
  },
});

export default HomePage;