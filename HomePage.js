// import React, { useRef, useState, useEffect, useCallback } from "react";
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Animated,
//   Dimensions,
//   Platform,
//   Image,
//   Modal,
// } from "react-native";
// import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
// import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
// import { LuckiestGuy_400Regular } from "@expo-google-fonts/luckiest-guy";
// import { FredokaOne_400Regular } from "@expo-google-fonts/fredoka-one";
// import { Bangers_400Regular } from "@expo-google-fonts/bangers";
// //import * as SplashScreen from "expo-splash-screen";
// import { FontAwesome5, Ionicons } from "@expo/vector-icons";
// import { LinearGradient } from "expo-linear-gradient";
// import { useNavigation, useRoute } from "@react-navigation/native";
// import { Audio } from "expo-av";
// import * as FileSystem from "expo-file-system";
// import { theme, globalStyles } from "./GlobalStyles";
// import * as Device from "expo-device";

// //SplashScreen.preventAutoHideAsync();

// // Logger utility for consistent and informative logging
// const Logger = {
//   info: (component, message, data) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][${component}] 🔵 INFO:`;

//     if (data) {
//       console.log(`${prefix} ${message}`, data);
//     } else {
//       console.log(`${prefix} ${message}`);
//     }
//   },

//   warn: (component, message, data) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][${component}] 🟠 WARNING:`;

//     if (data) {
//       console.warn(`${prefix} ${message}`, data);
//     } else {
//       console.warn(`${prefix} ${message}`);
//     }
//   },

//   error: (component, message, error) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][${component}] 🔴 ERROR:`;

//     if (error && error.response) {
//       console.error(`${prefix} ${message} - Status: ${error.response.status}`);
//       console.error(`Response data:`, error.response.data);
//     } else if (error) {
//       console.error(`${prefix} ${message}`, error);
//     } else {
//       console.error(`${prefix} ${message}`);
//     }
//   },

//   debug: (component, message, data) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][${component}] 🟢 DEBUG:`;

//     if (data) {
//       console.log(`${prefix} ${message}`, data);
//     } else {
//       console.log(`${prefix} ${message}`);
//     }
//   },

//   audio: (action, details) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][AUDIO] 🎙️ ${action}:`;

//     console.log(`${prefix}`, details || "");
//   },

//   timer: (action, timeData) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][TIMER] ⏱️ ${action}:`;

//     console.log(`${prefix}`, timeData || "");
//   },

//   animation: (action, details) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][ANIMATION] 🎬 ${action}:`;

//     console.log(`${prefix}`, details || "");
//   },

//   navigation: (action, route, params) => {
//     const timestamp = new Date().toISOString();
//     const prefix = `[${timestamp}][NAVIGATION] 🧭 ${action}:`;

//     console.log(`${prefix} ${route}`, params || "");
//   },
// };

// const { width, height } = Dimensions.get("window");
// const COMPONENT = "HomePage";

// const HomePage = () => {
//   Logger.info(COMPONENT, "Component initialized");
//   const navigation = useNavigation();
//   const route = useRoute();
//   const userId = route.params?.userId;
//   Logger.debug(COMPONENT, "Route params received", { userId });

//   const [fontsLoaded] = useFonts({
//     Knewave: Knewave_400Regular,
//     KolkerBrush: KolkerBrush_400Regular,
//     lucky: LuckiestGuy_400Regular,
//     fredoka: FredokaOne_400Regular,
//     bangers: Bangers_400Regular,
//   });
//   Logger.debug(COMPONENT, "Fonts loading status", { fontsLoaded });
//   const [isAppReady, setIsAppReady] = useState(false);

//   const [isRecording, setIsRecording] = useState(false);
//   const [recording, setRecording] = useState(null);
//   const [audioUri, setAudioUri] = useState(null);
//   const [recordingStartTime, setRecordingStartTime] = useState(null);
//   const [hasPermission, setHasPermission] = useState(false);
//   const [isPreparingRecording, setIsPreparingRecording] = useState(false);
//   const [isStoppingRecording, setIsStoppingRecording] = useState(false);

//   // Confirmation Modal State
//   const [showConfirmationModal, setShowConfirmationModal] = useState(false);
//   const [recordingResult, setRecordingResult] = useState(null);

//   // Recording countdown timer state (separate from recording timer)
//   const [timeLeft, setTimeLeft] = useState(299); // 4:59 in seconds
//   const [timerMessage, setTimerMessage] = useState("");
//   const [isWarning, setIsWarning] = useState(false);
//   const recordingPulseAnim = useRef(new Animated.Value(1)).current;
//   const timerInterval = useRef(null);

//   // Countdown state (separate from recording timer)
//   const [countdown, setCountdown] = useState(null); // null = no countdown
//   const countdownPulseAnim = useRef(new Animated.Value(1)).current;

//   // Simplified animation refs - only need scale for pop in/out
//   const micScale = useRef(new Animated.Value(1)).current;

//   // Cross-platform recording options
//   const RECORDING_OPTIONS = {
//     android: {
//       extension: ".m4a",
//       outputFormat: Audio.RECORDING_OPTION_ANDROID_OUTPUT_FORMAT_MPEG_4,
//       audioEncoder: Audio.RECORDING_OPTION_ANDROID_AUDIO_ENCODER_AAC,
//       sampleRate: 44100,
//       numberOfChannels: 2,
//       bitRate: 128000,
//     },
//     ios: {
//       extension: ".m4a",
//       outputFormat: Audio.RECORDING_OPTION_IOS_OUTPUT_FORMAT_MPEG4AAC,
//       audioQuality: Audio.RECORDING_OPTION_IOS_AUDIO_QUALITY_MEDIUM,
//       sampleRate: 44100,
//       numberOfChannels: 2,
//       bitRate: 128000,
//       linearPCMBitDepth: 16,
//       linearPCMIsBigEndian: false,
//       linearPCMIsFloat: false,
//     },
//   };
//   Logger.debug(COMPONENT, "Recording options initialized", {
//     platform: Platform.OS,
//     options: RECORDING_OPTIONS[Platform.OS],
//   });

//   // Synchronized animation for both mic and timer
//   const startSynchronizedPulseAnimation = () => {
//     Logger.animation(
//       "startSynchronizedPulseAnimation",
//       "Starting synchronized pulse animation for mic and timer"
//     );

//     const pulseAnimation = Animated.loop(
//       Animated.sequence([
//         Animated.timing(recordingPulseAnim, {
//           toValue: 1.1,
//           duration: 800,
//           useNativeDriver: true,
//         }),
//         Animated.timing(recordingPulseAnim, {
//           toValue: 1,
//           duration: 800,
//           useNativeDriver: true,
//         }),
//       ])
//     );

//     const micAnimation = Animated.loop(
//       Animated.sequence([
//         Animated.timing(micScale, {
//           toValue: 1.1,
//           duration: 800,
//           useNativeDriver: true,
//         }),
//         Animated.timing(micScale, {
//           toValue: 1,
//           duration: 800,
//           useNativeDriver: true,
//         }),
//       ])
//     );

