/** Keeps what the helper did for a problem report. */
export interface IHelperLog {
  write(entry: string): void;
}
