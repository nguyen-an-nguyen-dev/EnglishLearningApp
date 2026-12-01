import { Asset } from 'expo-asset';

export async function loadArenaImage(moduleId: number): Promise<string> {
  return Asset.fromModule(moduleId).uri;
}
