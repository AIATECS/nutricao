#!/bin/sh
# Monta e assina a ponte. Usa javac, aapt2, dalvik-exchange (dx), zipalign e apksigner.
# ANDROID_JAR: plataforma 35 (classes do Health Connect). RES_JAR: qualquer plataforma que o aapt2 local consiga ler (aqui, a 23).
# CHAVE e SENHA_CHAVE: assinatura, guardada fora do repositório.
set -e; cd "$(dirname "$0")"; J="${ANDROID_JAR:?}"; R="${RES_JAR:-$J}"; T=$(mktemp -d); mkdir -p "$T/classes"
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -o "$T/base.apk" -I "$R" --manifest AndroidManifest.xml --min-sdk-version 34 --target-sdk-version 35 "$T/res.zip"
javac --release 8 -Xlint:-options -encoding UTF-8 -cp "$J" -d "$T/classes" $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
(cd "$T" && zip -q base.apk classes.dex)
zipalign -f -p 4 "$T/base.apk" "$T/alinhado.apk"
apksigner sign --ks "${CHAVE:?}" --ks-pass "pass:${SENHA_CHAVE:?}" --v4-signing-enabled false --out ponte.apk "$T/alinhado.apk"
rm -rf "$T"; echo "ponte.apk pronto"
