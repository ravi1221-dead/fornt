import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

// Import screens
import LoginScreen from './LoginScreen';
import SignUpScreen from './SignUpScreen';
import HomePage from './HomePage';
import SettingsScreen from './SettingsScreen';
import ChatBox from './ChatBox';

const Stack = createStackNavigator();

const App = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Login"
        screenOptions={{
          headerShown: false
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Home" component={HomePage} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChatBox" component={ChatBox} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;