//     pulseAnimation.start();
//     micAnimation.start();
//   };

//   // Countdown pulse animation (separate from recording timer)
//   const startCountdownPulseAnimation = () => {
//     Logger.animation(
//       "startCountdownPulseAnimation",
//       "Starting countdown pulse animation"
//     );
//     Animated.loop(
//       Animated.sequence([
//         Animated.timing(countdownPulseAnim, {
//           toValue: 1.2,
//           duration: 500,
//           useNativeDriver: true,
//         }),
//         Animated.timing(countdownPulseAnim, {
//           toValue: 1,
//           duration: 500,
//           useNativeDriver: true,
//         }),
//       ])
//     ).start();
//   };

//   // Recording timer management (separate from countdown)
//   useEffect(() => {
//     Logger.timer("Recording timer management", {
//       isRecording,
//       timeLeft: timeLeft,
//     });

//     if (isRecording) {
//       // Start synchronized animation for both mic and timer
//       startSynchronizedPulseAnimation();

//       // Reset recording timer state
//       setTimeLeft(299); // 4:59
//       setTimerMessage("");
//       setIsWarning(false);
//       Logger.timer("Recording timer reset", { newValue: "4:59" });

//       // Start recording countdown
//       timerInterval.current = setInterval(() => {
//         setTimeLeft((prevTime) => {
//           if (prevTime <= 0) {
//             Logger.timer("Recording timer reached zero", {
//               action: "clearing interval",
//             });
//             clearInterval(timerInterval.current);
//             return 0;
//           }
//           return prevTime - 1;
//         });
//       }, 1000);
//       Logger.timer("Recording timer countdown started", {
//         interval: "1 second",
//       });
//     } else {
//       // Clean up recording timer
//       Logger.timer("Cleaning up recording timer", { isRecording });
//       clearInterval(timerInterval.current);
//       recordingPulseAnim.setValue(1);
//     }

//     return () => {
//       Logger.timer("Recording timer useEffect cleanup", {
//         timerInterval: timerInterval.current ? "active" : "inactive",
//       });
//       clearInterval(timerInterval.current);
//     };
//   }, [isRecording]);

//   // Handle minute transitions and warning messages for recording timer
//   useEffect(() => {
//     // Calculate minutes and seconds
//     const minutes = Math.floor(timeLeft / 60);
//     const seconds = timeLeft % 60;

//     // Check for minute transitions to show messages
//     if (seconds === 59 && minutes < 4) {
//       Logger.timer("Minute transition", {
//         message: `${minutes + 1} minutes left`,
//       });
//       setTimerMessage(`You have ${minutes + 1} minutes left`);
//       setTimeout(() => {
//         Logger.timer("Clearing timer message", { after: "3 seconds" });
//         setTimerMessage("");
//       }, 3000); // Clear message after 3 seconds
//     }

//     // Special case for 1 minute left
//     if (minutes === 1 && seconds === 1) {
//       Logger.timer("Warning: one minute left", { isWarning: true });
//       setTimerMessage("Hurry up! You have only one minute left");
//       setIsWarning(true);
//     }

//     // When timer hits zero
//     if (timeLeft === 0) {
//       Logger.timer("Recording timer complete", { message: "Time is up!" });
//       setTimerMessage("Time is up!");
//       setIsWarning(true);
//     }
//   }, [timeLeft]);

//   // Request permissions on component mount
//   // useEffect(() => {
//   //   Logger.info(COMPONENT, "Component mount - requesting permissions");
//   //   const requestPermissions = async () => {
//   //     try {
//   //       Logger.debug(COMPONENT, "Requesting audio recording permissions");
//   //       const { status } = await Audio.requestPermissionsAsync();
//   //       Logger.debug(COMPONENT, "Permission request result", { status });

//   //       setHasPermission(status === "granted");

//   //       if (status !== "granted") {
//   //         Logger.warn(COMPONENT, "Permission denied for microphone access");
//   //         alert("Permission to access microphone is required!");
//   //       } else {
//   //         Logger.info(COMPONENT, "Microphone permission granted");
//   //       }
//   //     } catch (error) {
//   //       Logger.error(COMPONENT, "Error requesting permissions", error);
//   //     }
//   //   };

//   //   requestPermissions();

//   //   // Clean up any existing recordings when component mounts
//   //   return () => {
//   //     Logger.info(COMPONENT, "Component mount useEffect cleanup");
//   //     cleanupRecording();
//   //   };
//   // }, []);
//   // Initialize app - request permissions and setup
//   useEffect(() => {
//     Logger.info(COMPONENT, "Component mount - starting app initialization");

//     const initializeApp = async () => {
//       try {
//         // Wait for fonts to load first
//         if (!fontsLoaded) {
//           Logger.debug(COMPONENT, "Waiting for fonts to load");
//           return;
//         }

//         Logger.debug(COMPONENT, "Fonts loaded, requesting permissions");
//         Logger.debug(COMPONENT, "Requesting audio recording permissions");
//         const { status } = await Audio.requestPermissionsAsync();
//         Logger.debug(COMPONENT, "Permission request result", { status });

//         setHasPermission(status === "granted");

//         if (status !== "granted") {
//           Logger.warn(COMPONENT, "Permission denied for microphone access");
//           alert("Permission to access microphone is required!");
//         } else {
//           Logger.info(COMPONENT, "Microphone permission granted");
//         }

//         // // Mark app as ready and hide splash screen
//         // Logger.info(
//         //   COMPONENT,
//         //   "All initialization complete, hiding splash screen"
//         // );
//         // setIsAppReady(true);

//         // Small delay to ensure smooth transition
//         // setTimeout(async () => {
//         //   await SplashScreen.hideAsync();
//         //   Logger.info(COMPONENT, "Splash screen hidden successfully");
//         // }, 100);
//       } catch (error) {
//         Logger.error(COMPONENT, "Error during app initialization", error);
//         // Even on error, hide splash screen and show app
//         setIsAppReady(true);
//         // try {
//         //   await SplashScreen.hideAsync();
//         // } catch (splashError) {
//         //   Logger.error(COMPONENT, "Error hiding splash screen", splashError);
//         // }
//       }
//     };

//     // Only initialize when fonts are loaded
//     if (fontsLoaded) {
//       initializeApp();
//     }
//   }, [fontsLoaded]); // Add fontsLoaded as dependency

//   // Create standardized directory for storing recordings across platforms
//   useEffect(() => {
//     Logger.info(COMPONENT, "Setting up recordings directory");
//     const setupRecordingsDirectory = async () => {
//       try {
//         const dirInfo = await FileSystem.getInfoAsync(
//           FileSystem.documentDirectory + "recordings/"
//         );
//         Logger.debug(COMPONENT, "Recordings directory info", dirInfo);

