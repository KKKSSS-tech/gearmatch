import { SOURCE_IMAGE_CREDITS } from './sourceImageCredits.js'

// Curated metadata is separate from the generated PRODUCT_IMAGES map.
// These three file pages were individually checked; do not infer their credits for other files.
export const VERIFIED_IMAGE_CREDITS = {
  'Nikon Z50 II': {
    author: '昼落ち / Wikimedia Commons',
    source: 'https://commons.wikimedia.org/wiki/File:Nikon_Z50II_28_nov_2024e.jpg',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  'Nikon Z50': {
    author: 'Thilo Parg / Wikimedia Commons',
    source: 'https://commons.wikimedia.org/wiki/File:Nikon_Z_50_0.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  'Nikon D780': {
    author: 'Henry Söderlund / Wikipedia',
    source: 'https://en.wikipedia.org/wiki/File:Nikon_D780_body.jpg',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  },
}

// Link to the registered file itself, never guess an author or license.
// Both Wikimedia thumbnail URLs and original-file URLs contain the filename.
export function getImageSource(imageUrl) {
  try {
    const url = new URL(imageUrl)
    if (url.protocol !== 'https:' || !['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname)) return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts[0] !== 'wikipedia' || !['commons', 'en'].includes(parts[1])) return null
    const filename = parts[2] === 'thumb' ? parts[parts.length - 2] : parts[parts.length - 1]
    if (!filename || !/\.[a-z0-9]+$/i.test(filename)) return null
    const host = parts[1] === 'commons' ? 'commons.wikimedia.org' : 'en.wikipedia.org'
    return { source: `https://${host}/wiki/File:${filename}`, label: parts[1] === 'commons' ? 'Wikimedia Commons' : 'Wikipedia' }
  } catch {
    return null
  }
}

export function getVerifiedImageCredit(name, imageUrl) {
  const source = getImageSource(imageUrl)?.source
  const credit = VERIFIED_IMAGE_CREDITS[name]
  return credit?.source === source && source ? credit : null
}

// Source-reported metadata is distinct from individually checked credits.
// A stale, missing, or deliberately withheld credit must not display a photo.
export function getDisplayImageCredit(name, imageUrl) {
  const verified = getVerifiedImageCredit(name, imageUrl)
  if (verified) return verified
  const source = getImageSource(imageUrl)?.source
  const credit = SOURCE_IMAGE_CREDITS[name]
  return source && credit?.source === source ? credit : null
}
