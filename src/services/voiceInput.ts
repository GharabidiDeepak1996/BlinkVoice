import {NativeModules} from 'react-native';

type VoiceInputNativeModule = {
  isVoiceAccessEnabled(): Promise<boolean>;
  openVoiceAccessSettings(): void;
  reverseGeocode(latitude: number, longitude: number): Promise<string>;
  startListening(
    mode:
      | 'welcome'
      | 'phone'
      | 'confirm'
      | 'otp'
      | 'name'
      | 'house'
      | 'building'
      | 'landmark'
      | 'home'
      | 'catalog'
      | 'cart'
      | 'order_confirm'
      | 'order_success',
  ): void;
  stopListening(): void;
};

export const voiceInput = NativeModules.VoiceInput as VoiceInputNativeModule;
