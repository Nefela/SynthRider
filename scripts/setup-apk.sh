#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -d .toolchain/android-sdk ]; then
  bash scripts/setup-android.sh
fi

if [ ! -d .toolchain/jdk21 ]; then
  echo "== JDK 21 (Capacitor 7.6 requires 21) =="
  curl -fL --retry 3 -o .toolchain/jdk21.tar.gz "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse"
  mkdir -p .toolchain/jdk21
  tar -xzf .toolchain/jdk21.tar.gz -C .toolchain/jdk21 --strip-components=1
  rm .toolchain/jdk21.tar.gz
fi

npm install --no-audit --no-fund
npm run build:web

if [ ! -d android ]; then
  npx cap add android
fi
sed -i 's/minSdkVersion = 23/minSdkVersion = 26/' android/variables.gradle
sed -i 's/versionCode 1/versionCode 2/; s/versionName "1.0"/versionName "0.2.0"/' android/app/build.gradle
echo "sdk.dir=$ROOT/.toolchain/android-sdk" > android/local.properties
chmod +x android/gradlew
npx cap sync android

export JAVA_HOME="$ROOT/.toolchain/jdk21"
export ANDROID_HOME="$ROOT/.toolchain/android-sdk"
export ANDROID_SDK_ROOT="$ROOT/.toolchain/android-sdk"
(cd android && ./gradlew assembleDebug --no-daemon)

cp android/app/build/outputs/apk/debug/app-debug.apk "$ROOT/SynthRider-debug.apk"
echo "APK READY: $ROOT/SynthRider-debug.apk"
