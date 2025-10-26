"use client";

import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { useMemo } from "react";

export default function CareLocationsMap(props: {
  chiefComplaint?: string | null;
  diagnosis?: string | null;
  severity?: number;
  urgency?: string;
  encounterId?: string | null;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const center = useMemo(() => ({ lat: 35.2271, lng: -80.8431 }), []); // default to Charlotte, NC

  const sampleProviders = useMemo(
    () => [
      {
        id: "p1",
        name: "Atrium Health Uptown",
        position: { lat: 35.2279, lng: -80.8431 },
      },
      {
        id: "p2",
        name: "Novant Health Presbyterian",
        position: { lat: 35.2147, lng: -80.8277 },
      },
      {
        id: "p3",
        name: "Carolinas Medical Center",
        position: { lat: 35.2017, lng: -80.8390 },
      },
    ],
    []
  );

  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey || "",
    preventGoogleFontsLoading: true,
  });

  if (!apiKey) {
    return (
      <div className="h-[420px] w-full rounded-xl border-2 border-gray-200 bg-gray-50 flex items-center justify-center text-gray-500">
        Google Maps API key not set. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable map.
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="h-[420px] w-full rounded-xl border-2 border-gray-200 bg-gray-50 flex items-center justify-center text-gray-500">
        Loading map…
      </div>
    );
  }

  return (
    <div className="h-[420px] w-full overflow-hidden rounded-xl border-2 border-gray-200 bg-white">
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        center={center}
        zoom={11}
        options={{
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        }}
      >
        {sampleProviders.map((p) => (
          <Marker key={p.id} position={p.position} title={p.name} />
        ))}
      </GoogleMap>
    </div>
  );
}


