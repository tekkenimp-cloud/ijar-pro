#!/usr/bin/env node
/**
 * One-command release script for Ijar Pro (إيجار برو):
 * Usage: node scripts/release.mjs <newVersion> "<Arabic release notes>"
 * Example: node scripts/release.mjs 1.1.0 "إضافة تقارير جديدة وتحسين سرعة المزامنة"
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const newVersion = process.argv[2];
const releaseNotes = process.argv[3] || `الإصدار ${newVersion} - تحسينات عامة واستقرار أعلى لمنظومة إيجار برو.`;

if (!newVersion || !/^\d+\.\d+\.\d+$/.test(newVersion)) {
  console.error('Usage: node scripts/release.mjs <x.y.z> "<Arabic release notes>"');
  process.exit(1);
}

const extraPaths = [
  'C:\\Users\\anwra\\AppData\\Local\\Programs\\node-portable\\node-v22.23.5-win-x64',
  'C:\\Users\\anwra\\AppData\\Local\\Programs\\git-portable\\cmd',
  'C:\\Users\\anwra\\AppData\\Local\\Programs\\jdk-21\\jdk-21.0.13.1+2\\bin',
].filter((p) => fs.existsSync(p));

const baseEnv = {
  ...process.env,
  Path: `${extraPaths.join(';')};${process.env.Path || ''}`,
};

const run = (cmd, opts = {}) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: root, env: baseEnv, ...opts });
};

// 1. Bump package.json
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.version = newVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

// 2. Bump src/config/version.ts
const versionTsPath = path.join(root, 'src', 'config', 'version.ts');
let versionTs = fs.readFileSync(versionTsPath, 'utf8');
versionTs = versionTs.replace(/export const APP_VERSION = '[^']+';/, `export const APP_VERSION = '${newVersion}';`);
fs.writeFileSync(versionTsPath, versionTs, 'utf8');

// 3. Bump wrangler.jsonc LATEST_APP_VERSION
const wranglerPath = path.join(root, 'wrangler.jsonc');
if (fs.existsSync(wranglerPath)) {
  let wr = fs.readFileSync(wranglerPath, 'utf8');
  wr = wr.replace(/"LATEST_APP_VERSION":\s*"[^"]+"/, `"LATEST_APP_VERSION": "${newVersion}"`);
  fs.writeFileSync(wranglerPath, wr, 'utf8');
}

// 4. Bump android/app/build.gradle (versionCode + 1, versionName = newVersion)
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+(\d+)/, (_, n) => `versionCode ${Number(n) + 1}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${newVersion}"`);
  fs.writeFileSync(gradlePath, gradle, 'utf8');
}

// 5. Typecheck, test & build Web + PWA
run('npm run test');
run('npm run build');

// 6. Sync Capacitor & Build Signed Release APK
run('npx cap sync android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const jdk21Default = 'C:\\Users\\anwra\\AppData\\Local\\Programs\\jdk-21\\jdk-21.0.13.1+2';
const gradleEnv = { ...baseEnv };
if (process.platform === 'win32' && fs.existsSync(jdk21Default)) {
  gradleEnv.JAVA_HOME = jdk21Default;
}
run(`${gradlew} assembleRelease`, { cwd: path.join(root, 'android'), env: gradleEnv });

const apkSrc = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const apkOut = path.join(root, `Ijar-Pro-v${newVersion}.apk`);
fs.copyFileSync(apkSrc, apkOut);
fs.copyFileSync(apkSrc, path.join(root, 'dist', 'Ijar-Pro.apk'));

// 7. Deploy updated PWA + API + APK download to Cloudflare Pages (Account 2)
run('npx wrangler pages deploy dist --project-name=ijar-pro --branch=main --profile account2 --commit-dirty=true');

// 8. Commit version bump, push & publish GitHub Release with signed APK attached
run('git add package.json src/config/version.ts wrangler.jsonc android/app/build.gradle');
run(`git commit -m "chore(release): v${newVersion}"`);
run('git push');
run(`gh release create v${newVersion} "${apkOut}" --title "إيجار برو v${newVersion}" --notes "${releaseNotes.replace(/"/g, '\\"')}"`);

console.log(`\nRelease v${newVersion} published successfully (PWA + Cloudflare Worker + Android APK)!`);
