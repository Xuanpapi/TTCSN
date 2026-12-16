import { useEffect, useRef, useState } from 'react';

export default function SafeRoomImage({ src, fallbackSrc, onFallback, onError, ...props }) {
  const imageRef = useRef(null);
  const [displaySrc, setDisplaySrc] = useState(src);
  const [fallbackUsed, setFallbackUsed] = useState(false);

  useEffect(() => {
    if (imageRef.current) imageRef.current.style.visibility = '';
    setDisplaySrc(src);
    setFallbackUsed(false);
  }, [src]);

  const handleError = (event) => {
    if (!fallbackUsed && fallbackSrc && src !== fallbackSrc) {
      setFallbackUsed(true);
      setDisplaySrc(fallbackSrc);
      onFallback?.();
      return;
    }
    event.currentTarget.style.visibility = 'hidden';
    onError?.(event);
  };

  return <img {...props} ref={imageRef} src={displaySrc} onError={handleError} />;
}
