import { Directory, File, Paths } from 'expo-file-system';
import { Dumbbell, ImageOff, RefreshCw } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { getExerciseImageUrl } from '../domain/exercise';
import { useTheme } from '../theme/ThemeContext';
import { fonts, radius } from '../theme/tokens';

const IMAGE_CACHE_FOLDER = 'exercise_images';
const DOWNLOAD_TIMEOUT_MS = 12000;

// Deduplicate concurrent downloads of the same relative image path
const inflightDownloads = new Map<string, Promise<string>>();

function getSafeCacheName(relativePath: string): string {
  return relativePath.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function getCacheDirectory(): Directory {
  const dir = new Directory(Paths.cache, IMAGE_CACHE_FOLDER);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

async function fetchAndCacheImage(relativePath: string): Promise<string> {
  if (/^file:\/\//i.test(relativePath)) {
    return relativePath;
  }

  const cacheDir = getCacheDirectory();
  const destFile = new File(cacheDir, getSafeCacheName(relativePath));

  if (destFile.exists) {
    try {
      if ((destFile.size ?? 0) > 100) {
        return destFile.uri;
      }
      destFile.delete();
    } catch {
      // Proceed to re-download
    }
  }

  const existingPromise = inflightDownloads.get(relativePath);
  if (existingPromise) return existingPromise;

  const url = getExerciseImageUrl(relativePath);
  const task = (async () => {
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error('Request timed out (12s)'));
        }, DOWNLOAD_TIMEOUT_MS);
      });

      const downloaded = await Promise.race([
        File.downloadFileAsync(url, destFile, { idempotent: true }),
        timeoutPromise,
      ]);

      if (!downloaded.exists || (downloaded.size ?? 0) <= 100) {
        try {
          downloaded.delete();
        } catch {
          // Ignore cleanup error
        }
        throw new Error('Empty image received');
      }

      return downloaded.uri;
    } catch (err) {
      try {
        if (destFile.exists) destFile.delete();
      } catch {
        // Ignore cleanup error
      }
      throw err;
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      inflightDownloads.delete(relativePath);
    }
  })();

  inflightDownloads.set(relativePath, task);
  return task;
}

function humanizeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('timed out')) return 'Timed out';
  if (lower.includes('network') || lower.includes('unable to resolve host') || lower.includes('failed to connect')) {
    return 'No connection';
  }
  if (lower.includes('404')) return 'Photo missing';
  return 'Load failed';
}

interface ExerciseImageProps {
  relativePath: string | null | undefined;
  variant?: 'card' | 'thumb';
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}

/**
 * Disk-cached exercise image loader with full transparency:
 * - Instant offline load if previously cached on device
 * - Visible loading spinner while fetching from GitHub
 * - 12s timeout + clear human-readable error state + Retry button on detail cards
 */
export function ExerciseImage({
  relativePath,
  variant = 'card',
  style,
  iconSize = 16,
}: ExerciseImageProps) {
  const { palette } = useTheme();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    relativePath ? 'loading' : 'error',
  );
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string>('No photo');
  const [attempt, setAttempt] = useState(0);
  const [opacity] = useState(() => new Animated.Value(0));

  const load = useCallback(() => {
    if (!relativePath) {
      setStatus('error');
      setErrorText('No photo');
      return;
    }
    let active = true;
    setStatus('loading');
    setErrorText('');
    opacity.setValue(0);

    void fetchAndCacheImage(relativePath)
      .then((uri) => {
        if (!active) return;
        setLocalUri(uri);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setLocalUri(null);
        setErrorText(humanizeError(err));
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [relativePath, attempt, opacity]);

  useEffect(() => {
    return load();
  }, [load]);

  const handleImageLoaded = () => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  const handleImageError = () => {
    if (localUri) {
      try {
        const bad = new File(localUri);
        if (bad.exists) bad.delete();
      } catch {
        // Ignore cleanup failure
      }
    }
    setLocalUri(null);
    setErrorText('Decode error');
    setStatus('error');
  };

  if (status === 'ready' && localUri) {
    return (
      <View style={[styles.fill, { backgroundColor: palette.bgElevated }, style]}>
        <Animated.Image
          source={{ uri: localUri }}
          style={[styles.fill, { opacity }]}
          resizeMode="cover"
          onLoad={handleImageLoaded}
          onError={handleImageError}
        />
      </View>
    );
  }

  if (variant === 'thumb') {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: palette.bgElevated },
          style,
        ]}
      >
        {status === 'loading' ? (
          <ActivityIndicator size="small" color={palette.inkMuted} />
        ) : (
          <Dumbbell size={iconSize} color={palette.inkMuted} strokeWidth={2.2} />
        )}
      </View>
    );
  }

  // Full transparent detail card state (loading or error + Retry)
  return (
    <View style={[styles.cardFallback, { backgroundColor: palette.bgElevated }, style]}>
      {status === 'loading' ? (
        <>
          <ActivityIndicator size="small" color={palette.accent} />
          <Text style={[styles.stateText, { color: palette.inkMuted }]}>Loading…</Text>
        </>
      ) : (
        <>
          <ImageOff size={18} color={palette.inkMuted} strokeWidth={2} />
          <Text style={[styles.stateText, { color: palette.inkSecondary }]}>{errorText}</Text>
          {relativePath ? (
            <Pressable
              onPress={() => setAttempt((a) => a + 1)}
              style={[
                styles.retryBtn,
                { backgroundColor: palette.bgSurface, borderColor: palette.borderStrong },
              ]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Retry loading photo"
            >
              <RefreshCw size={11} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.retryText, { color: palette.accent }]}>Retry</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: '100%',
    height: '100%',
  },
  center: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  stateText: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginTop: 2,
  },
  retryText: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
  },
});
