import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function WelcomeScreen() {
  return (
    <VoiceOnlyScreen
      title="BlinkVoice"
      message="Your smart pantry, made accessible."
      command='Say “Sign in” or “Sign up”'
    />
  );
}

export default WelcomeScreen;
