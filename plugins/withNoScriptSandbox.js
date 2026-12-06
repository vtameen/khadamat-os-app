// Xcode blocks the React Native build scripts when User Script Sandboxing is on
// ("Sandbox: node deny file-read-data"). Turn it off on every build configuration.
const { withXcodeProject } = require('@expo/config-plugins');
module.exports = (config) => withXcodeProject(config, (c) => {
  const cfgs = c.modResults.pbxXCBuildConfigurationSection();
  for (const k of Object.keys(cfgs)) { const b = cfgs[k].buildSettings; if (b) b.ENABLE_USER_SCRIPT_SANDBOXING = 'NO'; }
  return c;
});
