import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function WelcomeScreen() {
  return (
    <VoiceOnlyScreen
      title="BlinkVoice"
      message="Speak. Shop. Simplify—with BlinkVoice AI."
      command='Say “Sign in” or “Sign up”'
    />
  );
}

export default WelcomeScreen;
