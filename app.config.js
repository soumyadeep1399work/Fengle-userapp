// Reads the Google Maps key from the git-ignored .env.local so it never lands in the repo;
// Expo writes it into the Android manifest for the native map (Maps SDK for Android).
module.exports = ({ config }) => {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...(config.android && config.android.config),
        ...(apiKey ? { googleMaps: { apiKey } } : {}),
      },
    },
  };
};
