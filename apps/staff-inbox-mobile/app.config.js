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
  ],
  extra: {
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
    },
  },
};
