export const PACKAGE_ID_REGEX = /^[a-zA-Z0-9._-]+$/;
export const ADB_CREDENTIAL_DB_NAME = "ZeroInstallAndroidDebloater";
export const MAX_PRESET_BYTES = 1_048_576;

/**
 * Validates an Android package identifier to prevent shell command injection.
 */
export function assertValidPackageId(pkgId) {
  if (typeof pkgId !== "string" || !PACKAGE_ID_REGEX.test(pkgId)) {
    throw new Error(`Invalid Android package identifier: ${String(pkgId)}`);
  }
  return pkgId;
}

export const ADB_COMMANDS = {
  uninstall: (pkgId) => `pm uninstall -k --user 0 ${assertValidPackageId(pkgId)}`,
  disable: (pkgId) => `pm disable-user --user 0 ${assertValidPackageId(pkgId)}`,
  restore: (pkgId) => `cmd package install-existing ${assertValidPackageId(pkgId)}`,
};
