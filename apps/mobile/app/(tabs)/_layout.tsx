import React from "react";
import { Tabs } from "expo-router";
export default function Layout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#126c59",
        tabBarStyle: { backgroundColor: "#fff" },
        headerStyle: { backgroundColor: "#f3f6f1" },
        headerTintColor: "#152b29",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Expenses" }} />
      <Tabs.Screen name="charts" options={{ title: "Charts" }} />
      <Tabs.Screen name="budget" options={{ title: "Budget" }} />
    </Tabs>
  );
}
