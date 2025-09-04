
import React from "react";
import { AuthProvider } from "./AuthProvider";
import AppNavigator from "./AppNavigator";

export default function App() {
  console.log("[App] App component rendering...");
  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
}
