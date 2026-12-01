// Prevention Guide content (R10.1-R10.4): plain data, one consistent shape per platform.

export interface PreventionSection {
  title: string;
  steps: string[];
}

export const MAX_STEP_LENGTH = 100;

export const ANDROID_SECTIONS: PreventionSection[] = [
  {
    title: 'Stop your camera tagging location',
    steps: [
      'Open the Camera app.',
      'Tap the gear icon to open settings.',
      'Turn off Location tags (Samsung: Location tags; Pixel: Save location).',
      'Names vary by phone, so look for "location" in the camera settings.',
    ],
  },
  {
    title: "Revoke the camera app's location permission",
    steps: [
      'Open Settings, then tap Apps.',
      'Tap Camera, then Permissions.',
      'Tap Location, then choose Don\'t allow.',
      'Menu names vary by phone.',
    ],
  },
  {
    title: 'Strip location when you share',
    steps: [
      'Samsung: open the share sheet and turn on Remove location data.',
      'Google Photos: open Settings, then Sharing.',
      'Turn on Remove geo location.',
      'Names vary by phone and app version.',
    ],
  },
  {
    title: 'Check a photo before you post',
    steps: [
      'Upload it to Exifear first.',
      "If the ghost's eye glows red, it still has GPS.",
      'If the eye is dim, no GPS location was found in it.',
    ],
  },
];

export const IPHONE_SECTIONS: PreventionSection[] = [
  {
    title: 'Stop your camera tagging location',
    steps: [
      'Open Settings.',
      'Tap Privacy & Security, then Location Services.',
      'Tap Camera.',
      'Choose Never.',
    ],
  },
  {
    title: "Revoke the camera app's location permission",
    steps: [
      'Open Settings, then tap Privacy & Security.',
      'Tap Location Services, then Camera.',
      'Choose Never.',
      'Menu names vary by iOS version.',
    ],
  },
  {
    title: 'Strip location when you share',
    steps: [
      'Open the photo and tap the Share button.',
      'Tap Options at the top of the share sheet.',
      'Turn off Location, then tap Done.',
      'Names vary by iOS version.',
    ],
  },
  {
    title: 'Check a photo before you post',
    steps: [
      'Upload it to Exifear first.',
      "If the ghost's eye glows red, it still has GPS.",
      'If the eye is dim, no GPS location was found in it.',
    ],
  },
];
