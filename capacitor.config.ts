import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.maxiprivat.deathfight',
  appName: 'Deathfight',
  webDir: 'dist',
  server: {hostname:'deathfight.localhost',androidScheme:'https'}
};

export default config;
