"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import type { SiteImageAsset } from "@/lib/siteImages";

interface SiteImageProps extends Omit<ImageProps, "src" | "onError"> {
  asset: SiteImageAsset;
  onError?: ImageProps["onError"];
}

/**
 * Renders a Cloudinary-hosted site image and falls back seamlessly to the
 * original local public asset if the remote image fails to load.
 */
export function SiteImage({ asset, alt, onError, ...rest }: SiteImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const useFallback = failedUrl === asset.cloudinaryUrl;

  return (
    <Image
      {...rest}
      src={useFallback ? asset.fallbackPath : asset.cloudinaryUrl}
      alt={alt}
      onError={(event) => {
        if (!useFallback) {
          setFailedUrl(asset.cloudinaryUrl);
        }
        onError?.(event);
      }}
    />
  );
}
