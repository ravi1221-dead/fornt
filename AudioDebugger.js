import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

// This component can be added to your chat page for debugging audio issues
const AudioDebugger = ({ audioUri, messageId, userId }) => {
  const [logs, setLogs] = useState([]);
  const [isExpanded, setIsExpanded] = useState(false);
  
  const addLog = (message) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`${timestamp}: ${message}`, ...prev.slice(0, 19)]);
  };
  
  const checkFileExists = async () => {
    try {
      if (!audioUri) {
        addLog('ERROR: No audio URI provided');
        return;
      }
      
      addLog(`Checking file: ${audioUri}`);
      
      if (audioUri.startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(audioUri);
        if (fileInfo.exists) {
          addLog(`✅ File EXISTS (size: ${fileInfo.size} bytes)`);
        } else {
          addLog('❌ File DOES NOT EXIST');
        }
      } else if (audioUri.includes('s3.amazonaws.com')) {
        addLog('This is an S3 URL - checking via HEAD request');
        try {
          // Use fetch with HEAD method to check if URL responds
          const response = await fetch(audioUri, { method: 'HEAD' });
          addLog(`S3 response: ${response.status} ${response.statusText}`);
          
          if (response.ok) {
            addLog('✅ S3 URL appears valid');
          } else {
            addLog(`❌ S3 URL returned error: ${response.status}`);
          }
        } catch (fetchError) {
          addLog(`❌ Error checking S3 URL: ${fetchError.message}`);
        }
      } else {
        addLog(`Unable to check URL type: ${audioUri}`);
      }
    } catch (error) {
      addLog(`Error checking file: ${error.message}`);
    }
  };
  
  const testBasicPlayback = async () => {
    if (!audioUri) {
      addLog('ERROR: No audio URI provided');
      return;
    }
    
    addLog(`Testing basic audio playback for: ${audioUri}`);
    
    let sound = null;
    try {
      // Set up audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
        interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
      });
      addLog('✅ Audio mode set successfully');
      
      sound = new Audio.Sound();
      addLog('✅ Sound object created');
      
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded) {
          if (status.isPlaying) {
            addLog(`✅ Playing: ${Math.round(status.positionMillis / 1000)}s / ${Math.round(status.durationMillis / 1000)}s`);
          }
          if (status.didJustFinish) {
            addLog('✅ Playback finished normally');
          }
        } else if (status.error) {
          addLog(`❌ Playback error: ${status.error}`);
        }
      });
      
      addLog('Loading audio...');
      await sound.loadAsync({ uri: audioUri }, { shouldPlay: false }, true);
      
      const status = await sound.getStatusAsync();
      addLog(`✅ Audio loaded: duration=${status.durationMillis}ms, isPlaying=${status.isPlaying}`);
      
      addLog('Starting playback...');
      await sound.playAsync();
      addLog('✅ Playback started');
      
      // Set timeout to stop after 5 seconds
      setTimeout(async () => {
        if (sound) {
          try {
            await sound.stopAsync();
            await sound.unloadAsync();
            addLog('✅ Playback stopped after 5s (test limit)');
          } catch (stopError) {
            addLog(`Error stopping: ${stopError.message}`);
          }
        }
      }, 5000);
      
    } catch (error) {
      addLog(`❌ PLAYBACK ERROR: ${error.message}`);
      
      // Try to get more detailed error info
      if (error.message.includes('403')) {
        addLog('This appears to be a permission error (403 Forbidden)');
      } else if (error.message.includes('network')) {
        addLog('This appears to be a network connectivity issue');
      } else if (error.message.includes('timeout')) {
        addLog('The request timed out - server may be slow or unreachable');
      }
      
      if (sound) {
        try {
          await sound.unloadAsync();
          addLog('Sound unloaded after error');
        } catch (cleanupError) {
          addLog(`Error during cleanup: ${cleanupError.message}`);
        }
      }
    }
  };
  
  const clearLogs = () => {
    setLogs([]);
  };
  
  if (!isExpanded) {
    return (
      <TouchableOpacity 
        style={styles.collapsedContainer}
        onPress={() => setIsExpanded(true)}
      >
        <Text style={styles.collapsedText}>📊 Audio Debug (Tap to expand)</Text>
      </TouchableOpacity>
    );
  }
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Audio Debugger</Text>
        <TouchableOpacity onPress={() => setIsExpanded(false)}>
          <Text style={styles.closeButton}>Close</Text>
        </TouchableOpacity>
      </View>
      
      <Text style={styles.audioInfo}>URI: {audioUri ? audioUri.substring(0, 40) + '...' : 'None'}</Text>
      
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.button} onPress={checkFileExists}>
          <Text style={styles.buttonText}>Check File</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.button} onPress={testBasicPlayback}>
          <Text style={styles.buttonText}>Test Playback</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.button, styles.clearButton]} onPress={clearLogs}>
          <Text style={styles.buttonText}>Clear Logs</Text>
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.logContainer}>
        {logs.map((log, index) => (
          <Text key={index} style={styles.logEntry}>
            {log}
          </Text>
        ))}
        {logs.length === 0 && (
          <Text style={styles.emptyLogs}>No logs yet. Run tests to debug audio.</Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
  backgroundColor: '#f8f9fa',
  borderRadius: RFValue(5.2),
  margin: RFValue(6.5),
  padding: RFValue(6.5),
  borderWidth: 1,
  borderColor: '#dee2e6',
},
collapsedContainer: {
  backgroundColor: '#f8f9fa',
  borderRadius: RFValue(5.2),
  margin: RFValue(6.5),
  padding: RFValue(5.2),
  borderWidth: 1,
  borderColor: '#dee2e6',
},
collapsedText: {
  color: '#007bff',
  fontWeight: '500',
},
header: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: RFValue(6.5),
},
title: {
  fontSize: RFValue(10.4),
  fontWeight: 'bold',
},
closeButton: {
  color: '#007bff',
  fontWeight: '500',
},
audioInfo: {
  fontSize: RFValue(7.8),
  color: '#495057',
  marginBottom: RFValue(6.5),
},
buttonRow: {
  flexDirection: 'row',
  marginBottom: RFValue(6.5),
},
button: {
  backgroundColor: '#007bff',
  paddingVertical: RFValue(3.9),
  paddingHorizontal: RFValue(7.8),
  borderRadius: RFValue(2.6),
  marginRight: RFValue(5.2),
},
clearButton: {
  backgroundColor: '#6c757d',
},
buttonText: {
  color: 'white',
  fontSize: RFValue(7.8),
  fontWeight: '500',
},
logContainer: {
  maxHeight: RFValue(130),
  backgroundColor: '#212529',
  borderRadius: RFValue(2.6),
  padding: RFValue(5.2),
},
logEntry: {
  color: '#8ff0a4',
  fontFamily: 'monospace',
  fontSize: RFValue(6.5),
  marginBottom: RFValue(1.3),
},
emptyLogs: {
  color: '#ced4da',
  fontStyle: 'italic',
  textAlign: 'center',
  marginTop: RFValue(6.5),
},
});

export default AudioDebugger;