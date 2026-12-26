export interface SiteImageAsset {
  readonly cloudinaryUrl: string;
  readonly fallbackPath: string;
  readonly width: number;
  readonly height: number;
}

export const SITE_IMAGES = {
  fatehSagarHero: {
    cloudinaryUrl:
      "https://res.cloudinary.com/diwgfzk6b/image/upload/v1798267282/jheelrakshak/site-assets/fateh-sagar-lake-udaipur.jpg",
    fallbackPath: "/images/fateh-sagar-lake-udaipur.jpeg",
    width: 1280,
    height: 720,
  },
  cityPalaceLogin: {
    cloudinaryUrl:
      "https://res.cloudinary.com/diwgfzk6b/image/upload/v1798267285/jheelrakshak/site-assets/city-palace-lake-pichola.jpg",
    fallbackPath: "/images/city-palace-lake-pichola.jpg",
    width: 563,
    height: 750,
  },
  jagMandirRegister: {
    cloudinaryUrl:
      "https://res.cloudinary.com/diwgfzk6b/image/upload/v1798267286/jheelrakshak/site-assets/jag-mandir-sunset.jpg",
    fallbackPath: "/images/jag-mandir-sunset.jpg",
    width: 500,
    height: 750,
  },
} as const satisfies Record<string, SiteImageAsset>;
