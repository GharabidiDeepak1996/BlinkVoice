import type {AppScreen} from '../navigation/types';

export const VOICE_PROMPTS: Record<AppScreen, string> = {
  PERMISSION_INTRO:
    "Welcome to BlinkVoice. We need microphone permission for BlinkVoice commands. TalkBack may remain enabled, but Google Voice Access must be off because it uses the microphone at the same time. Double-tap anywhere or press either volume button to continue.",
  LOCATION:
    'Set your delivery location. Pick your current location, enter your house number, building or apartment, and an optional nearby landmark. Then save your address.',
  WELCOME:
    'Welcome to BlinkVoice. Speak. Shop. Simplify with BlinkVoice AI. Say sign in to access your account, or say sign up to create a new account.',
  SIGN_IN: 'Sign in selected. Verifying your account securely.',
  SIGN_UP: 'Sign up selected. Get ready to say your mobile number.',
  REG_PHONE:
    "Permission granted. Let's proceed to enter your mobile number. Tap anywhere on the screen, then say your mobile number one digit at a time.",
  OTP_VERIFY:
    'OTP sent. Waiting for automatic verification. You do not need to see or type the code.',
  REG_NAME: 'Name registration screen open.',
  HOME_MOCK: 'BlinkVoice home screen open.',
  GROCERY_LIST: 'Grocery products screen open.',
  CART: 'Your grocery cart is open.',
  ORDER_SUCCESS: 'Your Cash on Delivery order was placed successfully.',
};

export const TRANSITION_DELAY_MS = 500;
