import {NativeModules} from 'react-native';

type VoiceInputNativeModule = {
  isVoiceAccessEnabled(): Promise<boolean>;
  openVoiceAccessSettings(): void;
  reverseGeocode(latitude: number, longitude: number): Promise<string>;
  startListening(): void;
  stopListening(): void;
};

export const voiceInput = NativeModules.VoiceInput as VoiceInputNativeModule;
