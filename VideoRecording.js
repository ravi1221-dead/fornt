// import React, { useState, useEffect, useRef } from 'react';
// import { 
//   View, 
//   Text, 
//   TouchableOpacity, 
//   StyleSheet, 
//   StatusBar, 
//   Alert, 
//   ActivityIndicator,
//   SafeAreaView
// } from 'react-native';
// // import { Camera } from 'expo-camera';
// import { Camera, CameraType } from 'expo-camera';
// import { Audio } from 'expo-av';
// import { useNavigation, useRoute } from '@react-navigation/native';
// import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
// import { LinearGradient } from 'expo-linear-gradient';
// import Constants from 'expo-constants';
// import * as MediaLibrary from 'expo-media-library';
// import * as FileSystem from 'expo-file-system';
// import { Platform } from 'react-native';

// // Configuration for different environments
// const DEV_API_URL = Platform.OS === 'android'
//   ? Constants.isDevice
//     ? 'http://35.154.242.153:8081/api'  // Physical Android device
//     : 'http://10.0.2.2:8081/api'      // Android emulator
//   : Constants.isDevice
//     ? 'http://192.168.1.6:8081/api'   // Physical iOS device
//     : 'http://localhost:8081/api';    // iOS simulator

// // Production API URL - update this with your actual production URL
// const PROD_API_URL = 'https://api.sayithere.com/api';

// // Use environment variables if available, otherwise select based on __DEV__ flag
// const API_BASE_URL = process.env.REACT_APP_API_URL || (__DEV__ ? DEV_API_URL : PROD_API_URL);

// // For debugging only
// console.log(`Using API endpoint: ${API_BASE_URL}`);

// // Usage remains the same
// const uploadVideoUrl = `${API_BASE_URL}/upload-video`;

// const VideoRecording = () => {
//   const navigation = useNavigation();
//   const route = useRoute();
//   console.log('started recording')
//   // Extract params with default values
//   const chatId = route.params?.chatId || `chat-${Date.now()}`;
//   const userId = route.params?.userId || 'default';
//   const chatName = route.params?.chatName || "Chat";
//   const confidantNumber = route.params?.confidantNumber || 1;
//   console.log('done taking.details')
//   // State variables
//   const [hasPermission, setHasPermission] = useState(null);
//   // const [cameraType, setCameraType] = useState(Camera.Constants.Type.front);
//   // const [cameraType, setCameraType] = useState(CameraType.front);
//   const [cameraType, setCameraType] = useState('back'); 
//   const [isRecording, setIsRecording] = useState(false);
//   const [recordingDuration, setRecordingDuration] = useState(0);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [flashMode, setFlashMode] = useState('off');
//   console.log('donetaking')
//   // Refs
//   const cameraRef = useRef(null);
//   const timerRef = useRef(null);
  
//   // Request camera and audio permissions
//   useEffect(() => {
//     (async () => {
//       const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync();
//       const { status: audioStatus } = await Audio.requestPermissionsAsync();
//       const { status: mediaLibraryStatus } = await MediaLibrary.requestPermissionsAsync();
      
//       setHasPermission(
//         cameraStatus === 'granted' && 
//         audioStatus === 'granted' && 
//         mediaLibraryStatus === 'granted'
//       );
//     })();
    
//     return () => {
//       // Cleanup
//       if (timerRef.current) {
//         clearInterval(timerRef.current);
//       }
//       if (isRecording) {
//         stopRecording();
//       }
//     };
//   }, []);
  
//   // Format recording duration as MM:SS
//   const formatDuration = (seconds) => {
//     const minutes = Math.floor(seconds / 60);
//     const remainingSeconds = Math.floor(seconds % 60);
//     return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
//   };
  
//   // Toggle camera type (front/back)
//   const toggleCameraType = () => {
//     setCameraType(
//       cameraType === 'back' ? 'front' : 'back'

//     );
//   };
  
//   // Toggle flash mode
//   const toggleFlashMode = () => {
//     setFlashMode(flashMode === 'off' ? 'torch' : 'off');
//   };
  
