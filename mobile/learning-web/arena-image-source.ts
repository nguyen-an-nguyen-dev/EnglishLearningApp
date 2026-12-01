import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

export async function loadArenaImage(moduleId: number): Promise<string> {
  const asset = await Asset.fromModule(moduleId).downloadAsync();
  if (!asset.localUri) throw new Error('Arena image is unavailable');
  return `data:image/jpeg;base64,${await new File(asset.localUri).base64()}`;
}
