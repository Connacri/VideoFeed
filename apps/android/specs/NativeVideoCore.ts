import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  normalizeSourceUrl(url: string): Promise<string>;
  recordWatchEvent(payloadJson: string): Promise<boolean>;
  pendingOutboxCount(): Promise<number>;
  setAccessToken(jwt: string): Promise<boolean>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeVideoCore');
