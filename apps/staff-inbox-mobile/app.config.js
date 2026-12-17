const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const microphoneUse = "Travl Staff uses the microphone to record voice messages for customers.";

export default {
  name: "Travl Staff",
  slug: "travl-staff",
  version: "1.0.0",
  platforms: ["ios", "android"],
  runtimeVersion: { policy: "fingerprint" },
  ...(projectId && { updates: { url: `https://u.expo.dev/${projectId}` } }),
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/app/icon.png",
  ios: { bundleIdentifier: "com.travl.staff", supportsTablet: false },
  android: {
    package: "com.travl.staff",
    adaptiveIcon: { foregroundImage: "./assets/app/adaptive-foreground.png", backgroundColor: "#FFFFFF" },
    ...(process.env.GOOGLE_SERVICES_JSON && {
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
    }),
  },
  plugins: [
    "expo-secure-store",
    ["expo-notifications", { defaultChannel: "inbox" }],
    ["react-native-maps", {
      ...(process.env.GOOGLE_MAPS_ANDROID_API_KEY && { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY }),
    }],
    ["expo-image-picker", {
      photosPermission: "Travl Staff opens your photos so you can send them to customers on WhatsApp.",
      cameraPermission: false,
      microphonePermission: microphoneUse,
    }],
    ["expo-audio", {
      microphonePermission: microphoneUse,
      enableBackgroundPlayback: false,
      enableBackgroundRecording: false,
    }],
  ],
  extra: {
    eas: {
      projectId,
    },
    androidMaps: Boolean(process.env.GOOGLE_MAPS_ANDROID_API_KEY),
  },
};
