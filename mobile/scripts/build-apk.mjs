// Genera el APK de CUADRA en local (sin cuenta de Expo ni EAS).
//
//   npm run build:apk
//
// Requisitos: Node 20+, JDK 17 y el SDK de Android (variable ANDROID_HOME o la carpeta
// %LOCALAPPDATA%\Android\Sdk de Android Studio). El APK queda en mobile/dist/.
// Las claves de mobile/.env (Supabase y Gemini) se incluyen en la app al compilar.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const env = { ...process.env };

function findSdk() {
  const candidates = [
    env.ANDROID_HOME,
    env.ANDROID_SDK_ROOT,
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

const sdk = findSdk();
if (!sdk) {
  console.error('No se encontró el SDK de Android. Instala Android Studio o define ANDROID_HOME.');
  process.exit(1);
}
env.ANDROID_HOME = sdk;
env.ANDROID_SDK_ROOT = sdk;
console.log(`SDK de Android: ${sdk}`);

function run(cmd, args, cwd = root) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) {
    console.error(`\nFalló: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}

// 1. Genera la carpeta android/ a partir de app.json y los plugins (no se edita a mano ni se sube a Git).
run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install']);

// 2. Le dice a Gradle dónde está el SDK.
writeFileSync(join(root, 'android', 'local.properties'), `sdk.dir=${sdk.replace(/\\/g, '/')}\n`);

// 3. Compila el APK de release (firmado con la llave de depuración que genera Expo: sirve para instalar
//    directo en un celular; para Google Play hace falta una llave propia).
// Solo se compila para celulares (arm64-v8a) y emulador (x86_64): es mucho más rápido que las 4 arquitecturas.
// Se puede cambiar con la variable CUADRA_ABIS, por ejemplo "arm64-v8a,armeabi-v7a,x86_64".
const abis = env.CUADRA_ABIS || 'arm64-v8a,x86_64';
// R8 (ofuscar y reducir el código) viene activado en la plantilla de Expo, pero rompe ML Kit (OCR) en esta app.
// Se deja apagado; para probarlo encendido: CUADRA_MINIFY=true npm run build:apk
const minify = env.CUADRA_MINIFY === 'true';
run(
  isWin ? '.\\gradlew.bat' : './gradlew',
  ['assembleRelease', `-PreactNativeArchitectures=${abis}`, `-Pandroid.enableMinifyInReleaseBuilds=${minify}`],
  join(root, 'android'),
);

// 4. Copia el resultado a dist/ con el nombre de la versión.
const version = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.version;
const apk = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(apk)) {
  console.error(`No se encontró el APK en ${apk}`);
  process.exit(1);
}
mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, 'dist', `cuadra-${version}.apk`);
copyFileSync(apk, out);
console.log(`\nListo: ${out}`);
