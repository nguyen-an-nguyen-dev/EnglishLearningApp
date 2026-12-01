export function arenaImageKey(url: string): string | undefined {
  return /^\/?arena\/(w-\d+\.jpg)(?:[?#].*)?$/.exec(url)?.[1];
}
