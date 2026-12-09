import type { CapacitorConfig } from '@capacitor/cli';

// iOS + Android apps wrap the same Vite build (dist/, base './'). See docs/NATIVE-APPS.md.
const config: CapacitorConfig = {
  appId: 'money.laabh.app',
  appName: 'Laabh',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_laabh', // add res/drawable/ic_stat_laabh.png (white, transparent) in Android Studio; falls back to the app icon
      iconColor: '#4F46E5',
    },
  },
};

export default config;
