import { DiskVault } from "../src/model/disk-vault";
import { CacheVault } from "../src/model/cache-vault";
import { runVaultTests, createDiskNote, createCacheNote } from "./vault-suite";

runVaultTests("DiskVault", tmpDir => new DiskVault(tmpDir), createDiskNote);
runVaultTests("CacheVault", () => new CacheVault(), createCacheNote);
