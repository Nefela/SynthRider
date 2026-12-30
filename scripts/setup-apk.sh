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
export PATH="$ROOT/.toolchain/jdk21/bin:$PATH"

# Persistent signing key (kept in workspace, NOT in git). Same key across builds
# so updates install over previous versions. Preserve signing/ between environments.
if [ ! -f signing/synthrider.keystore ]; then
  echo "== Generating persistent signing key (first time) =="
  mkdir -p signing
  keytool -genkeypair -keystore signing/synthrider.keystore -alias synthrider \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass synthrider2026 -keypass synthrider2026 \
    -dname "CN=SynthRider, OU=Game, O=Nefela, C=RU"
fi

npm install --no-audit --no-fund
npm run build:web

if [ ! -d android ]; then
  npx cap add android
fi
sed -i 's/minSdkVersion = 23/minSdkVersion = 26/' android/variables.gradle
sed -i 's/versionCode 1/versionCode 3/; s/versionName "1.0"/versionName "0.2.1"/' android/app/build.gradle
echo "sdk.dir=$ROOT/.toolchain/android-sdk" > android/local.properties
chmod +x android/gradlew

# Inject persistent signing config (idempotent).
if ! grep -q "signingConfigs.synth" android/app/build.gradle; then
  cat >> android/app/build.gradle <<EOF

android {
    signingConfigs {
        synth {
            storeFile file('$ROOT/signing/synthrider.keystore')
            storePassword 'synthrider2026'
            keyAlias 'synthrider'
            keyPassword 'synthrider2026'
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.synth }
        release { signingConfig signingConfigs.synth }
    }
}
EOF
fi

npx cap sync android

export JAVA_HOME="$ROOT/.toolchain/jdk21"
export ANDROID_HOME="$ROOT/.toolchain/android-sdk"
export ANDROID_SDK_ROOT="$ROOT/.toolchain/android-sdk"
(cd android && ./gradlew assembleDebug --no-daemon)

BT="$ROOT/.toolchain/android-sdk/build-tools/35.0.0"
# Gradle already aligns and signs the APK with the persistent key; do NOT re-zipalign after signing.
cp android/app/build/outputs/apk/debug/app-debug.apk "$ROOT/SynthRider-debug.apk"
echo "APK READY: $ROOT/SynthRider-debug.apk"
"$BT/apksigner" verify --print-certs "$ROOT/SynthRider-debug.apk" | grep "SHA-256 digest" || true
