import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.miltvplus.tv',
  appName: 'MILTVPLUS',
  webDir: 'dist',
  backgroundColor: '#090b12',
  android: {
    allowMixedContent: false,
  },
}

export default config
