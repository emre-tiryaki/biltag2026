const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Plain logic (validation, quiz flow, profile options, worksheets) is shared with the web app
// straight from frontend/src, so both clients keep the same rules.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../frontend/src')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