//         if (!dirInfo.exists) {
//           Logger.debug(
//             COMPONENT,
//             "Recordings directory doesn't exist, creating it"
//           );
//           await FileSystem.makeDirectoryAsync(
//             FileSystem.documentDirectory + "recordings/",
//             {
//               intermediates: true,
//             }
//           );
//           Logger.info(COMPONENT, "Created recordings directory successfully");
//         } else {
//           Logger.debug(COMPONENT, "Recordings directory already exists");
//         }
//       } catch (error) {
//         Logger.error(COMPONENT, "Error setting up recordings directory", error);
//       }
//     };

//     setupRecordingsDirectory();
//   }, []);

//   // Function to safely check recording status
//   const isRecordingActive = async (rec) => {
//     if (!rec) {
//       Logger.debug(
//         COMPONENT,
//         "isRecordingActive: No recording object provided"
//       );
//       return false;
//     }

//     try {
//       const status = await rec.getStatusAsync();
//       Logger.debug(COMPONENT, "Recording status check", status);
//       return status && status.isRecording && status.canRecord;
//     } catch (error) {
//       Logger.error(COMPONENT, "Error checking recording status", error);
//       return false;
//     }
//   };

//   // Safe cleanup recording function
//   const cleanupRecording = async () => {
//     try {
//       Logger.debug(COMPONENT, "Cleaning up recording");
//       if (recording) {
//         // First check if the recording object is valid
//         Logger.debug(COMPONENT, "Recording object exists, checking status");
//         const status = await recording.getStatusAsync().catch(() => {
//           Logger.warn(COMPONENT, "Failed to get recording status");
//           return null;
//         });

//         // Only try to stop if we got a valid status and it's recording
//         if (status && status.isRecording) {
//           Logger.audio("Stopping active recording during cleanup", {
//             wasRecording: true,
//           });
//           await recording.stopAndUnloadAsync();
//           Logger.audio("Recording stopped and unloaded", { success: true });
//         } else {
//           Logger.debug(COMPONENT, "Recording not active, no need to stop");
//         }
//         Logger.debug(COMPONENT, "Setting recording state to null");
//         setRecording(null);
//       } else {
//         Logger.debug(COMPONENT, "No recording to clean up");
//       }
//     } catch (error) {
//       Logger.error(COMPONENT, "Safe recording cleanup error", error);
//       setRecording(null);
//     }
//   };

//   // Function to delete recording file
//   const deleteRecording = async (filePath) => {
//     try {
//       Logger.debug(COMPONENT, "Deleting recording file", { filePath });

//       if (!filePath) {
//         Logger.warn(COMPONENT, "No file path provided for deletion");
//         return;
//       }

//       // Check if file exists
//       const fileInfo = await FileSystem.getInfoAsync(filePath);
//       if (fileInfo.exists) {
//         await FileSystem.deleteAsync(filePath);
//         Logger.info(COMPONENT, "Recording file deleted successfully", {
//           filePath,
//         });

//         // Also delete metadata file if it exists
//         const timestamp = filePath.match(/recording_(\d+)_/)?.[1];
//         if (timestamp) {
//           const metadataPath =
//             FileSystem.documentDirectory +
//             "recordings/" +
//             `metadata_${timestamp}.json`;

//           const metadataInfo = await FileSystem.getInfoAsync(metadataPath);
//           if (metadataInfo.exists) {
//             await FileSystem.deleteAsync(metadataPath);
//             Logger.info(COMPONENT, "Metadata file deleted successfully", {
//               metadataPath,
//             });
//           }
//         }
//       } else {
//         Logger.warn(COMPONENT, "File does not exist, cannot delete", {
//           filePath,
//         });
//       }
//     } catch (error) {
//       Logger.error(COMPONENT, "Error deleting recording file", error);
//     }
//   };

//   // Function to format recording duration
//   const formatDuration = (startTime) => {
//     if (!startTime) {
//       Logger.debug(COMPONENT, "formatDuration: No start time provided");
//       return "0:00";
//     }

//     const durationMs = new Date() - startTime;
//     const seconds = Math.floor(durationMs / 1000);
//     const minutes = Math.floor(seconds / 60);
//     const remainingSeconds = seconds % 60;

//     const formattedTime = `${minutes}:${remainingSeconds
//       .toString()
//       .padStart(2, "0")}`;
//     Logger.debug(COMPONENT, "Formatted recording duration", {
//       formattedTime,
//       durationMs,
//       seconds,
//       minutes,
//       remainingSeconds,
//     });
//     return formattedTime;
//   };

//   // Setup audio recording with standardized file management and improved error handling
//   async function startRecording() {
//     Logger.audio("startRecording", "Function called");
//     try {
//       if (!hasPermission) {
//         Logger.warn(COMPONENT, "No permission to record audio");
//         return;
//       }

//       if (isPreparingRecording || isStoppingRecording) {
//         Logger.warn(COMPONENT, "Recording operation already in progress", {
//           isPreparingRecording,
//           isStoppingRecording,
//         });
//         return;
//       }

//       Logger.debug(COMPONENT, "Setting isPreparingRecording to true");
//       setIsPreparingRecording(true);

//       // Clean up any existing recording first
//       Logger.debug(COMPONENT, "Cleaning up any existing recording");
//       await cleanupRecording();

//       if (__DEV__) {
//         Logger.debug(COMPONENT, "Adding development mode safety delay", {
//           delay: "300ms",
//         });
//         await new Promise((resolve) => setTimeout(resolve, 300));
//       }

//       // Ensure we release and re-acquire audio mode
//       Logger.audio("Setting audio mode", {
//         allowsRecordingIOS: true,
//         playsInSilentModeIOS: true,
//         playThroughEarpieceAndroid: false,
//         staysActiveInBackground: true,
//       });

//       await Audio.setAudioModeAsync({
//         allowsRecordingIOS: true,
//         playsInSilentModeIOS: true,
//         playThroughEarpieceAndroid: false,
//         staysActiveInBackground: true,
//       });
//       Logger.audio("Audio mode set successfully", { success: true });

//       // Create recording object with cross-platform options
//       Logger.audio("Creating new recording object", { platform: Platform.OS });
//       const newRecording = new Audio.Recording();
//       Logger.audio("New recording object created", { object: "initialized" });

//       try {
//         const deviceInfo =
//           Platform.OS === "ios"
//             ? {
//                 brand: "Apple",
//                 model:
//                   Device.modelName ||
//                   Platform.constants?.deviceName ||
//                   "iOS Device",
//                 version: Platform.Version,
//                 systemVersion:
//                   Device.osVersion || Platform.constants?.systemVersion,
//               }
//             : {
//                 brand:
//                   Device.manufacturer || Platform.constants?.Brand || "Unknown",
//                 model:
//                   Device.modelName || Platform.constants?.Model || "Unknown",
//                 version: Platform.Version,
//                 systemVersion: Device.osVersion,
//               };

