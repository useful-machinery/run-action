import evidence from "../release-evidence.json" with { type: "json" };

import { AdapterError } from "./errors.ts";

export type TargetTriple = keyof typeof evidence.archives;
export type ArchiveEvidence = (typeof evidence.archives)[TargetTriple];
export type ReleaseEvidence<Target extends string = TargetTriple> = Omit<
  typeof evidence,
  "archives"
> & {
  archives: Record<Target, ArchiveEvidence>;
};

export const PINNED_RELEASE: ReleaseEvidence = evidence;

export const PLATFORM_TARGETS: Readonly<Record<string, RegExp>> = {
  "Linux/X64": /^x86_64-unknown-linux-[a-z]+$/u,
  "Linux/ARM64": /^aarch64-unknown-linux-[a-z]+$/u,
  "macOS/ARM64": /^aarch64-apple-darwin$/u,
};

export function selectArchiveTarget<Target extends string>(
  runnerOS: string | undefined,
  runnerArch: string | undefined,
  targets: readonly Target[],
): Target | undefined {
  const pattern = PLATFORM_TARGETS[`${runnerOS ?? ""}/${runnerArch ?? ""}`];
  if (pattern === undefined) return undefined;
  const matches = targets.filter((target) => pattern.test(target));
  return matches.length === 1 ? matches[0] : undefined;
}

const pinnedTargets = Object.keys(PINNED_RELEASE.archives) as TargetTriple[];

export function selectTarget(
  runnerOS: string | undefined,
  runnerArch: string | undefined,
): TargetTriple | undefined {
  return selectArchiveTarget(runnerOS, runnerArch, pinnedTargets);
}

export type VersionSource = "bundled" | "requested" | "latest";

export type VersionSelection =
  | { kind: "bundled" }
  | { kind: "latest" }
  | { kind: "requested"; version: string };

// `MAJOR.MINOR.PATCH`, each part a decimal number without a leading zero.
const VERSION_SOURCE =
  "(?:0|[1-9][0-9]*)\\.(?:0|[1-9][0-9]*)\\.(?:0|[1-9][0-9]*)";
const VERSION_PATTERN = new RegExp(`^${VERSION_SOURCE}$`, "u");

// The `useful-version` grammar: pure, untrimmed, and checked
// before anything is downloaded.
export function parseVersionSelection(
  value: string | undefined,
): VersionSelection {
  if (value === undefined || value === "") return { kind: "bundled" };
  if (value === "latest") return { kind: "latest" };
  if (VERSION_PATTERN.test(value)) return { kind: "requested", version: value };
  throw new AdapterError("input_invalid");
}

export const RELEASE_REPOSITORY_URL = "https://github.com/useful-machinery/cli";
export const LATEST_RELEASE_URL = `${RELEASE_REPOSITORY_URL}/releases/latest`;
// The release page's redirect target; the tag's version obeys the same grammar.
export const LATEST_TAG_PATTERN = new RegExp(
  `^https://github\\.com/useful-machinery/cli/releases/tag/v(${VERSION_SOURCE})$`,
  "u",
);

export interface SelectedArchive {
  readonly name: string;
  readonly url: string;
  readonly rootDirectory: string;
}

export interface SelectedReleaseAssets {
  readonly checksumsUrl: string;
  readonly archives: Readonly<Record<TargetTriple, SelectedArchive>>;
}

// The executable a selected release's archives hold.
export const SELECTED_EXECUTABLE = "useful";

// Constructed names and URLs of a selected release.
export function selectedReleaseAssets(version: string): SelectedReleaseAssets {
  const base = `${RELEASE_REPOSITORY_URL}/releases/download/v${version}`;
  return {
    checksumsUrl: `${base}/SHA256SUMS`,
    archives: Object.fromEntries(
      pinnedTargets.map((target) => {
        const name = `${SELECTED_EXECUTABLE}-${version}-${target}.tar.gz`;
        return [
          target,
          {
            name,
            url: `${base}/${name}`,
            rootDirectory: `${SELECTED_EXECUTABLE}-${version}-${target}`,
          },
        ];
      }),
    ) as Record<TargetTriple, SelectedArchive>,
  };
}
