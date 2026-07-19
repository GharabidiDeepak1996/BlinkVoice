import type {AppScreen} from '../navigation/types';

export const VOICE_PROMPTS: Record<AppScreen, string> = {
  PERMISSION_INTRO:
    "Welcome to BlinkVoice. To use our voice system, we need microphone permission. Please double-tap anywhere on the entire screen now, or press either volume button, and then select 'While using the app' on the system window that appears.",
  LOCATION:
    'Set your delivery location. Pick your current location, enter your house number, building or apartment, and an optional nearby landmark. Then save your address.',
  WELCOME:
    'Welcome to BlinkVoice. Say sign in to access your account, or say sign up to create a new account.',
  SIGN_IN: 'Sign in selected. Verifying your account securely.',
  SIGN_UP: 'Sign up selected. Get ready to say your mobile number.',
  REG_PHONE:
    "Permission granted. Let's proceed to enter your mobile number. Tap anywhere on the screen, then say your mobile number one digit at a time.",
  REG_NAME: 'Name registration screen open.',
  HOME_MOCK: 'BlinkVoice home screen open.',
};

export const TRANSITION_DELAY_MS = 500;
