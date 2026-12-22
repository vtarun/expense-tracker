import React, { useEffect, useRef, useState } from "react";
import { Alert, AppState, ScrollView, Text, View } from "react-native";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  AudioModule,
  setAudioModeAsync,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import { Button, styles } from "../src/features/ui";
import { useStore } from "../src/platform/store";
import { parseCapture, processingConfigured } from "../src/api/client";
import {
  deleteCapture,
  fingerprint,
  ownCopy,
  prepareImage,
  sweepCaptures,
} from "../src/platform/media";
type Pending = {
  uri: string;
  captureId: string;
  kind: "voice" | "image";
  hash?: string;
};
export default function Capture() {
  const { repo, setDraft, refresh } = useStore();
  const [pending, setPending] = useState<Pending | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pendingRef = useRef<Pending | null>(null),
    controller = useRef<AbortController | null>(null),
    lock = useRef(false),
    recordingId = useRef(""),
    discarded = useRef(false),
    live = useRef(true);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (status) => {
    if (
      status.isFinished &&
      status.url &&
      recordingId.current &&
      !discarded.current &&
      live.current
    )
      finishRecording(status.url);
    if (
      status.isFinished &&
      status.url &&
      discarded.current &&
      status.url.startsWith(Paths.cache.uri)
    ) {
      const file = new File(status.url);
      if (file.exists) file.delete();
    }
    if (status.hasError && live.current)
      setError("Recording was interrupted. Please record again.");
  });
  const recording = useAudioRecorderState(recorder, 100);
  function setMedia(value: Pending | null) {
    pendingRef.current = value;
    setPending(value);
  }
  function finishRecording(uri: string) {
    const id = recordingId.current;
    if (!id) return;
    recordingId.current = "";
    try {
      const copy = ownCopy(uri, "m4a");
      const original = new File(uri);
      if (original.exists) original.delete();
      setMedia({ uri: copy, captureId: id, kind: "voice" });
    } catch {
      setError("Could not keep the recording. Please record again.");
    }
  }
  useEffect(() => {
    live.current = true;
    sweepCaptures();
    return () => {
      live.current = false;
      controller.current?.abort();
      deleteCapture(pendingRef.current?.uri);
      const uri = recorder.uri;
      if (uri?.startsWith(Paths.cache.uri)) {
        const file = new File(uri);
        if (file.exists) file.delete();
      }
    };
  }, [recorder]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active" && recorder.isRecording) {
        discarded.current = true;
        recordingId.current = "";
        recorder.stop().catch(() => {});
        setError(
          "Recording stopped because the app left the foreground. Please record again.",
        );
      }
    });
    return () => listener.remove();
  }, [recorder]);
  const start = async () => {
    if (lock.current) return;
    lock.current = true;
    setError("");
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted)
        throw new Error(
          "Microphone access is needed for voice entry. You can add expenses manually.",
        );
      deleteCapture(pendingRef.current?.uri);
      setMedia(null);
      discarded.current = false;
      recordingId.current = randomUUID();
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: 10 });
    } catch (e) {
      recordingId.current = "";
      setError(e instanceof Error ? e.message : "Could not start recording.");
    } finally {
      lock.current = false;
    }
  };
  const stop = async () => {
    try {
      await recorder.stop();
      if (recorder.uri && recordingId.current) finishRecording(recorder.uri);
    } catch {
      setError("Could not finish recording. Please try again.");
    }
  };
  const selectImage = async (camera: boolean) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const permission = camera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw new Error(
          "Allow access in Android settings, or enter an expense manually.",
        );
      const result = camera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 1,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 1,
          });
      if (result.canceled) return;
      const asset = result.assets[0],
        hash = await fingerprint(asset.uri);
      if (await repo.duplicate(hash)) {
        const proceed = await new Promise<boolean>((resolve) =>
          Alert.alert(
            "Possible duplicate",
            "This image may already have been imported. Continue scanning?",
            [
              {
                text: "Cancel",
                style: "cancel",
                onPress: () => resolve(false),
              },
              { text: "Continue", onPress: () => resolve(true) },
            ],
            { cancelable: false },
          ),
        );
        if (!proceed) return;
      }
      const uri = await prepareImage(asset.uri, asset.width, asset.height);
      deleteCapture(pendingRef.current?.uri);
      setMedia({ uri, captureId: randomUUID(), kind: "image", hash });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open this image.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const process = async () => {
    const media = pendingRef.current;
    if (!media || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 75000);
    try {
      const result = await parseCapture(
        media.kind,
        media.uri,
        media.captureId,
        await repo.categories(),
        abort.signal,
      );
      if (abort.signal.aborted || !live.current) return;
      if (!result.items.length)
        throw new Error(
          "No expenses were found. Try another recording or image.",
        );
      if (media.kind === "voice") {
        const complete = result.items.filter((x) => !x.needsInput.length);
        if (complete.length) {
          await repo.saveCapture(result.captureId, complete, "VOICE");
          refresh();
        }
        const incomplete = result.items.filter((x) => x.needsInput.length);
        deleteCapture(media.uri);
        setMedia(null);
        if (incomplete.length) {
          setDraft({
            source: "VOICE",
            result: { ...result, items: incomplete },
          });
          router.push("/review");
        } else {
          Alert.alert(
            "Expenses added",
            `${complete.length} expenses saved. Edit or delete them in Expenses.${result.warnings.length ? "\n" + result.warnings.join("\n") : ""}`,
          );
          router.back();
        }
      } else {
        setDraft({ source: "IMAGE", hash: media.hash, result });
        deleteCapture(media.uri);
        setMedia(null);
        router.push("/review");
      }
    } catch (e) {
      if (live.current)
        setError(
          abort.signal.aborted
            ? "Processing cancelled or timed out. You can retry while this file is available."
            : e instanceof Error
              ? e.message
              : "Could not process this file. Please retry.",
        );
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Speak it. Scan it.</Text>
      <Text style={styles.text}>
        Voice and images are sent to an online processing service. Saved
        expenses stay on your phone.
      </Text>
      {!processingConfigured() && (
        <View style={styles.card}>
          <Text style={styles.title}>Offline test build</Text>
          <Text style={styles.text}>
            Voice and image processing is not connected in this build. Manual
            entry, charts and budgets work offline.
          </Text>
        </View>
      )}
      <View style={styles.card}>
        <Text style={styles.title}>Voice expense</Text>
        <Text style={styles.label}>English · up to 5 items · 10 seconds</Text>
        <Text style={styles.text}>“Lunch 250 and taxi 150 yesterday.”</Text>
        {recording.isRecording ? (
          <>
            <Text style={styles.title}>
              Recording… {(recording.durationMillis / 1000).toFixed(1)} / 10s
            </Text>
            <Button
              title="Stop recording"
              onPress={() => {
                void stop();
              }}
            />
          </>
        ) : (
          <Button
            title="Record voice"
            disabled={busy}
            onPress={() => {
              void start();
            }}
          />
        )}
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Receipt or handwritten list</Text>
        <Text style={styles.label}>Up to 20 items · review before saving</Text>
        <Button
          title="Take a photo"
          secondary
          disabled={busy || recording.isRecording}
          onPress={() => {
            void selectImage(true);
          }}
        />
        <Button
          title="Choose from gallery"
          secondary
          disabled={busy || recording.isRecording}
          onPress={() => {
            void selectImage(false);
          }}
        />
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {pending && (
        <View style={styles.card}>
          <Text style={styles.text}>
            {pending.kind === "voice" ? "Recording" : "Image"} ready to process.
          </Text>
          <Button
            title={busy ? "Processing…" : "Process expenses"}
            disabled={busy || !processingConfigured()}
            onPress={() => {
              void process();
            }}
          />
          <Button
            title={busy ? "Cancel processing" : "Discard file"}
            secondary
            onPress={() => {
              if (busy) controller.current?.abort();
              else {
                deleteCapture(pending.uri);
                setMedia(null);
              }
            }}
          />
        </View>
      )}
      <Button
        title="Enter manually"
        secondary
        disabled={busy || recording.isRecording}
        onPress={() => router.push("/expense")}
      />
      <Text style={styles.label}>
        Temporary capture copies are removed after use or on cleanup after one
        hour. Gallery originals remain unchanged. Avoid including information
        unrelated to your expenses.
      </Text>
    </ScrollView>
  );
}
