# BlinkVoice

BlinkVoice is a voice-first, accessible smart-pantry Android app designed for blind and visually impaired users. It combines spoken guidance, speech recognition, haptic feedback, biometric sign-in, and Mappls-powered delivery location selection in a high-contrast interface.

## Features

- Voice-guided onboarding and registration
- Sign-in and sign-up flows kept in separate screens
- Spoken mobile-number entry and confirmation
- Automatic current-location detection with a readable spoken address
- Mappls map integration
- Android TalkBack and Voice Access support
- Text-to-speech and haptic feedback
- High-contrast black, white, and yellow interface

## User flow

```text
Welcome -> Sign In -> Home
       \-> Sign Up -> Location -> Phone -> Name -> Home
```

## Technology

- React Native 0.86
- TypeScript
- Android native modules in Kotlin
- `react-native-tts`
- `mappls-map-react-native`

## Local setup

Install dependencies:

```sh
npm install
```

Copy the Mappls example configuration files:

```sh
copy src\config\mappls.local.example.ts src\config\mappls.local.ts
copy src\config\mappls-auth.local.example.ts src\config\mappls-auth.local.ts
```

Add your Mappls Map SDK key, Atlas Client ID, and Atlas Client Secret to the two local files. They are excluded from Git and must never be committed.

Start Metro and run Android:

```sh
npm start
npm run android
```

Android requires JDK 17, the Android SDK, and either an emulator or a device with USB/wireless debugging enabled.

## Security

Never commit Mappls credentials, signing keys, or local configuration files. If a credential is exposed, revoke and regenerate it immediately.
