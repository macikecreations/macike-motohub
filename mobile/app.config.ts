import type { ExpoConfig } from 'expo/config'

const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://motohub.macike.space/api'

const config: ExpoConfig = {
  name: 'Macike Motohub',
  slug: 'macike-motohub',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'motohub',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  splash: {
    image: './assets/images/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0e7490',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'space.macike.motohub',
  },
  android: {
    package: 'space.macike.motohub',
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#0e7490',
    },
    edgeToEdgeEnabled: true,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: ['expo-router'],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    apiUrl,
    router: {},
    eas: {
      projectId: '4781fe43-28e4-425b-ab30-66a85c6a6a77',
    },
  },
}

export default config
