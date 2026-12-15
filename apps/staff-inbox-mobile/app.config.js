export default {
  name: "Travl Staff",
  slug: "travl-staff",
  version: "1.0.0",
  platforms: ["ios", "android"],
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  ios: { bundleIdentifier: "com.travl.staff", supportsTablet: false },
  android: {
    package: "com.travl.staff",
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
      microphonePermission: false,
    }],
  ],
  extra: {
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
    },
    androidMaps: Boolean(process.env.GOOGLE_MAPS_ANDROID_API_KEY),
  },
};
