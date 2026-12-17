const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;

  const appName = `${context.packager.appInfo.productFilename}.app`;
  const appPath = path.join(context.appOutDir, appName);

  // Check if already signed with a real Developer ID certificate
  try {
    const info = execFileSync('codesign', ['-dvv', appPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    if (info.includes('Authority=Developer ID')) {
      return;
    }
  } catch (_) {
    // Proceed to ad-hoc sign
  }

  console.log(`  • ad-hoc signing ${appPath}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