//         Logger.audio("Preparing to record", {
//           platform: Platform.OS,
//           options: RECORDING_OPTIONS[Platform.OS],
//           deviceInfo,
//         });

//         await newRecording.prepareToRecordAsync(RECORDING_OPTIONS);
//         Logger.audio("Recording prepared", { status: "ready" });

//         Logger.audio("Starting recording", { action: "start" });
//         await newRecording.startAsync();
//         Logger.audio("Recording started successfully", { status: "recording" });

//         // Set recording start time
//         const now = new Date();
//         Logger.debug(COMPONENT, "Setting recording start time", {
//           time: now.toISOString(),
//         });
//         setRecordingStartTime(now);

//         Logger.debug(COMPONENT, "Updating recording state", {
//           isRecording: true,
//           hasRecordingObject: true,
//         });
//         setRecording(newRecording);
//         setIsRecording(true);
//         Logger.info(COMPONENT, "Recording successfully started", {
//           platform: Platform.OS,
//           time: now.toISOString(),
//         });
//       } catch (prepareError) {
//         Logger.error(COMPONENT, "Error preparing recording", prepareError);

//         // Additional cleanup if preparation fails
//         Logger.debug(COMPONENT, "Attempting cleanup after failed preparation");
//         try {
//           if (newRecording) {
//             Logger.debug(COMPONENT, "Checking new recording status");
//             const status = await newRecording.getStatusAsync();
//             Logger.debug(COMPONENT, "New recording status", status);
//             if (status.canRecord) {
//               Logger.audio("Stopping recording after preparation failure", {
//                 cleanup: true,
//               });
//               await newRecording.stopAndUnloadAsync();
//               Logger.audio("Recording stopped successfully", {
//                 cleanup: "complete",
//               });
//             }
//           }
//         } catch (cleanupError) {
//           Logger.error(
//             COMPONENT,
//             "Cleanup after failed preparation",
//             cleanupError
//           );
//         }

//         throw prepareError;
//       }
//     } catch (err) {
//       Logger.error(COMPONENT, "Failed to start recording", err);
//       alert(`Recording error: ${err.message}`);
//       // Reset state on error
//       Logger.debug(COMPONENT, "Resetting state after recording error");
//       setIsRecording(false);
//       resetMicAnimations();
//     } finally {
//       Logger.debug(COMPONENT, "Setting isPreparingRecording to false");
//       setIsPreparingRecording(false);
//     }
//   }

//   async function stopRecording() {
//     Logger.audio("stopRecording", "Function called");
//     try {
//       if (!recording || isStoppingRecording) {
//         Logger.warn(COMPONENT, "No recording to stop or already stopping", {
//           hasRecording: !!recording,
//           isStoppingRecording,
//         });
//         return null;
//       }

//       Logger.debug(COMPONENT, "Setting isStoppingRecording to true");
//       setIsStoppingRecording(true);
//       Logger.audio("Stopping recording", { action: "stop" });

//       // Check if recording is active
//       Logger.audio("Checking if recording is active", { verifying: true });
//       const isActive = await isRecordingActive(recording);
//       Logger.audio("Recording active status", { isActive });

//       if (!isActive) {
//         Logger.warn(
//           COMPONENT,
//           "Recording is not active, skipping stop procedure"
//         );
//         setRecording(null);
//         setIsRecording(false);
//         setIsStoppingRecording(false);
//         return null;
//       }

//       // Calculate duration
//       Logger.debug(COMPONENT, "Calculating recording duration");
//       const duration = formatDuration(recordingStartTime);
//       Logger.debug(COMPONENT, "Recording duration calculated", { duration });

//       // Stop recording safely
//       Logger.debug(COMPONENT, "Storing reference to current recording");
//       const currentRecording = recording;
//       Logger.debug(COMPONENT, "Clearing recording state reference");
//       setRecording(null); // Clear reference before async operation

//       Logger.audio("Stopping and unloading recording", { inProgress: true });
//       await currentRecording.stopAndUnloadAsync();
//       Logger.audio("Recording stopped successfully", { status: "stopped" });

//       Logger.audio("Getting recording URI", { retrieving: true });
//       const originalUri = currentRecording.getURI();
//       Logger.audio("Original URI retrieved", { originalUri });

//       if (!originalUri) {
//         Logger.error(COMPONENT, "No URI available from recording", {
//           originalUri,
//         });
//         setIsRecording(false);
//         setIsStoppingRecording(false);
//         return null;
//       }

//       Logger.audio("Recording stopped successfully", { originalUri });

//       // Create standardized filename with metadata
//       const timestamp = new Date().getTime();
//       const platform = Platform.OS;
//       const fileExtension = RECORDING_OPTIONS[platform].extension || ".m4a";
//       const fileName = `recording_${timestamp}_${platform}${fileExtension}`;
//       const standardizedPath =
//         FileSystem.documentDirectory + "recordings/" + fileName;

//       Logger.debug(COMPONENT, "Generated standardized file path", {
//         standardizedPath,
//       });

//       // Move the recording to our standardized location
//       Logger.debug(COMPONENT, "Moving recording to standardized location", {
//         from: originalUri,
//         to: standardizedPath,
//       });

//       await FileSystem.moveAsync({
//         from: originalUri,
//         to: standardizedPath,
//       });

//       Logger.audio("Recording saved", { standardizedPath });

//       // Create metadata for the recording
//       Logger.debug(COMPONENT, "Creating recording metadata");
//       const metadata = {
//         platform: platform,
//         timestamp: timestamp,
//         duration: duration,
//         originalFormat: fileExtension,
//         path: standardizedPath,
//       };
//       Logger.debug(COMPONENT, "Metadata created", metadata);

//       // Save metadata alongside recording
//       const metadataPath =
//         FileSystem.documentDirectory +
//         "recordings/" +
//         `metadata_${timestamp}.json`;
//       Logger.debug(COMPONENT, "Saving metadata to", { metadataPath });
//       await FileSystem.writeAsStringAsync(
//         metadataPath,
//         JSON.stringify(metadata)
//       );

//       Logger.debug(COMPONENT, "Metadata saved successfully");

//       Logger.debug(COMPONENT, "Updating audioUri state", { standardizedPath });
//       setAudioUri(standardizedPath);
//       Logger.debug(COMPONENT, "Setting isRecording to false");
//       setIsRecording(false);

//       // Reset recording start time
//       Logger.debug(COMPONENT, "Resetting recording start time");
//       setRecordingStartTime(null);

//       Logger.audio("Stop recording complete", {
//         success: true,
//         path: standardizedPath,
//         duration,
//         metadata,
//       });
//       return { path: standardizedPath, duration, metadata };
//     } catch (err) {
//       Logger.error(COMPONENT, "Failed to stop recording", err);
//       // Reset state on error
//       Logger.debug(COMPONENT, "Resetting state after stop recording error");
//       setIsRecording(false);
//       setRecording(null);
//       return null;
//     } finally {
//       Logger.debug(COMPONENT, "Setting isStoppingRecording to false");
//       setIsStoppingRecording(false);
//     }
//   }

