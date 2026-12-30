#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TC="$ROOT/.toolchain"
mkdir -p "$TC"

echo "== JDK 17 =="
if ! command -v java >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y --no-install-recommends openjdk-17-jdk-headless unzip zip curl ca-certificates
fi
java -version

echo "== Android cmdline-tools =="
SDK="$TC/android-sdk"
mkdir -p "$SDK/cmdline-tools"
if [ ! -d "$SDK/cmdline-tools/latest" ]; then
  curl -fsSL -o "$TC/cmdtools.zip" https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  unzip -q "$TC/cmdtools.zip" -d "$TC/cmdtmp"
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
