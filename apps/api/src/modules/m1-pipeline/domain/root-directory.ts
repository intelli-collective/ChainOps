// The pipeline's root directory (decided in LATER-M1-001): a relative path of plain folder names,
// at most 200 characters. The wizard checks it, and the run checks it again before using it.

const ROOT_DIRECTORY = /^(?:\.\/?|(?:\.\/)?[\w.][\w.-]*(?:\/[\w.][\w.-]*)*\/?)$/;
export const ROOT_DIRECTORY_MAX_LENGTH = 200;

export function isRootDirectory(path: string): boolean {
  return (
    path.length <= ROOT_DIRECTORY_MAX_LENGTH &&
    ROOT_DIRECTORY.test(path) &&
    !path.split("/").includes("..")
  );
}
