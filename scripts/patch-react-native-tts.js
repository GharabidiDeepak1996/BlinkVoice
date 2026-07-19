const fs = require('fs');
const path = require('path');

const buildFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-tts',
  'android',
  'build.gradle',
);

if (fs.existsSync(buildFile)) {
  const source = fs.readFileSync(buildFile, 'utf8');
  const patched = source.replace(
    /buildscript\s*\{[\s\S]*?classpath 'com\.android\.tools\.build:gradle:1\.3\.1'[\s\S]*?\}\s*\}/,
    '',
  );

  if (patched !== source) {
    fs.writeFileSync(buildFile, patched);
  }
}
