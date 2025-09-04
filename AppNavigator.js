// import React, { useEffect, useState } from "react";
// import { NavigationContainer } from "@react-navigation/native";
// import { createNativeStackNavigator } from "@react-navigation/native-stack";
// import AsyncStorage from "@react-native-async-storage/async-storage";

// import LoginScreen from "./LoginScreen";
// import SignUpScreen from "./SignUpScreen";
// import HomePage from "./HomePage";
// import SettingsScreen from "./SettingsScreen";
// import ChatBox from "./ChatBox";
// import ChatPage from "./ChatPage";
// import ConfidantChatBox from "./ConfidantChatBox";
// import ConfidantChatPage from "./ConfidantChatPage";
// import ForgotPassword from "./ForgotPassword";
// import VideoRecording from "./VideoRecording";
// import * as SplashScreen from "expo-splash-screen";

// // Add this at the top, before the component
// SplashScreen.preventAutoHideAsync();

// const Stack = createNativeStackNavigator();

// export default function AppNavigator() {
//   const [initialRoute, setInitialRoute] = useState(null);
//   const [isLoading, setIsLoading] = useState(true);

//   // useEffect(() => {
//   //   let isMounted = true;

//   //   const initializeApp = async () => {
//   //     try {
//   //       console.log("[AppNavigator] Initializing app...");

//   //       // Longer delay to ensure HomePage has time to fully initialize
//   //       await new Promise((resolve) => setTimeout(resolve, 800));

//   //       if (!isMounted) return;

//   //       const userDataString = await AsyncStorage.getItem("userData");
//   //       console.log("[AppNavigator] User data retrieved:", !!userDataString);

//   //       let route = "Login"; // default

//   //       if (userDataString) {
//   //         const userData = JSON.parse(userDataString);
//   //         console.log("[AppNavigator] User data parsed:", {
//   //           userType: userData?.userType,
//   //         });

//   //         if (userData?.userType === "confidant") {
//   //           route = "ConfidantChatBox";
//   //           console.log(
//   //             "[AppNavigator] User is confidant, routing to ConfidantChatBox"
//   //           );
//   //         } else {
//   //           route = "Home";
//   //           console.log("[AppNavigator] User is regular user, routing to Home");
//   //         }
//   //       }

//   //       console.log("[AppNavigator] Determined initial route:", route);

//   //       if (isMounted) {
//   //         setInitialRoute(route);
//   //         // Longer delay before showing the app to allow HomePage to fully initialize
//   //         setTimeout(() => {
//   //           if (isMounted) {
//   //             setIsLoading(false);
//   //           }
//   //         }, 300);
//   //       }
//   //     } catch (error) {
//   //       console.log("[AppNavigator] Error during initialization:", error);
//   //       if (isMounted) {
//   //         setInitialRoute("Login");
//   //         setIsLoading(false);
//   //       }
//   //     }
//   //   };

//   //   initializeApp();

//   //   return () => {
//   //     isMounted = false;
//   //   };
//   // }, []);
//   useEffect(() => {
//     let isMounted = true;

//     const initializeApp = async () => {
//       try {
//         console.log("[AppNavigator] Initializing app...");

//         const userDataString = await AsyncStorage.getItem("userData");
//         console.log("[AppNavigator] User data retrieved:", !!userDataString);

//         let route = "Login"; // default

//         if (userDataString) {
//           const userData = JSON.parse(userDataString);
//           console.log("[AppNavigator] User data parsed:", {
//             userType: userData?.userType,
//           });

//           if (userData?.userType === "confidant") {
//             route = "ConfidantChatBox";
//             console.log(
//               "[AppNavigator] User is confidant, routing to ConfidantChatBox"
//             );
//           } else {
//             route = "Home";
//             console.log("[AppNavigator] User is regular user, routing to Home");
//           }
//         }

//         console.log("[AppNavigator] Determined initial route:", route);

//         //   if (isMounted) {
//         //     setInitialRoute(route);
//         //     setIsLoading(false); // ✅ no artificial delay
//         //     // Hide splash screen here - after route is determined
//         //     setTimeout(async () => {
//         //       await SplashScreen.hideAsync();
//         //       console.log("[AppNavigator] Splash screen hidden");
//         //     }, 200);
//         //   }
//         // } catch (error) {
//         //   console.log("[AppNavigator] Error during initialization:", error);
//         //   if (isMounted) {
//         //     setInitialRoute("Login");
//         //     setIsLoading(false);
//         //     await SplashScreen.hideAsync();
//         //   }
//         // }

//         if (isMounted) {
//           setInitialRoute(route);
//           setIsLoading(false);

