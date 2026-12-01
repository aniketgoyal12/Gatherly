import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export type LocationMode = 'all' | 'gps' | 'city';

export interface GeoCoords {
  lat: number;
  lng: number;
}

export const POPULAR_CITIES = ['All Cities', 'New Delhi', 'Noida', 'Bengaluru', 'Mumbai'] as const;

interface LocationContextType {
  mode: LocationMode;
  city: string;
  coords: GeoCoords | null;
  radiusKm: number;
  selectedCategory: string;
  locating: boolean;
  locationError: string | null;
  locationTitle: string;
  locationSubtitle: string;
  setSelectedCategory: (cat: string) => void;
  setRadiusKm: (km: number) => void;
  selectCity: (cityName: string) => void;
  detectCurrentLocation: (onSuccess?: (coords: GeoCoords) => void) => void;
  setCustomCoords: (coords: GeoCoords, label?: string) => void;
  clearLocation: () => void;
  clearLocationError: () => void;
}

const STORAGE_KEY = 'gatherly_location_pref';

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<LocationMode>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.mode === 'gps' || parsed.mode === 'city') return parsed.mode;
      }
    } catch {
      // ignore
    }
    return 'all';
  });

  const [city, setCity] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.city) return parsed.city;
      }
    } catch {
      // ignore
    }
    return 'All Cities';
  });

  const [coords, setCoords] = useState<GeoCoords | null>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.coords?.lat && parsed.coords?.lng) return parsed.coords;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [radiusKm, setRadiusKmState] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.radiusKm === 'number') return parsed.radiusKm;
      }
    } catch {
      // ignore
    }
    return 50;
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [locating, setLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mode, city, coords, radiusKm })
      );
    } catch {
      // ignore storage failure
    }
  }, [mode, city, coords, radiusKm]);

  const selectCity = useCallback((cityName: string) => {
    setLocationError(null);
    if (!cityName || cityName === 'All Cities') {
      setMode('all');
      setCity('All Cities');
      setCoords(null);
    } else {
      setMode('city');
      setCity(cityName);
      setCoords(null);
    }
  }, []);

  const setRadiusKm = useCallback((km: number) => {
    setRadiusKmState(km);
  }, []);

  const setCustomCoords = useCallback((nextCoords: GeoCoords) => {
    setCoords(nextCoords);
    setCity('All Cities');
    setMode('gps');
    setLocationError(null);
  }, []);

  const detectCurrentLocation = useCallback((onSuccess?: (detected: GeoCoords) => void) => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported in this browser. Pick a city instead.');
      return;
    }

    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const detected = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(detected);
        setCity('All Cities');
        setMode('gps');
        setLocating(false);
        if (onSuccess) onSuccess(detected);
      },
      (geoErr) => {
        setLocating(false);
        setLocationError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission denied. Allow browser location or choose a city.'
            : 'Unable to detect GPS coordinates. Choose a city from the menu.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  const clearLocation = useCallback(() => {
    setMode('all');
    setCity('All Cities');
    setCoords(null);
    setLocationError(null);
  }, []);

  const clearLocationError = useCallback(() => {
    setLocationError(null);
  }, []);

  const locationTitle =
    mode === 'gps' && coords
      ? 'Current Location'
      : mode === 'city' && city !== 'All Cities'
      ? city
      : 'All Locations';

  const locationSubtitle =
    mode === 'gps' && coords
      ? radiusKm > 0
        ? `Within ${radiusKm} km`
        : 'Nearest first'
      : mode === 'city'
      ? 'India · City Filter'
      : 'Select city or GPS';

  return (
    <LocationContext.Provider
      value={{
        mode,
        city,
        coords,
        radiusKm,
        selectedCategory,
        locating,
        locationError,
        locationTitle,
        locationSubtitle,
        setSelectedCategory,
        setRadiusKm,
        selectCity,
        detectCurrentLocation,
        setCustomCoords,
        clearLocation,
        clearLocationError,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationFilter = (): LocationContextType => {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationFilter must be used within a LocationProvider');
  }
  return ctx;
};
