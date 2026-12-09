"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

/**
 * Camera-based barcode scanner. Runs entirely in the browser via ZXing —
 * no API key, no network call for the scan itself. Once a barcode number
 * is decoded, `onDetected` is called with that number so the caller can
 * look it up against a product database (Open Food Facts, here).
 */
export default function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    const video = videoRef.current;
    let stopped = false;
    let controls: { stop: () => void } | undefined;

    function releaseCamera() {
      try {
        controls?.stop();
      } catch {
        // ZXing can throw if the scan loop already ended.
      }
      const stream = video?.srcObject;
      if (stream instanceof MediaStream) {
        for (const track of stream.getTracks()) track.stop();
      }
      if (video) video.srcObject = null;
    }

    reader
      .decodeFromVideoDevice(undefined, video ?? undefined, (result, err, ctrl) => {
        controls = ctrl;
        if (stopped) {
          releaseCamera();
          return;
        }
        if (result) {
          stopped = true;
          setScanning(false);
          releaseCamera();
          onDetected(result.getText());
        }
        // `err` fires continuously while no barcode is in frame — that's
        // normal ZXing behavior, not a real error, so it's ignored here.
      })
      .then((ctrl) => {
        controls = ctrl;
        // Camera often starts *after* the user has already left the page.
        // If cleanup ran first, shut the stream down now.
        if (stopped) releaseCamera();
      })
      .catch((e) => {
        setError(
          e instanceof Error
            ? `Couldn't access the camera: ${e.message}`
            : "Couldn't access the camera. Check your browser's camera permission for this site."
        );
      });

    return () => {
      stopped = true;
      releaseCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return <p className="alert-error">{error}</p>;
  }

  return (
    <div>
      <video ref={videoRef} className="w-full max-w-sm overflow-hidden rounded-2xl bg-ink shadow-card ring-4 ring-brand/15" muted playsInline />
      {scanning && <p className="mt-2 text-xs text-ink/60">Point the camera at a barcode.</p>}
    </div>
  );
}