//   const startListening = async () => {
//     Logger.info(COMPONENT, "startListening called");
//     // Prevent multiple calls when already processing
//     if (isPreparingRecording || isStoppingRecording) {
//       Logger.warn(COMPONENT, "Recording operation in progress");
//       return;
//     }

//     try {
//       // Start recording audio
//       Logger.audio("Start listening", "Starting audio recording");
//       await startRecording();
//     } catch (error) {
//       Logger.error(COMPONENT, "Error in startListening", error);
//       resetMicAnimations();
//     }
//   };

//   const stopListening = async () => {
//     Logger.info(COMPONENT, "stopListening called");
//     // Prevent multiple calls when already processing
//     if (isStoppingRecording) {
//       Logger.warn(COMPONENT, "Already stopping recording", {
//         isStoppingRecording,
//       });
//       return;
//     }

//     try {
//       // Stop recording audio and get results
//       Logger.audio(
//         "Stop listening",
//         "Stopping recording and waiting for results"
//       );
//       const result = await stopRecording();
//       Logger.audio("Recording stopped with result", { success: !!result });

//       Logger.debug(COMPONENT, "Resetting mic animations");
//       resetMicAnimations();

//       // Show confirmation modal if we have a valid result
//       if (result) {
//         Logger.info(COMPONENT, "Showing confirmation modal");
//         setRecordingResult(result);
//         setShowConfirmationModal(true);
//       } else {
//         Logger.warn(COMPONENT, "No valid recording result, not showing modal");
//       }
//     } catch (error) {
//       Logger.error(COMPONENT, "Error in stopListening", error);
//       resetMicAnimations();
//     }
//   };

//   const resetMicAnimations = () => {
//     Logger.animation("resetMicAnimations", "Function called");

//     // Reset mic scale
//     Logger.animation("Mic scale", "Resetting to 1");
//     Animated.timing(micScale, {
//       toValue: 1,
//       duration: 300,
//       useNativeDriver: true,
//     }).start();
//   };

//   // Handle Send button in confirmation modal
//   const handleSendRecording = () => {
//     Logger.info(COMPONENT, "Send button pressed in confirmation modal");

//     if (recordingResult) {
//       Logger.navigation("Navigate", "ChatBox", {
//         path: recordingResult.path,
//         duration: recordingResult.duration,
//       });

//       navigateToConfidantChat(
//         recordingResult.path,
//         recordingResult.duration,
//         recordingResult.metadata
//       );
//     }

//     // Close modal and reset
//     setShowConfirmationModal(false);
//     setRecordingResult(null);
//   };

//   // Handle Cancel button in confirmation modal
//   const handleCancelRecording = async () => {
//     Logger.info(COMPONENT, "Cancel button pressed in confirmation modal");

//     if (recordingResult) {
//       // Delete the recording file
//       await deleteRecording(recordingResult.path);
//       Logger.info(COMPONENT, "Recording cancelled and deleted");
//     }

//     // Close modal and reset
//     setShowConfirmationModal(false);
//     setRecordingResult(null);
//     setAudioUri(null);
//   };

//   const handleMicPress = async () => {
//     Logger.info(COMPONENT, "Mic button pressed");

//     // Prevent rapid toggle and overlapping operations
//     if (isPreparingRecording || isStoppingRecording || countdown !== null) {
//       Logger.warn(COMPONENT, "Recording operation in progress", {
//         isPreparingRecording,
//         isStoppingRecording,
//         countdown,
//       });
//       return;
//     }

//     Logger.debug(COMPONENT, "Mic pressed, current state", { isRecording });

//     if (isRecording) {
//       Logger.debug(COMPONENT, "Currently recording, will stop");
//       await stopListening();
//     } else {
//       Logger.debug(COMPONENT, "Not recording, will start countdown first");

//       // Start countdown animation
//       startCountdownPulseAnimation();

//       let countdownTime = 3; // seconds
//       setCountdown(countdownTime);

//       const interval = setInterval(() => {
//         countdownTime -= 1;

//         if (countdownTime <= 0) {
//           clearInterval(interval);
//           setCountdown(null);
//           countdownPulseAnim.setValue(1); // Reset countdown animation

//           // Start recording
//           (async () => {
//             try {
//               await startListening();
//             } catch (err) {
//               console.error("Error starting recording:", err);
//             }
//           })();
//         } else {
//           setCountdown(countdownTime);
//         }
//       }, 1000);
//     }
//   };

//   const navigateToConfidantChat = (audioUri, duration, metadata) => {
//     console.log("Navigating to ChatBox with:", {
//       audioUri,
//       duration,
//       timestamp: new Date().toLocaleTimeString(),
//       platform: Platform.OS,
//       metadata,
//     });

//     navigation.navigate("ChatBox", {
//       audioUri: audioUri,
//       audioDuration: duration,
//       timestamp: new Date().toLocaleTimeString(),
//       isNewRecording: true,
//       shouldForceReload: true,
//       recordingMetadata: metadata,
//     });
//   };

//   const isMounted = useRef(true);

//   // Clean up resources on component unmount with improved safety
//   useEffect(() => {
//     console.log("Component unmount useEffect setup");
//     return () => {
//       console.log("Component unmounting, cleaning up resources");
//       isMounted.current = false;
//       // Safely clean up recording
//       console.log("Final recording cleanup");
//       cleanupRecording().catch((err) =>
//         console.log("Final cleanup error (ignorable):", err)
//       );

//       if (__DEV__) {
//         console.log(
//           "Development mode detected, performing extra Audio cleanup"
//         );
//         if (Audio._cleanupForUnloadedRecorders) {
//           Audio._cleanupForUnloadedRecorders();
//           console.log("Extra Audio cleanup performed");
//         } else {
//           console.log("_cleanupForUnloadedRecorders not available");
//         }
//       }

//       // Reset all animation values
//       console.log("Resetting animation values on unmount");
//       micScale.setValue(1);

//       // Clear timer as well
//       console.log("Clearing timer interval on unmount");
//       clearInterval(timerInterval.current);
//       recordingPulseAnim.setValue(1);
//       countdownPulseAnim.setValue(1);
//       console.log("All cleanup complete");
//     };
//   }, []);

//   // //Return null while app is not ready - keep splash screen showing
//   // if (!fontsLoaded || !isAppReady) {
//   //   return null;
//   // }
//   // Return null while fonts are loading
//   if (!fontsLoaded) {
//     return null;
//   }
//   // Format time for recording timer display
//   const formatRecordingTime = () => {
//     const minutes = Math.floor(timeLeft / 60);
//     const seconds = timeLeft % 60;
//     const formatted = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
//     console.log("Formatted recording time:", formatted);
//     return formatted;
//   };

