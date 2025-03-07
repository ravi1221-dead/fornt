import React from 'react';
import { 
  View, Text, StyleSheet, 
  FlatList, 
  TextInput, 
  TouchableOpacity, 
  Image
} from 'react-native';
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from "expo-linear-gradient";

const ChatBox = ({ messages = [] }) => {

  const navigation = useNavigation();

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.messageItem}>
      {item.profilePic && (
        <Image source={item.profilePic} style={styles.profileImage} />
      )}
      <View style={styles.messageContent}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.messageText}>{item.message}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={['#FFB6C1', '#ADD8E6', '#FFFFF0', '#FFFFF0','#ADD8E6', '#FFB6C1']}
        style={styles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Messages</Text>
        </View>
        
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#666" />
          <TextInput 
            style={styles.searchInput}
            placeholder="Search Messages"
            placeholderTextColor="#666"
          />
        </View>
        
        {messages.length > 0 ? (
          <FlatList
            data={messages}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            style={styles.list}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No messages yet</Text>
          </View>
        )}
      </LinearGradient>

      {/* Navbar */}
      <View style={styles.navbar}>
        <TouchableOpacity 
          style={styles.navButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Home")}
        >
          <FontAwesome5 name="home" size={50} color="#696969" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.chatButton} 
          activeOpacity={0.7}
        >
          <View style={styles.chatIconContainer}>
            <Ionicons name="chatbubbles" size={38} color="#ADD8E6" />
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navButton} 
          activeOpacity={0.7}
          onPress={() => navigation.navigate("Settings")}
        >
          <Ionicons name="settings" size={50} color="#696969" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
    wrapper: { flex: 1 },
    container: { flex: 1 },
  
    header: {
      padding: 16,
      paddingTop: 50,
      borderBottomWidth: 1,
      borderBottomColor: '#eee',
    },
    headerTitle: {
      fontSize: 24,
      fontWeight: '500',
    },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#eee',
      borderRadius: 20,
      margin: 16,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      fontSize: 16,
    },
    list: { flex: 1 },
    messageItem: {
      flexDirection: 'row',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: '#f5f5f5',
      backgroundColor: 'rgba(255, 255, 255, 0.5)',
      marginHorizontal: 10,
      marginVertical: 5,
      borderRadius: 12,
      alignItems: 'center'
    },
    profileImage: {
      width: 40,
      height: 40,
      borderRadius: 20,
      marginRight: 12,
    },
    messageContent: { flex: 1 },
    name: {
      fontWeight: 'bold',
      fontSize: 16,
      marginBottom: 4,
    },
    messageText: {
      color: '#666',
      fontSize: 14,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 18,
      color: '#666',
    },
  
    /* ✅ Fix for Navbar */
    navbar: { 
      position: "absolute",  // Ensures navbar is positioned correctly
      bottom: 10,  // Sticks navbar to the bottom
      width: "100%",  // Takes full width
      // Background color to avoid transparency issue
      flexDirection: "row", 
      justifyContent: "space-around", 
      paddingHorizontal: 10, 
      paddingVertical: 15,
      borderTopWidth: 0,  // Adds a top border for better visibility
      borderTopColor: "#ddd" 
    },
    navButton: { 
      alignItems: "center" 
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
  });
  

export default ChatBox;
