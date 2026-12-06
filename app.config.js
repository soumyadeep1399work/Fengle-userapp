// Reads the Google Maps key from the git-ignored .env.local so it never lands in the repo;
// Expo writes it into the Android manifest for the native map (Maps SDK for Android).
//
// APP_ENV=staging builds the test app: its own app id and name, so it installs next to the live app
// instead of replacing it. Pair it with EXPO_PUBLIC_API_URL pointing at the staging server, e.g.
//   APP_ENV=staging EXPO_PUBLIC_API_URL=https://staging-api.fengle.in/api/v1 <build>
// The Firebase file must list the staging app id (add it in the Firebase console and re-download), and the
// Google Maps key must allow it (package + signing SHA-1), or the build or the map will fail.
module.exports = ({ config }) => {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  const staging = process.env.APP_ENV === 'staging';
  return {
    ...config,
    ...(staging ? { name: 'Fengle Staging' } : {}),
    android: {
      ...config.android,
      ...(staging ? { package: `${config.android.package}.staging` } : {}),
      config: {
        ...(config.android && config.android.config),
        ...(apiKey ? { googleMaps: { apiKey } } : {}),
      },
    },
  };
};
