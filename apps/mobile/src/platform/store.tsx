import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { AppState, ActivityIndicator, Text, View } from "react-native";
import { openLocalDatabase } from "../db/native";
import { randomUUID } from "expo-crypto";
import { Repository } from "../db/repository";
import { monthKey } from "../domain/dates";
import { sweepCaptures } from "./media";
import type { ParseResult } from "@expense-tracker/contracts";
export type Draft = {
  result: ParseResult;
  source: "VOICE" | "IMAGE";
  hash?: string;
  fileUri?: string;
};
const Context = createContext<{
  repo: Repository;
  revision: number;
  refresh: () => void;
  draft: Draft | null;
  setDraft: (draft: Draft | null) => void;
} | null>(null);
export function Store({ children }: { children: React.ReactNode }) {
  const [repo, setRepo] = useState<Repository | null>(null),
    [error, setError] = useState("");
  const [revision, setRevision] = useState(0),
    [draft, setDraft] = useState<Draft | null>(null);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    const cleanup = () => {
      try {
        sweepCaptures();
      } catch {
        /* Storage may be temporarily unavailable; retry on resume. */
      }
    };
    cleanup();
    const timer = setInterval(cleanup, 60000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") cleanup();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      const database = await openLocalDatabase();
      const repository = new Repository(database, randomUUID);
      await repository.initialize();
      await repository.ensureBudget(monthKey());
      if (live) setRepo(repository);
    })().catch(() =>
      setError(
        "Could not open your local database. Restart the app; your records have not been reset.",
      ),
    );
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && repo)
        repo
          .ensureBudget(monthKey())
          .then(refresh)
          .catch(() => setError("Could not initialize this month’s budget."));
    });
    return () => subscription.remove();
  }, [repo, refresh]);
  if (error)
    return (
      <View style={{ padding: 30 }}>
        <Text>{error}</Text>
      </View>
    );
  if (!repo)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator accessibilityLabel="Opening local records" />
      </View>
    );
  return (
    <Context.Provider value={{ repo, revision, refresh, draft, setDraft }}>
      {children}
    </Context.Provider>
  );
}
export function useStore() {
  const value = useContext(Context);
  if (!value) throw new Error("Store is not ready");
  return value;
}
