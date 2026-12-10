export default {
  name: "VisaWadi Inbox",
  slug: "visawadi-staff-inbox",
  version: "1.0.0",
  platforms: ["ios", "android"],
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  ios: { bundleIdentifier: "com.visawadi.staffinbox", supportsTablet: false },
  android: {
    package: "com.visawadi.staffinbox",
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
      projectId:
        process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
        "b935b847-14cf-47cf-8b2c-c8ec7da4f4e7",
    },
  },
};
