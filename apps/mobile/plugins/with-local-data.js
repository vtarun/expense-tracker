const {
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");
const xml = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="root" path="."/><exclude domain="file" path="."/>
    <exclude domain="database" path="."/><exclude domain="sharedpref" path="."/>
    <exclude domain="external" path="."/>
  </cloud-backup>
  <device-transfer>
    <exclude domain="root" path="."/><exclude domain="file" path="."/>
    <exclude domain="database" path="."/><exclude domain="sharedpref" path="."/>
    <exclude domain="external" path="."/>
  </device-transfer>
</data-extraction-rules>
`;
module.exports = (config) => {
  config = withAndroidManifest(config, (value) => {
    const app = value.modResults.manifest.application[0].$;
    app["android:allowBackup"] = "false";
    app["android:fullBackupContent"] = "false";
    app["android:dataExtractionRules"] = "@xml/expense_data_extraction_rules";
    return value;
  });
  return withDangerousMod(config, [
    "android",
    async (value) => {
      const folder = path.join(
        value.modRequest.platformProjectRoot,
        "app/src/main/res/xml",
      );
      await fs.mkdir(folder, { recursive: true });
      await fs.writeFile(
        path.join(folder, "expense_data_extraction_rules.xml"),
        xml,
      );
      return value;
    },
  ]);
};