//   return (
//     <LinearGradient
//       colors={["#c4d4f1ff", "#ffff", "#ffff", "#ccccebff"]}
//       style={HomeStyles.container}
//       start={{ x: 0, y: 0 }}
//       end={{ x: 1, y: 1 }}
//     >
//       <Text style={HomeStyles.speakNow}>Say It Here</Text>

//       <View style={HomeStyles.mainContent}>
//         {/* Mic Container with PNG Image - stays centered */}
//         <Animated.View
//           style={[
//             HomeStyles.micContainer,
//             {
//               transform: [{ scale: micScale }],
//             },
//           ]}
//         >
//           <TouchableOpacity
//             onPress={handleMicPress}
//             activeOpacity={0.7}
//             style={HomeStyles.micTouchableArea}
//             disabled={isPreparingRecording || isStoppingRecording}
//           >
//             <Image
//               source={require("./assets/homepage.png")}
//               style={HomeStyles.micImage}
//               resizeMode="contain"
//             />
//           </TouchableOpacity>
//         </Animated.View>

//         {/* Tap prompts - positioned below the mic */}
//         <View style={HomeStyles.promptContainer}>
//           {!isRecording && countdown === null && (
//             <Text style={HomeStyles.tapToRecordText}>Tap on mic to start</Text>
//           )}
//           {isRecording && (
//             <Text style={HomeStyles.tapToStopText}>
//               Tap the Mic again to stop
//             </Text>
//           )}
//         </View>
//       </View>

//       {/* Countdown Timer - Only visible during countdown */}
//       {countdown !== null && (
//         <View style={HomeStyles.timerSection}>
//           <Animated.View
//             style={[
//               HomeStyles.timerContainer,
//               { transform: [{ scale: countdownPulseAnim }] },
//             ]}
//           >
//             <LinearGradient
//               colors={["#FF6B6B", "#4ECDC4"]}
//               style={HomeStyles.timerGradient}
//               start={{ x: 0, y: 0 }}
//               end={{ x: 1, y: 1 }}
//             >
//               <Text style={HomeStyles.countdownText}>
//                 Recording starts in {countdown}...
//               </Text>
//             </LinearGradient>
//           </Animated.View>
//         </View>
//       )}

//       {/* Recording Timer - Only visible during recording */}
//       {isRecording && (
//         <View style={HomeStyles.timerSection}>
//           <Animated.View
//             style={[
//               HomeStyles.timerContainer,
//               { transform: [{ scale: recordingPulseAnim }] },
//             ]}
//           >
//             <LinearGradient
//               colors={
//                 isWarning ? ["#FDCB82", "#F7A1C4"] : ["#e6c5ccff", "#cceeecff"]
//               }
//               style={HomeStyles.timerGradient}
//               start={{ x: 0, y: 0 }}
//               end={{ x: 1, y: 1 }}
//             >
//               <Text
//                 style={[
//                   HomeStyles.timerText,
//                   isWarning && HomeStyles.warningText,
//                 ]}
//               >
//                 {formatRecordingTime()}
//               </Text>
//             </LinearGradient>
//           </Animated.View>

//           {timerMessage.length > 0 && (
//             <View style={HomeStyles.messageContainer}>
//               <Text
//                 style={[
//                   HomeStyles.messageText,
//                   isWarning && HomeStyles.warningMessage,
//                 ]}
//               >
//                 {timerMessage}
//               </Text>
//             </View>
//           )}
//         </View>
//       )}

//       {/* Confirmation Modal */}
//       <Modal
//         animationType="fade"
//         transparent={true}
//         visible={showConfirmationModal}
//         onRequestClose={() => setShowConfirmationModal(false)}
//       >
//         <View style={HomeStyles.modalOverlay}>
//           <View style={HomeStyles.modalContainer}>
//             <LinearGradient
//               colors={["#f0f8ff", "#e6f3ff"]}
//               style={HomeStyles.modalContent}
//               start={{ x: 0, y: 0 }}
//               end={{ x: 1, y: 1 }}
//             >
//               <Text style={HomeStyles.modalTitle}>Recording Complete!</Text>
//               <Text style={HomeStyles.modalMessage}>
//                 Do you want to send this recording or cancel it?
//               </Text>

//               <View style={HomeStyles.modalButtonContainer}>
//                 <TouchableOpacity
//                   style={[HomeStyles.modalButton, HomeStyles.cancelButton]}
//                   onPress={handleCancelRecording}
//                   activeOpacity={0.8}
//                 >
//                   <Text style={HomeStyles.cancelButtonText}>Cancel</Text>
//                 </TouchableOpacity>

//                 <TouchableOpacity
//                   style={[HomeStyles.modalButton, HomeStyles.sendButton]}
//                   onPress={handleSendRecording}
//                   activeOpacity={0.8}
//                 >
//                   <LinearGradient
//                     colors={["#4CAF50", "#45a049"]}
//                     style={HomeStyles.sendButtonGradient}
//                     start={{ x: 0, y: 0 }}
//                     end={{ x: 1, y: 1 }}
//                   >
//                     <Text style={HomeStyles.sendButtonText}>Send</Text>
//                   </LinearGradient>
//                 </TouchableOpacity>
//               </View>
//             </LinearGradient>
//           </View>
//         </View>
//       </Modal>

//       {__DEV__ && (
//         <TouchableOpacity
//           style={HomeStyles.devButton}
//           onPress={async () => {
//             await cleanupRecording();
//             await Audio._cleanupForUnloadedRecorders?.();
//             alert("Audio system reset");
//           }}
//         >
//           <Text></Text>
//         </TouchableOpacity>
//       )}

//       {/* Navbar */}
//       <View style={HomeStyles.navbar}>
//         <TouchableOpacity style={HomeStyles.navButton} activeOpacity={0.7}>
//           <FontAwesome5 name="home" size={48} color="#696969" />
//         </TouchableOpacity>

//         <TouchableOpacity
//           style={HomeStyles.chatButton}
//           activeOpacity={0.7}
//           onPress={() => navigation.navigate("ChatBox")}
//         >
//           <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
//         </TouchableOpacity>

//         <TouchableOpacity
//           style={HomeStyles.navButton}
//           activeOpacity={0.7}
//           onPress={() => navigation.navigate("Settings")}
//         >
//           <Ionicons name="settings" size={48} color="#696969" />
//         </TouchableOpacity>
//       </View>
//     </LinearGradient>
//   );
// };

