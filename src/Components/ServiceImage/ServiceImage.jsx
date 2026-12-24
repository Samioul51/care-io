"use client";

import { useState } from "react";

const FALLBACK_IMAGE = "/placeholder.svg";

const ServiceImage = ({
  src,
  alt,
  className = "",
  width = 800,
  height = 500,
  priority = false,
}) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const resolvedSrc = src && failedSrc !== src ? src : FALLBACK_IMAGE;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- service images are DB-managed remote URLs
    <img
      src={resolvedSrc}
      alt={alt || "Care service"}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      className={className}
      onError={() => setFailedSrc(src || null)}
    />
  );
};

export default ServiceImage;
