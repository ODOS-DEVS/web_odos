"use client";

import { useState } from "react";
import { isInGhana, type MapPin } from "@/libs/map-pin";

const REFUSALS: Record<number, string> = {
  1: "Location is blocked for this site. Allow it in your browser's settings, or put the pin on the map yourself.",
  2: "Your device couldn't find where you are. Put the pin on the map yourself.",
  3: "Finding you took too long. Try again, or put the pin on the map yourself.",
};

/** Asks the browser where the shopper is, once, when they press the button for it. */
export function useCurrentLocation(onFound: (pin: MapPin) => void) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) {
      setError(REFUSALS[2]);
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const pin = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy };
        if (isInGhana(pin)) onFound(pin);
        else setError("You seem to be outside Ghana. Put the pin on the map where the order should go.");
      },
      ({ code }) => {
        setLocating(false);
        setError(REFUSALS[code] ?? REFUSALS[2]);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  return { locate, locating, error };
}
