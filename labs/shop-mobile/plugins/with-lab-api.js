const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");

// HTTP is only needed for a local lab server. Production requires HTTPS.
module.exports = function withLabApi(config) {
  if (process.env.EAS_BUILD_PROFILE === "production") return config;
  const hosts = new Set(["127.0.0.1", "10.0.2.2"]);
  const lan = process.env.EXPO_PUBLIC_LAB_HOST;
  if (lan) {
    if (!/^(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(lan)
        || lan.split(".").some((x) => Number(x) > 255)) {
      throw new Error("EXPO_PUBLIC_LAB_HOST must be a private IPv4 address");
    }
    hosts.add(lan);
  }
  withAndroidManifest(config, (mod) => {
    mod.modResults.manifest.application[0].$["android:networkSecurityConfig"] =
      "@xml/lab_network_security";
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const dir = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res/xml");
    await fs.mkdir(dir, { recursive: true });
    const domains = Array.from(hosts, (host) => '    <domain includeSubdomains="false">' + host + "</domain>").join("\n");
    await fs.writeFile(path.join(dir, "lab_network_security.xml"),
      '<network-security-config>\n  <base-config cleartextTrafficPermitted="false"/>\n' +
      '  <domain-config cleartextTrafficPermitted="true">\n' + domains +
      '\n  </domain-config>\n</network-security-config>\n');
    return mod;
  }]);
};
