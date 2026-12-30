#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TC="$ROOT/.toolchain"
mkdir -p "$TC"

fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fL --retry 3 -o "$1" "$2";
  else wget -O "$1" "$2"; fi
}

echo "== JDK 17 (portable, no root) =="
if [ ! -d "$TC/jdk17" ] && ! command -v java >/dev/null 2>&1; then
  fetch "$TC/jdk17.tar.gz" "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse"
  mkdir -p "$TC/jdk17"
  tar -xzf "$TC/jdk17.tar.gz" -C "$TC/jdk17" --strip-components=1
  rm -f "$TC/jdk17.tar.gz"
fi
if [ -d "$TC/jdk17" ]; then
  export JAVA_HOME="$TC/jdk17"
  export PATH="$JAVA_HOME/bin:$PATH"
fi
java -version

echo "== Android cmdline-tools =="
SDK="$TC/android-sdk"
mkdir -p "$SDK/cmdline-tools"
if [ ! -d "$SDK/cmdline-tools/latest" ]; then
  fetch "$TC/cmdtools.zip" "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
  if command -v unzip >/dev/null 2>&1; then
    unzip -q "$TC/cmdtools.zip" -d "$TC/cmdtmp"
  else
    python3 -m zipfile -e "$TC/cmdtools.zip" "$TC/cmdtmp"
  fi
  mv "$TC/cmdtmp/cmdline-tools" "$SDK/cmdline-tools/latest"
  rm -rf "$TC/cmdtmp" "$TC/cmdtools.zip"
fi
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"

echo "== Licenses =="
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true

echo "== SDK packages =="
"$SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-35" "build-tools;35.0.0"

echo "== TOOLCHAIN READY =="
echo "ANDROID_HOME=$SDK"
