import React from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Store } from "../src/platform/store";
export default function Layout() {
  return (
    <SafeAreaProvider>
      <Store>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#f3f6f1" },
            headerTintColor: "#152b29",
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="expense"
            options={{ title: "Expense", presentation: "modal" }}
          />
          <Stack.Screen
            name="capture"
            options={{ title: "Add from voice or image" }}
          />
          <Stack.Screen name="review" options={{ title: "Review expenses" }} />
        </Stack>
      </Store>
    </SafeAreaProvider>
  );
}