//   // Start video recording
//   const startRecording = async () => {
//     if (!cameraRef.current || isRecording) return;
    
//     try {
//       setIsRecording(true);
//       setRecordingDuration(0);
      
//       // Configure audio mode
//       await Audio.setAudioModeAsync({
//         allowsRecordingIOS: true,
//         playsInSilentModeIOS: true,
//       });
      
//       // Start recording
//       const videoRecordPromise = cameraRef.current.recordAsync({
//         maxDuration: 60, // 1 minute max
//         mute: false,
//         quality: Camera.Constants.VideoQuality['720p'],
//       });
      
//       // Start timer
//       timerRef.current = setInterval(() => {
//         setRecordingDuration(prev => prev + 1);
//       }, 1000);
      
//       // Wait for recording to finish
//       const data = await videoRecordPromise;
//       console.log('Video recorded at:', data.uri);
      
//       // Process the recorded video
//       await processVideo(data.uri);
      
//     } catch (error) {
//       console.error('Error recording video:', error);
//       Alert.alert('Recording Error', 'Failed to record video');
//       setIsRecording(false);
//       if (timerRef.current) {
//         clearInterval(timerRef.current);
//       }
//     }
//   };
  
//   // Stop video recording
//   const stopRecording = async () => {
//     if (!cameraRef.current || !isRecording) return;
    
//     try {
//       // Stop recording
//       cameraRef.current.stopRecording();
//       setIsRecording(false);
      
//       // Clear timer
//       if (timerRef.current) {
//         clearInterval(timerRef.current);
//         timerRef.current = null;
//       }
      
//     } catch (error) {
//       console.error('Error stopping recording:', error);
//       setIsRecording(false);
//       if (timerRef.current) {
//         clearInterval(timerRef.current);
//       }
//     }
//   };
  
//   // Process recorded video
//   const processVideo = async (videoUri) => {
//     try {
//       setIsProcessing(true);
      
//       // Save to media library first
//       await MediaLibrary.saveToLibraryAsync(videoUri);
//       console.log('Video saved to library');
      
//       // Prepare video metadata
//       const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
//       const messageId = `video-msg-${Date.now()}`;
//       const duration = formatDuration(recordingDuration);
      
//       // Upload video
//       await uploadVideo(videoUri, messageId);
      
//       // Navigate back to chat with the video information
//       navigation.navigate('ConfidantChat', {
//         chatId: chatId,
//         videoUri: videoUri,
//         videoDuration: duration,
//         videoMessageId: messageId,
//         userId: userId,
//         chatName: chatName,
//         confidantNumber: confidantNumber,
//         isNewVideo: true
//       });
      
//     } catch (error) {
//       console.error('Error processing video:', error);
//       Alert.alert('Error', 'Failed to process video');
//       setIsProcessing(false);
//     }
//   }; 
  
//   // Upload video to server with progress monitoring and enhanced error handling
//   const uploadVideo = async (fileUri, messageId) => {
//     try {
//       console.log(`Uploading video file for message ${messageId}`);
      
//       // Create form data
//       const formData = new FormData();
      
//       // Get file info for more accurate metadata
//       const fileInfo = await FileSystem.getInfoAsync(fileUri);
//       console.log('File info:', fileInfo);
      
//       // Extract filename from URI
//       const uriParts = fileUri.split('/');
//       const fileName = uriParts[uriParts.length - 1];
      
//       formData.append('video', {
//         uri: fileUri,
//         type: 'video/mp4',
//         name: fileName || `${messageId}.mp4`,
//         size: fileInfo.size || 0,
//       });
      
//       formData.append('chatId', chatId);
//       formData.append('messageId', messageId);
//       formData.append('userId', userId);
      
//       // Set up upload with progress tracking
//       const uploadUrl = `${API_BASE_URL}/upload-video`;
//       console.log(`Starting upload to ${uploadUrl}`);
      
