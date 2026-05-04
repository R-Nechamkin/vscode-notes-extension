import { DiskVault } from "../src/model/disk-vault";
import { CacheVault } from "../src/model/cache-vault";
import {
	runVaultTests,
	createDiskNote,
	createCacheNote,
	runCanvasVaultTests,
	createDiskCanvasNote,
	createCacheCanvasNote,
} from "./vault-suite";

runVaultTests("DiskVault", tmpDir => new DiskVault(tmpDir), createDiskNote);
runVaultTests("CacheVault", tmpDir => new CacheVault(tmpDir), createCacheNote);

runCanvasVaultTests("DiskVault", tmpDir => new DiskVault(tmpDir), createDiskNote, createDiskCanvasNote);
runCanvasVaultTests("CacheVault", tmpDir => new CacheVault(tmpDir), createCacheNote, createCacheCanvasNote);
