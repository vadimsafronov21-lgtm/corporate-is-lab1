import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export const colors = {
  ink: "#132c34",
  muted: "#60747b",
  paper: "#f4f7f5",
  green: "#126753",
  line: "#d9e3de",
  red: "#a12a32",
};
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  heading: { fontSize: 19, fontWeight: "700", color: colors.ink },
  text: { fontSize: 16, color: colors.ink, lineHeight: 24 },
  muted: { fontSize: 14, color: colors.muted },
  error: { fontSize: 14, color: colors.red },
  card: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: "#fff",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  input: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: "#fff",
    color: colors.ink,
    fontSize: 16,
    minHeight: 50,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  image: {
    width: "100%",
    height: 190,
    borderRadius: 12,
    backgroundColor: "#eaf1ed",
  },
  separator: { height: 12 },
});
export function Button({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}
export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.text}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        {...props}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
export function Message({
  error,
  loading,
}: {
  error?: string;
  loading?: boolean;
}) {
  return (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator accessibilityLabel="Загрузка" color={colors.green} />
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
export function ProductImage({ uri }: { uri: string | null }) {
  const [broken, setBroken] = useState(false);
  return uri && !broken ? (
    <Image
      source={{ uri }}
      resizeMode="contain"
      style={styles.image}
      onError={() => setBroken(true)}
    />
  ) : (
    <View
      style={[styles.image, { alignItems: "center", justifyContent: "center" }]}
    >
      <Text style={styles.muted}>Фото отсутствует</Text>
    </View>
  );
}
export function FormScreen({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView edges={["bottom"]} style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={90}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