//       // Track upload progress using FileSystem.uploadAsync if available
//       if (FileSystem.uploadAsync) {
//         const uploadResult = await FileSystem.uploadAsync(uploadUrl, fileUri, {
//           httpMethod: 'POST',
//           uploadType: FileSystem.FileSystemUploadType.MULTIPART,
//           fieldName: 'video',
//           parameters: {
//             chatId,
//             messageId,
//             userId,
//           },
//           headers: {
//             'Content-Type': 'multipart/form-data',
//           },
//           sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
//           onProgress: (progress) => {
//             const percentDone = Math.round((progress.totalBytesWritten / progress.totalBytesExpectedToWrite) * 100);
//             console.log(`Upload progress: ${percentDone}%`);
//             // Update UI with progress if needed
//           },
//         });
        
//         if (uploadResult.status >= 200 && uploadResult.status < 300) {
//           console.log('Video upload successful:', uploadResult.body);
//           try {
//             const result = JSON.parse(uploadResult.body);
//             return result.url || fileUri;
//           } catch (e) {
//             console.log('Error parsing response:', e);
//             return fileUri;
//           }
//         } else {
//           console.error('Upload failed with status:', uploadResult.status);
//           throw new Error(`Upload failed with status ${uploadResult.status}`);
//         }
//       } 
//       // Fallback to regular fetch API if FileSystem.uploadAsync is not available
//       else {
//         // Set timeout to 60 seconds
//         const controller = new AbortController();
//         const timeoutId = setTimeout(() => controller.abort(), 60000);
        
//         const response = await fetch(uploadUrl, {
//           method: 'POST',
//           body: formData,
//           headers: {
//             'Content-Type': 'multipart/form-data',
//           },
//           signal: controller.signal,
//         });
        
//         clearTimeout(timeoutId);
        
//         if (!response.ok) {
//           throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
//         }
        
//         const result = await response.json();
        
//         if (result.success) {
//           console.log('Video upload successful:', result.url);
//           return result.url;
//         } else {
//           throw new Error(result.message || 'Upload failed');
//         }
//       }
//     } catch (error) {
//       console.error('Video upload error:', error);
      
//       // Handle specific errors
//       if (error.message && error.message.includes('timeout')) {
//         Alert.alert(
//           'Upload Timeout',
//           'The video upload is taking too long. Check your connection and try again.',
//           [{ text: 'OK' }]
//         );
//       } else if (error.message && error.message.includes('network')) {
//         Alert.alert(
//           'Network Error',
//           'Unable to connect to the server. Check your internet connection.',
//           [{ text: 'OK' }]
//         );
//       } else {
//         // Generic fallback error message
//         Alert.alert(
//           'Upload Failed',
//           'There was a problem uploading your video. The video will be saved locally.',
//           [{ text: 'OK' }]
//         );
//       }
      
//       // Continue without throwing to allow local saving
//       console.log('Continuing with local video only');
//       return fileUri;
//     }
//   };
  
//   // Check permission status
//   if (hasPermission === null) {
//     return (
//       <View style={styles.container}>
//         <ActivityIndicator size="large" color="#ADD8E6" />
//         <Text style={styles.text}>Requesting camera permissions...</Text>
//       </View>
//     );
//   }
  
//   if (hasPermission === false) {
//     return (
//       <View style={styles.container}>
//         <Text style={styles.text}>No access to camera. Please enable permissions in settings.</Text>
//         <TouchableOpacity 
//           style={styles.button}
//           onPress={() => navigation.goBack()}
//         >
//           <Text style={styles.buttonText}>Go Back</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }
  
//   return (
//     <SafeAreaView style={styles.container}>
//       <StatusBar barStyle="light-content" />
      
//       <Camera
//         ref={cameraRef}
//         style={styles.camera}
//         type={cameraType}
//         flashMode={flashMode}
//         ratio="16:9"
//       >
//         <View style={styles.topControls}>
//           <TouchableOpacity 
//             style={styles.backButton}
//             onPress={() => navigation.goBack()}
//           >
//             <Ionicons name="arrow-back" size={24} color="#fff" />
//           </TouchableOpacity>
          
//           <View style={styles.cameraControls}>
//             <TouchableOpacity 
//               style={styles.controlButton}
//               onPress={toggleCameraType}
//               disabled={isRecording}
//             >
//               <MaterialIcons 
//                 name="flip-camera-ios" 
//                 size={24} 
//                 color={isRecording ? "#999" : "#fff"} 
//               />
//             </TouchableOpacity>
            