//           // Hide splash screen after everything is determined
//           setTimeout(async () => {
//             try {
//               await SplashScreen.hideAsync();
//               console.log("[AppNavigator] Splash screen hidden successfully");
//             } catch (error) {
//               console.error(
//                 "[AppNavigator] Error hiding splash screen:",
//                 error
//               );
//             }
//           }, 300);
//         }
//       } catch (error) {
//         console.log("[AppNavigator] Error during initialization:", error);
//         if (isMounted) {
//           setInitialRoute("Login");
//           setIsLoading(false);
//           // Hide splash screen even on error
//           setTimeout(async () => {
//             try {
//               await SplashScreen.hideAsync();
//             } catch (splashError) {
//               console.error(
//                 "[AppNavigator] Error hiding splash screen on error:",
//                 splashError
//               );
//             }
//           }, 300);
//         }
//       }
//     };

//     initializeApp();

//     return () => {
//       isMounted = false;
//     };
//   }, []);

//   // Return null while loading to let the native splash screen show
//   if (isLoading || !initialRoute) {
//     return null;
//   }

//   console.log(
//     "[AppNavigator] Rendering NavigationContainer with route:",
//     initialRoute
//   );

//   return (
//     <NavigationContainer>
//       <Stack.Navigator
//         initialRouteName={initialRoute}
//         screenOptions={{ headerShown: false }}
//       >
//         <Stack.Screen name="Login" component={LoginScreen} />
//         <Stack.Screen name="SignUp" component={SignUpScreen} />
//         <Stack.Screen name="Home" component={HomePage} />
//         <Stack.Screen name="Settings" component={SettingsScreen} />
//         <Stack.Screen name="ChatBox" component={ChatBox} />
//         <Stack.Screen name="ChatPage" component={ChatPage} />
//         <Stack.Screen name="ConfidantChatBox" component={ConfidantChatBox} />
//         <Stack.Screen name="ConfidantChatPage" component={ConfidantChatPage} />
//         <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
//         <Stack.Screen name="VideoRecording" component={VideoRecording} />
//       </Stack.Navigator>
//     </NavigationContainer>
//   );
// }
import React, { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SplashScreen from "expo-splash-screen";

import LoginScreen from "./LoginScreen";
import SignUpScreen from "./SignUpScreen";
import HomePage from "./HomePage";
import SettingsScreen from "./SettingsScreen";
import ChatBox from "./ChatBox";
import ChatPage from "./ChatPage";
import ConfidantChatBox from "./ConfidantChatBox";
import ConfidantChatPage from "./ConfidantChatPage";
import ForgotPassword from "./ForgotPassword";
import VideoRecording from "./VideoRecording";

// Keep splash screen visible until we're ready
SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const initializeApp = async () => {
      try {
        console.log("[AppNavigator] Initializing app...");

        const userDataString = await AsyncStorage.getItem("userData");
        console.log("[AppNavigator] User data retrieved:", !!userDataString);

        let route = "Login"; // default

        if (userDataString) {
          const userData = JSON.parse(userDataString);
          console.log("[AppNavigator] User data parsed:", {
            userType: userData?.userType,
          });

          if (userData?.userType === "confidant") {
            route = "ConfidantChatBox";
            console.log(
              "[AppNavigator] User is confidant, routing to ConfidantChatBox"
            );
          } else {
            route = "Home";
            console.log("[AppNavigator] User is regular user, routing to Home");
          }
        }

        console.log("[AppNavigator] Determined initial route:", route);

        if (isMounted) {
          setInitialRoute(route);
          setIsLoading(false);

          // Hide splash screen immediately without delay
          try {
            await SplashScreen.hideAsync();
            console.log("[AppNavigator] Splash screen hidden immediately");
          } catch (error) {
            console.error("[AppNavigator] Error hiding splash screen:", error);
          }
        }
      } catch (error) {
        console.log("[AppNavigator] Error during initialization:", error);
        if (isMounted) {
          setInitialRoute("Login");
          setIsLoading(false);

          // Hide splash screen even on error
          try {
            await SplashScreen.hideAsync();
          } catch (splashError) {
            console.error(
              "[AppNavigator] Error hiding splash screen on error:",
              splashError
            );
          }
        }
      }
    };

    initializeApp();

    return () => {
      isMounted = false;
    };
  }, []);

  // Return null while loading
  if (isLoading || !initialRoute) {
    return null;
  }

  console.log(
    "[AppNavigator] Rendering NavigationContainer with route:",
    initialRoute
  );

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Home" component={HomePage} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChatBox" component={ChatBox} />
        <Stack.Screen name="ChatPage" component={ChatPage} />
        <Stack.Screen name="ConfidantChatBox" component={ConfidantChatBox} />
        <Stack.Screen name="ConfidantChatPage" component={ConfidantChatPage} />
        <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
        <Stack.Screen name="VideoRecording" component={VideoRecording} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
