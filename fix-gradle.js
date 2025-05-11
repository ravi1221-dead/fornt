const fs = require('fs');
const path = require('path');

// Fix for ExpoModulesCorePlugin.gradle
const pluginPath = path.join(__dirname, 'node_modules', 'expo-modules-core', 'android', 'ExpoModulesCorePlugin.gradle');
let content = fs.readFileSync(pluginPath, 'utf8');

// Replace the problematic line
content = content.replace(/components\.release/g, 'components.getByName("release")');

fs.writeFileSync(pluginPath, content);
console.log('Fixed ExpoModulesCorePlugin.gradle');