//             <TouchableOpacity 
//               style={styles.controlButton}
//               onPress={toggleFlashMode}
//               // disabled={isRecording || cameraType === Camera.Constants.Type.front}
//               disabled={isRecording || cameraType === 'front'}
//             >
//               <MaterialIcons 
//                 name={flashMode === 'off' ? "flash-off" : "flash-on"} 
//                 size={24} 
//                 // color={(isRecording || cameraType === Camera.Constants.Type.front) ? "#999" : "#fff"} 
//                 color={(isRecording || cameraType === 'front') ? "#999" : "#fff"} 
//               />
//             </TouchableOpacity>
//           </View>
//         </View>
        
//         {isRecording && (
//           <View style={styles.durationContainer}>
//             <View style={styles.recordingIndicator} />
//             <Text style={styles.durationText}>{formatDuration(recordingDuration)}</Text>
//           </View>
//         )}
        
//         <View style={styles.bottomControls}>
//           <TouchableOpacity
//             style={isRecording ? styles.stopButton : styles.recordButton}
//             onPress={isRecording ? stopRecording : startRecording}
//             disabled={isProcessing}
//           >
//             {isRecording ? (
//               <FontAwesome5 name="stop" size={20} color="#fff" />
//             ) : (
//               <View style={styles.recordButtonInner} />
//             )}
//           </TouchableOpacity>
//         </View>
//       </Camera>
      
//       {isProcessing && (
//         <View style={styles.processingOverlay}>
//           <ActivityIndicator size="large" color="#ADD8E6" />
//           <Text style={styles.processingText}>Processing video...</Text>
//         </View>
//       )}
//     </SafeAreaView>
//   );
// };


import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  StatusBar, 
  Alert, 
  ActivityIndicator,
  SafeAreaView,
  Platform
} from 'react-native';
// Fix import statement for Camera
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';

// Configuration for different environments
const DEV_API_URL = Platform.OS === 'android'
  ? Constants.isDevice
    ? 'http://35.154.242.153:8081/api'  // Physical Android device
    : 'http://10.0.2.2:8081/api'      // Android emulator
  : Constants.isDevice
    ? 'http://192.168.1.6:8081/api'   // Physical iOS device
    : 'http://localhost:8081/api';    // iOS simulator

// Production API URL - update this with your actual production URL
const PROD_API_URL = 'https://api.sayithere.com/api';

// Use environment variables if available, otherwise select based on __DEV__ flag
const API_BASE_URL = process.env.REACT_APP_API_URL || (__DEV__ ? DEV_API_URL : PROD_API_URL);

// For debugging only
console.log(`Using API endpoint: ${API_BASE_URL}`);

// Usage remains the same
const uploadVideoUrl = `${API_BASE_URL}/upload-video`;