// const HomeStyles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },
//   mainContent: {
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//     position: "relative",
//   },
//   micContainer: {
//     alignItems: "center",
//     justifyContent: "center",
//     backgroundColor: "transparent",
//     zIndex: 1,
//     position: "absolute",
//     paddingBottom: 100,
//   },
//   micTouchableArea: {
//     padding: 5, // Add some padding for better touch area
//   },
//   micImage: {
//     width: 120,
//     height: 150,
//   },
//   speakNow: {
//     fontSize: 50,
//     fontFamily: "fredoka",
//     letterSpacing: 2,
//     fontWeight: "bold", // Made bold as requested
//     color: "#191a1bff",
//     textAlign: "center",
//     marginTop: 150,
//     textShadowColor: "#373e40ff",
//     textShadowOffset: { width: 2, height: 1 },
//     textShadowRadius: 3,
//   },
//   promptContainer: {
//     position: "absolute",
//     bottom: -100, // Position below the mic
//     alignItems: "center",
//     width: "100%",
//   },
//   tapToRecordText: {
//     fontSize: 30,
//     color: "#333",
//     fontFamily: "fredoka",
//     textAlign: "center",
//     fontWeight: "500",
//     paddingBottom: 270,
//   },
//   tapToStopText: {
//     fontSize: 20,
//     color: "#eb5454ff",
//     fontFamily: "fredoka",
//     textAlign: "center",
//     fontWeight: "600",
//     paddingBottom: 270,
//   },
//   timerSection: {
//     alignItems: "center",
//     position: "absolute",
//     bottom: 190,
//     width: "100%",
//   },
//   timerContainer: {
//     borderRadius: 15,
//     overflow: "hidden",
//     elevation: 10,
//     shadowColor: "#000",
//     shadowOffset: { width: 2, height: 2 },
//     shadowOpacity: 0.3,
//     shadowRadius: 4,
//   },
//   timerGradient: {
//     paddingVertical: 10,
//     paddingHorizontal: 70,
//     borderRadius: 20,
//   },
//   timerText: {
//     fontSize: 36,
//     fontWeight: "bold",
//     color: "#332f55ff",
//     textShadowColor: "rgba(239, 228, 228, 0.89)",
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 1,
//   },
//   countdownText: {
//     fontSize: 18,
//     fontWeight: "600",
//     color: "#fff",
//     textAlign: "center",
//     paddingBottom: 0,
//   },
//   warningText: {
//     color: "#FFF",
//     textShadowColor: "rgba(0, 0, 0, 0.4)",
//   },
//   messageContainer: {
//     marginTop: 10,
//     paddingHorizontal: 20,
//     paddingVertical: 8,
//     borderRadius: 15,
//     backgroundColor: "rgba(255, 255, 255, 0.8)",
//   },
//   messageText: {
//     fontSize: 18,
//     fontWeight: "600",
//     color: "#4A6FA5",
//     textAlign: "center",
//   },
//   warningMessage: {
//     color: "#D32F2F",
//     fontWeight: "bold",
//   },
//   // Modal Styles
//   modalOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0, 0, 0, 0.5)",
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   modalContainer: {
//     width: width * 0.85,
//     borderRadius: 20,
//     overflow: "hidden",
//     elevation: 20,
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 10 },
//     shadowOpacity: 0.3,
//     shadowRadius: 10,
//   },
//   modalContent: {
//     padding: 30,
//     alignItems: "center",
//   },
//   modalTitle: {
//     fontSize: 24,
//     fontFamily: "fredoka",
//     fontWeight: "bold",
//     color: "#2c3e50",
//     marginBottom: 15,
//     textAlign: "center",
//   },
//   modalMessage: {
//     fontSize: 16,
//     color: "#34495e",
//     textAlign: "center",
//     marginBottom: 30,
//     lineHeight: 22,
//   },
//   modalButtonContainer: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     width: "100%",
//     gap: 15,
//   },
//   modalButton: {
//     flex: 1,
//     borderRadius: 12,
//     overflow: "hidden",
//   },
//   cancelButton: {
//     backgroundColor: "#95a5a6",
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//   },
//   cancelButtonText: {
//     color: "#fff",
//     fontSize: 16,
//     fontWeight: "600",
//     textAlign: "center",
//   },
//   sendButton: {
//     borderRadius: 12,
//     overflow: "hidden",
//   },
//   sendButtonGradient: {
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//     borderRadius: 12,
//   },
//   sendButtonText: {
//     color: "#fff",
//     fontSize: 16,
//     fontWeight: "600",
//     textAlign: "center",
//   },
//   chatButton: {
//     width: 60,
//     height: 60,
//     borderRadius: 25,
//     backgroundColor: "#696969",
//     justifyContent: "center",
//     alignItems: "center",
//     elevation: 10,
//   },
//   navbar: {
//     flexDirection: "row",
//     justifyContent: "space-around",
//     paddingHorizontal: 10,
//     paddingVertical: 15,
//     marginHorizontal: 10,
//     marginBottom: 10,
//   },
//   navButton: {
//     alignItems: "center",
//   },
//   devButton: {
//     position: "absolute",
//     top: 50,
//     right: 20,
//     width: 50,
//     height: 50,
//     backgroundColor: "transparent",
//   },
// });

