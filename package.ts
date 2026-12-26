import { $ } from "bun";
import { cp, mkdir, rm } from "node:fs/promises";
import { buildHelper } from "./buildHelper";
import packageJson from "./package.json";

const NAME = "t3-page-feedback";
const RELEASE_PATH = "dist/release";
const STAGING_PATH = "dist/staging";
const PLATFORMS = ["darwin_arm64", "darwin_x64", "linux_arm64", "linux_x64"] as const;

async function packageFor(platform: (typeof PLATFORMS)[number]): Promise<void> {
  const [system, architecture] = platform.split("_");
  const folder = `${STAGING_PATH}/${platform}/${NAME}`;
  await mkdir(folder, { recursive: true });
  await cp("dist/extension", `${folder}/extension`, { recursive: true });
  await cp("LICENSE", `${folder}/LICENSE`);
  const helper = `${folder}/${NAME}`;
  await buildHelper(helper, `bun-${system}-${architecture}` as Bun.Build.CompileTarget);
  if (system === "darwin") {
    // Compiling adds the program to Bun after Bun was signed, and macOS refuses a signature that no longer matches.
    await $`codesign --force --sign - ${helper}`.quiet();
    await $`codesign --verify --strict ${helper}`;
  }
  const archive = `${NAME}_${packageJson.version}_${platform}.tar.gz`;
  await $`tar --no-xattrs -czf ${RELEASE_PATH}/${archive} -C ${STAGING_PATH}/${platform} ${NAME}`.env({
    ...process.env,
    COPYFILE_DISABLE: "1",
  });
}

if (process.platform !== "darwin") throw new Error("Package on macOS, because only it can sign the macOS helpers.");

await rm(RELEASE_PATH, { recursive: true, force: true });
await mkdir(RELEASE_PATH, { recursive: true });

await Promise.all(PLATFORMS.map(packageFor));
await rm(STAGING_PATH, { recursive: true });
await $`shasum -a 256 *.tar.gz > checksums.txt`.cwd(RELEASE_PATH);
console.log(await Bun.file(`${RELEASE_PATH}/checksums.txt`).text());
