# Mappls Android authentication

BlinkVoice uses the Mappls React Native key-authentication release.

Create these credentials in the Mappls console:

- A **REST / Map SDK Key** using key-based authentication
- A **Key Pair** containing an Atlas Client ID and Client Secret
- Android package name: `com.blinkvoice`
- Device subscription enabled

Copy the example files in `src/config`, remove `.example` from their names,
and insert the credentials locally. The real local files are excluded from Git.

No `.olf` or `.conf` download is required for this integration.
