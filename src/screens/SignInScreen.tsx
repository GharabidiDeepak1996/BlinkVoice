import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function SignInScreen() {
  return (
    <VoiceOnlyScreen
      title="Sign In"
      message="Your identity is being verified securely."
      command="Please wait"
    />
  );
}

export default SignInScreen;
