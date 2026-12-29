import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.kingjahid.movietub4u",
  appName: "movietub4u",
  webDir: "dist",
  server: {
    url: "https://movietub4u.vercel.app",
    androidScheme: "https",
    cleartext: true,
  },
  android: {
    backgroundColor: "#F8F8FA",
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#F8F8FA",
      showSpinner: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#F8F8FA",
    },
  },
};

export default config;
