import { requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule<{ getSigningSha1(): string | null }>('FengleAppSignature');

/** SHA-1 (upper-case hex, no colons) of the key this installed app is signed with; null where unavailable (Expo Go, iOS). */
export function getSigningSha1(): string | null {
  try {
    return native?.getSigningSha1() ?? null;
  } catch {
    return null;
  }
}
