import type { CapacitorConfig } from '@capacitor/cli';

// iOS + Android apps wrap the same Vite build (dist/, base './'). See docs/NATIVE-APPS.md.
const config: CapacitorConfig = {
  appId: 'app.perkpilot',
  appName: 'PerkPilot',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_perkpilot', // add res/drawable/ic_stat_perkpilot.png (white, transparent) in Android Studio; falls back to the app icon
      iconColor: '#C9A45C',
    },
  },
};

export default config;