// export default HomePage;
import React, { useRef, useState, useEffect, useCallback } from "react";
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
} from "react-native";
import { useFonts, Knewave_400Regular } from "@expo-google-fonts/knewave";
import { KolkerBrush_400Regular } from "@expo-google-fonts/kolker-brush";
import { LuckiestGuy_400Regular } from "@expo-google-fonts/luckiest-guy";
import { FredokaOne_400Regular } from "@expo-google-fonts/fredoka-one";
import { Bangers_400Regular } from "@expo-google-fonts/bangers";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { theme, globalStyles } from "./GlobalStyles";
import * as Device from "expo-device";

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

  // Load fonts - simplified without splash screen management
  const [fontsLoaded] = useFonts({
    Knewave: Knewave_400Regular,
    KolkerBrush: KolkerBrush_400Regular,
    lucky: LuckiestGuy_400Regular,
    fredoka: FredokaOne_400Regular,
    bangers: Bangers_400Regular,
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

  // Recording countdown timer state (separate from recording timer)
  const [timeLeft, setTimeLeft] = useState(299); // 4:59 in seconds
  const [timerMessage, setTimerMessage] = useState("");
  const [isWarning, setIsWarning] = useState(false);
  const recordingPulseAnim = useRef(new Animated.Value(1)).current;
  const timerInterval = useRef(null);

  // Countdown state (separate from recording timer)
  const [countdown, setCountdown] = useState(null); // null = no countdown
  const countdownPulseAnim = useRef(new Animated.Value(1)).current;

  // Simplified animation refs - only need scale for pop in/out
  const micScale = useRef(new Animated.Value(1)).current;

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

  // Synchronized animation for both mic and timer
  const startSynchronizedPulseAnimation = () => {
    Logger.animation(
      "startSynchronizedPulseAnimation",
      "Starting synchronized pulse animation for mic and timer"
    );

    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(recordingPulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(recordingPulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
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

    pulseAnimation.start();
    micAnimation.start();
  };

  // Countdown pulse animation (separate from recording timer)
  const startCountdownPulseAnimation = () => {
    Logger.animation(
      "startCountdownPulseAnimation",
      "Starting countdown pulse animation"
    );
    Animated.loop(
      Animated.sequence([
        Animated.timing(countdownPulseAnim, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(countdownPulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  // Recording timer management (separate from countdown)
  useEffect(() => {
    Logger.timer("Recording timer management", {
      isRecording,
      timeLeft: timeLeft,
    });

    if (isRecording) {
      // Start synchronized animation for both mic and timer
      startSynchronizedPulseAnimation();

      // Reset recording timer state
      setTimeLeft(299); // 4:59
      setTimerMessage("");
      setIsWarning(false);
      Logger.timer("Recording timer reset", { newValue: "4:59" });

      // Start recording countdown
      timerInterval.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 0) {
            Logger.timer("Recording timer reached zero", {
              action: "clearing interval",
            });
            clearInterval(timerInterval.current);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
      Logger.timer("Recording timer countdown started", {
        interval: "1 second",
      });
    } else {
      // Clean up recording timer
      Logger.timer("Cleaning up recording timer", { isRecording });
      clearInterval(timerInterval.current);
      recordingPulseAnim.setValue(1);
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

    // Only request permissions if fonts are loaded
    if (fontsLoaded) {
      requestPermissions();
    }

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
        Logger.info(COMPONENT, "Recording file deleted successfully", {
          filePath,
        });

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
            Logger.info(COMPONENT, "Metadata file deleted successfully", {
              metadataPath,
            });
          }
        }
      } else {
        Logger.warn(COMPONENT, "File does not exist, cannot delete", {
          filePath,
        });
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
    // Prevent multiple calls when already processing
    if (isStoppingRecording) {
      Logger.warn(COMPONENT, "Already stopping recording", {
        isStoppingRecording,
      });
      return;
    }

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

      // Show confirmation modal if we have a valid result
      if (result) {
        Logger.info(COMPONENT, "Showing confirmation modal");
        setRecordingResult(result);
        setShowConfirmationModal(true);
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
  const handleSendRecording = () => {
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
    }

    // Close modal and reset
    setShowConfirmationModal(false);
    setRecordingResult(null);
  };

  // Handle Cancel button in confirmation modal
  const handleCancelRecording = async () => {
    Logger.info(COMPONENT, "Cancel button pressed in confirmation modal");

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

      // Start countdown animation
      startCountdownPulseAnimation();

      let countdownTime = 3; // seconds
      setCountdown(countdownTime);

      const interval = setInterval(() => {
        countdownTime -= 1;

        if (countdownTime <= 0) {
          clearInterval(interval);
          setCountdown(null);
          countdownPulseAnim.setValue(1); // Reset countdown animation

          // Start recording
          (async () => {
            try {
              await startListening();
            } catch (err) {
              console.error("Error starting recording:", err);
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

      // Reset all animation values
      console.log("Resetting animation values on unmount");
      micScale.setValue(1);

      // Clear timer as well
      console.log("Clearing timer interval on unmount");
      clearInterval(timerInterval.current);
      recordingPulseAnim.setValue(1);
      countdownPulseAnim.setValue(1);
      console.log("All cleanup complete");
    };
  }, []);

  // Return null while fonts are loading - this prevents any flash
  if (!fontsLoaded) {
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
      colors={["#c4d4f1ff", "#ffff", "#ffff", "#ccccebff"]}
      style={HomeStyles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Text style={HomeStyles.speakNow}>Say It Here</Text>

      <View style={HomeStyles.mainContent}>
        {/* Mic Container with PNG Image - stays centered */}
        <Animated.View
          style={[
            HomeStyles.micContainer,
            {
              transform: [{ scale: micScale }],
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleMicPress}
            activeOpacity={0.7}
            style={HomeStyles.micTouchableArea}
            disabled={isPreparingRecording || isStoppingRecording}
          >
            <Image
              source={require("./assets/homepage.png")}
              style={HomeStyles.micImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </Animated.View>

        {/* Tap prompts - positioned below the mic */}
        <View style={HomeStyles.promptContainer}>
          {!isRecording && countdown === null && (
            <Text style={HomeStyles.tapToRecordText}>Tap on mic to start</Text>
          )}
          {isRecording && (
            <Text style={HomeStyles.tapToStopText}>
              Tap the Mic again to stop
            </Text>
          )}
        </View>
      </View>

      {/* Countdown Timer - Only visible during countdown */}
      {countdown !== null && (
        <View style={HomeStyles.timerSection}>
          <Animated.View
            style={[
              HomeStyles.timerContainer,
              { transform: [{ scale: countdownPulseAnim }] },
            ]}
          >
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
          </Animated.View>
        </View>
      )}

      {/* Recording Timer - Only visible during recording */}
      {isRecording && (
        <View style={HomeStyles.timerSection}>
          <Animated.View
            style={[
              HomeStyles.timerContainer,
              { transform: [{ scale: recordingPulseAnim }] },
            ]}
          >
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
          </Animated.View>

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

      {/* Confirmation Modal */}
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
              <Text style={HomeStyles.modalMessage}>
                Do you want to send this recording or cancel it?
              </Text>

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
    paddingBottom: 100,
  },
  micTouchableArea: {
    padding: 5, // Add some padding for better touch area
  },
  micImage: {
    width: 120,
    height: 150,
  },
  speakNow: {
    fontSize: 50,
    fontFamily: "fredoka",
    letterSpacing: 2,
    fontWeight: "bold", // Made bold as requested
    color: "#191a1bff",
    textAlign: "center",
    marginTop: 150,
    textShadowColor: "#373e40ff",
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
  },
  promptContainer: {
    position: "absolute",
    bottom: -100, // Position below the mic
    alignItems: "center",
    width: "100%",
  },
  tapToRecordText: {
    fontSize: 30,
    color: "#333",
    fontFamily: "fredoka",
    textAlign: "center",
    fontWeight: "500",
    paddingBottom: 270,
  },
  tapToStopText: {
    fontSize: 20,
    color: "#eb5454ff",
    fontFamily: "fredoka",
    textAlign: "center",
    fontWeight: "600",
    paddingBottom: 270,
  },
  timerSection: {
    alignItems: "center",
    position: "absolute",
    bottom: 190,
    width: "100%",
  },
  timerContainer: {
    borderRadius: 15,
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 2, height: 2 },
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
    color: "#332f55ff",
    textShadowColor: "rgba(239, 228, 228, 0.89)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  countdownText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
    textAlign: "center",
    paddingBottom: 0,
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
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: width * 0.85,
    borderRadius: 20,
    overflow: "hidden",
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  modalContent: {
    padding: 30,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 24,
    fontFamily: "fredoka",
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: 15,
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 16,
    color: "#34495e",
    textAlign: "center",
    marginBottom: 30,
    lineHeight: 22,
  },
  modalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: 15,
  },
  modalButton: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  cancelButton: {
    backgroundColor: "#95a5a6",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  cancelButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  sendButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  sendButtonGradient: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  sendButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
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
  devButton: {
    position: "absolute",
    top: 50,
    right: 20,
    width: 50,
    height: 50,
    backgroundColor: "transparent",
  },
});

export default HomePage;
