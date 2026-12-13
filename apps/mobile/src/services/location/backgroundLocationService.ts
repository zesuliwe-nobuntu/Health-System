
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// This name connects the background task registration to the
// startLocationUpdatesAsync and stopLocationUpdatesAsync functions.
export const BACKGROUND_LOCATION_TASK = 'ECP_BACKGROUND_LOCATION';

// We only keep the most recent GPS update on the device.
// This avoids creating an unbounded history of sensitive location data.
const LATEST_LOCATION_KEY = 'ecp_latest_crew_location';

// The shape of the location information saved locally.
export type SavedCrewLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};

// Register the task at module level so Expo can find it when the
// operating system delivers a background location update.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  BACKGROUND_LOCATION_TASK,
  async ({ data, error }) => {
    if (error) {
      // The background task can fail if the operating system
      // cannot provide a location update.
      console.error('Background GPS task error:', error.message);
      return;
    }

    const locations = data?.locations;

    if (!locations || locations.length === 0) {
      return;
    }

    // Use the newest location in the batch.
    const latestLocation = locations[locations.length - 1];

    const savedLocation: SavedCrewLocation = {
      latitude: latestLocation.coords.latitude,
      longitude: latestLocation.coords.longitude,
      accuracy: latestLocation.coords.accuracy,
      timestamp: latestLocation.timestamp,
    };

    try {
      // SecureStore saves the latest location securely on the device.
      // No coordinates are sent to the backend in this implementation.
      await SecureStore.setItemAsync(
        LATEST_LOCATION_KEY,
        JSON.stringify(savedLocation)
      );
    } catch (saveError) {
      console.error('Could not save the latest GPS location:', saveError);
    }
  }
);

/**
 * Requests the permissions needed for background GPS tracking.
 *
 * Foreground permission is requested first because background
 * permission cannot be granted without it.
 */
export async function requestBackgroundLocationPermissions(): Promise<boolean> {
  const foregroundPermission =
    await Location.requestForegroundPermissionsAsync();

  if (!foregroundPermission.granted) {
    return false;
  }

  const backgroundPermission =
    await Location.requestBackgroundPermissionsAsync();

  return backgroundPermission.granted;
}

/**
 * Starts background GPS collection.
 *
 * Call this only when the crew member has an active assignment.
 * Assignment acceptance and closure still need to be connected
 * to the confirmed backend workflow.
 */
export async function startBackgroundLocationTracking(): Promise<void> {
  const permissionsGranted =
    await requestBackgroundLocationPermissions();

  if (!permissionsGranted) {
    throw new Error(
      'Background location permission was not granted.'
    );
  }

  const alreadyTracking =
    await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK
    );

  // Avoid registering the same background task more than once.
  if (alreadyTracking) {
    return;
  }

  await Location.startLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK,
    {
      // Balanced accuracy helps reduce unnecessary battery usage.
      accuracy: Location.Accuracy.Balanced,

      // Request an update after approximately 60 seconds or 50 metres.
      timeInterval: 60_000,
      distanceInterval: 50,

      // Allow the operating system to batch background updates.
      deferredUpdatesInterval: 60_000,
      deferredUpdatesDistance: 50,

      // iOS can pause GPS updates when movement is unlikely.
      pausesUpdatesAutomatically: true,
      showsBackgroundLocationIndicator: true,

      // Android displays a persistent notification while tracking.
      ...(Platform.OS === 'android'
        ? {
            foregroundService: {
              notificationTitle: 'ECP location tracking',
              notificationBody:
                'Your location is being collected during an active emergency assignment.',
              killServiceOnDestroy: false,
            },
          }
        : {}),
    }
  );
}

/**
 * Stops background GPS collection.
 *
 * This should be called when the active assignment is closed
 * or when the crew workflow explicitly ends tracking.
 */
export async function stopBackgroundLocationTracking(): Promise<void> {
  const alreadyTracking =
    await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK
    );

  if (alreadyTracking) {
    await Location.stopLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK
    );
  }
}

/**
 * Checks whether the operating system currently has our
 * background GPS task registered.
 */
export async function isBackgroundLocationTracking(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK
  );
}

/**
 * Reads the most recent GPS update saved on this device.
 * Returns null when no background update has been received yet.
 */
export async function getLatestCrewLocation(): Promise<SavedCrewLocation | null> {
  const savedValue = await SecureStore.getItemAsync(
    LATEST_LOCATION_KEY
  );

  if (!savedValue) {
    return null;
  }

  try {
    return JSON.parse(savedValue) as SavedCrewLocation;
  } catch {
    return null;
  }
}
