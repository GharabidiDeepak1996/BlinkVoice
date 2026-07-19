import React, {ReactNode} from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

type SignUpScreenProps = {
  children?: ReactNode;
  stage?: 'intro' | 'phone' | 'name';
};

function SignUpScreen({children, stage = 'intro'}: SignUpScreenProps) {
  if (stage !== 'intro') {
    return <>{children}</>;
  }

  return (
    <VoiceOnlyScreen
      title="Create Account"
      message="BlinkVoice will guide you through voice registration."
      command="Get ready to say your mobile number"
    />
  );
}

export default SignUpScreen;