const VideoRecording = () => {
  const navigation = useNavigation();
  const route = useRoute();
  console.log('started recording');
  
  // Extract params with default values
  const chatId = route.params?.chatId || `chat-${Date.now()}`;
  const userId = route.params?.userId || 'default';
  const chatName = route.params?.chatName || "Chat";
  const confidantNumber = route.params?.confidantNumber || 1;
  console.log('done taking.details');
  
  // State variables
  const [hasPermission, setHasPermission] = useState(null);
  const [cameraType, setCameraType] = useState('back'); 
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [flashMode, setFlashMode] = useState('off');
  console.log('donetaking');
  
  // Refs
  const cameraRef = useRef(null);
  const timerRef = useRef(null);
  
  // Request camera and audio permissions
  useEffect(() => {
    (async () => {
      const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync();
      const { status: audioStatus } = await Audio.requestPermissionsAsync();
      const { status: mediaLibraryStatus } = await MediaLibrary.requestPermissionsAsync();
      
      setHasPermission(
        cameraStatus === 'granted' && 
        audioStatus === 'granted' && 
        mediaLibraryStatus === 'granted'
      );
    })();
    
    return () => {
      // Cleanup
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (isRecording) {
        stopRecording();
      }
    };
  }, []);
  
  // Format recording duration as MM:SS
  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };
  
  // Toggle camera type (front/back)
  const toggleCameraType = () => {
    setCameraType(
      cameraType === 'back' ? 'front' : 'back'
    );
  };
  
  // Toggle flash mode
  const toggleFlashMode = () => {
    setFlashMode(flashMode === 'off' ? 'torch' : 'off');
  };
  
  // Start video recording
  const startRecording = async () => {
    if (!cameraRef.current || isRecording) return;
    
    try {
      setIsRecording(true);
      setRecordingDuration(0);
      
      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      
      // Start recording
      const videoRecordPromise = cameraRef.current.recordAsync({
        maxDuration: 60, // 1 minute max
        mute: false,
        quality: '720p', // Changed from Constants
      });
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      
      // Wait for recording to finish
      const data = await videoRecordPromise;
      console.log('Video recorded at:', data.uri);
      
      // Process the recorded video
      await processVideo(data.uri);
      
    } catch (error) {
      console.error('Error recording video:', error);
      Alert.alert('Recording Error', 'Failed to record video');
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };
  
  // Stop video recording
  const stopRecording = async () => {
    if (!cameraRef.current || !isRecording) return;
    
    try {
      // Stop recording
      cameraRef.current.stopRecording();
      setIsRecording(false);
      
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
    } catch (error) {
      console.error('Error stopping recording:', error);
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };
  
  // Process recorded video
  const processVideo = async (videoUri) => {
    try {
      setIsProcessing(true);
      
      // Save to media library first
      await MediaLibrary.saveToLibraryAsync(videoUri);
      console.log('Video saved to library');
      
      // Prepare video metadata
      const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      const messageId = `video-msg-${Date.now()}`;
      const duration = formatDuration(recordingDuration);
      
      // Upload video
      await uploadVideo(videoUri, messageId);
      
      // Navigate back to chat with the video information
      navigation.navigate('ConfidantChat', {
        chatId: chatId,
        videoUri: videoUri,
        videoDuration: duration,
        videoMessageId: messageId,
        userId: userId,
        chatName: chatName,
        confidantNumber: confidantNumber,
        isNewVideo: true
      });
      
    } catch (error) {
      console.error('Error processing video:', error);
      Alert.alert('Error', 'Failed to process video');
      setIsProcessing(false);
    }
  }; 
  
  // Upload video to server with progress monitoring and enhanced error handling
  const uploadVideo = async (fileUri, messageId) => {
    try {
      console.log(`Uploading video file for message ${messageId}`);
      
      // Create form data
      const formData = new FormData();
      
      // Get file info for more accurate metadata
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      console.log('File info:', fileInfo);
      
      // Extract filename from URI
      const uriParts = fileUri.split('/');
      const fileName = uriParts[uriParts.length - 1];
      
      formData.append('video', {
        uri: fileUri,
        type: 'video/mp4',
        name: fileName || `${messageId}.mp4`,
        size: fileInfo.size || 0,
      });
      
      formData.append('chatId', chatId);
      formData.append('messageId', messageId);
      formData.append('userId', userId);
      
      // Set up upload with progress tracking
      const uploadUrl = `${API_BASE_URL}/upload-video`;
      console.log(`Starting upload to ${uploadUrl}`);
      
      // Track upload progress using FileSystem.uploadAsync if available
      if (FileSystem.uploadAsync) {
        const uploadResult = await FileSystem.uploadAsync(uploadUrl, fileUri, {
          httpMethod: 'POST',
          uploadType: FileSystem.FileSystemUploadType.MULTIPART,
          fieldName: 'video',
          parameters: {
            chatId,
            messageId,
            userId,
          },
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
          onProgress: (progress) => {
            const percentDone = Math.round((progress.totalBytesWritten / progress.totalBytesExpectedToWrite) * 100);
            console.log(`Upload progress: ${percentDone}%`);
            // Update UI with progress if needed
          },
        });
        
        if (uploadResult.status >= 200 && uploadResult.status < 300) {
          console.log('Video upload successful:', uploadResult.body);
          try {
            const result = JSON.parse(uploadResult.body);
            return result.url || fileUri;
          } catch (e) {
            console.log('Error parsing response:', e);
            return fileUri;
          }
        } else {
          console.error('Upload failed with status:', uploadResult.status);
          throw new Error(`Upload failed with status ${uploadResult.status}`);
        }
      } 
      // Fallback to regular fetch API if FileSystem.uploadAsync is not available
      else {
        // Set timeout to 60 seconds
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);
        
        const response = await fetch(uploadUrl, {
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          signal: controller.signal,
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
          console.log('Video upload successful:', result.url);
          return result.url;
        } else {
          throw new Error(result.message || 'Upload failed');
        }
      }
    } catch (error) {
      console.error('Video upload error:', error);
      
      // Handle specific errors
      if (error.message && error.message.includes('timeout')) {
        Alert.alert(
          'Upload Timeout',
          'The video upload is taking too long. Check your connection and try again.',
          [{ text: 'OK' }]
        );
      } else if (error.message && error.message.includes('network')) {
        Alert.alert(
          'Network Error',
          'Unable to connect to the server. Check your internet connection.',
          [{ text: 'OK' }]
        );
      } else {
        // Generic fallback error message
        Alert.alert(
          'Upload Failed',
          'There was a problem uploading your video. The video will be saved locally.',
          [{ text: 'OK' }]
        );
      }
      
      // Continue without throwing to allow local saving
      console.log('Continuing with local video only');
      return fileUri;
    }
  };
  
  // Check permission status
  if (hasPermission === null) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#ADD8E6" />
        <Text style={styles.text}>Requesting camera permissions...</Text>
      </View>
    );
  }
  
  if (hasPermission === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>No access to camera. Please enable permissions in settings.</Text>
        <TouchableOpacity 
          style={styles.button}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }
  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <Camera
        ref={cameraRef}
        style={styles.camera}
        type={cameraType}
        flashMode={flashMode}
        ratio="16:9"
      >
        <View style={styles.topControls}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.cameraControls}>
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={toggleCameraType}
              disabled={isRecording}
            >
              <MaterialIcons 
                name="flip-camera-ios" 
                size={24} 
                color={isRecording ? "#999" : "#fff"} 
              />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={toggleFlashMode}
              disabled={isRecording || cameraType === 'front'}
            >
              <MaterialIcons 
                name={flashMode === 'off' ? "flash-off" : "flash-on"} 
                size={24} 
                color={(isRecording || cameraType === 'front') ? "#999" : "#fff"} 
              />
            </TouchableOpacity>
          </View>
        </View>
        
        {isRecording && (
          <View style={styles.durationContainer}>
            <View style={styles.recordingIndicator} />
            <Text style={styles.durationText}>{formatDuration(recordingDuration)}</Text>
          </View>
        )}
        
        <View style={styles.bottomControls}>
          <TouchableOpacity
            style={isRecording ? styles.stopButton : styles.recordButton}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
          >
            {isRecording ? (
              <FontAwesome5 name="stop" size={20} color="#fff" />
            ) : (
              <View style={styles.recordButtonInner} />
            )}
          </TouchableOpacity>
        </View>
      </Camera>
      
      {isProcessing && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator size="large" color="#ADD8E6" />
          <Text style={styles.processingText}>Processing video...</Text>
        </View>
      )}
    </SafeAreaView>
  );
};


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  backButton: {
    padding: 5,
  },
  cameraControls: {
    flexDirection: 'row',
  },
  controlButton: {
    padding: 5,
    marginLeft: 15,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  recordButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  recordButtonInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ff0000',
  },
  stopButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#ff0000',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  text: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    margin: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#4682B4',
    padding: 10,
    borderRadius: 5,
    margin: 20,
    alignItems: 'center',
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignSelf: 'center',
    borderRadius: 15,
    position: 'absolute',
    top: 80,
  },
  recordingIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff0000',
    marginRight: 6,
  },
  durationText: {
    color: '#fff',
    fontSize: 16,
  },
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 20,
  },
});

export default VideoRecording;