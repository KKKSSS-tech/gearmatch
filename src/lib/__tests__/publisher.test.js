import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

const source = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules() })

describe('publisher readiness', () => {
  it('shows the stored planning price without fabricated retailer quotes', async () => {
    const { default: ResultCard } = await import('../../components/ResultCard.jsx')
    const { ja } = await import('../../i18n/ja.js')
    const html = renderToStaticMarkup(createElement(ResultCard, {
      item: { name: 'Test Camera', brand: 'Test', price: 100000 }, rank: 1,
      region: 'JP', condition: 'used', grade: ['A', 'B'], t: ja, lang: 'ja',
    }))
    expect(html).toContain('66,000')
    expect(html).not.toContain('price-amount')
    expect(html).not.toContain('price-summary-cheapest')
    expect(html).not.toContain('最安')
  })
  it('keeps verification metadata without unconditional ad requests on entry pages', () => {
    for (const file of ['index.html', 'public/about.html', 'public/guide.html', 'public/faq.html', 'public/en/about.html', 'public/en/guide.html', 'public/en/faq.html', 'public/field-guide.html', 'public/privacy.html']) {
      const html = source(file)
      expect(html).toContain('google-adsense-account')
      expect(html).not.toMatch(/<script[^>]+src="https:\/\/pagead2/)
    }
  })
  it('returns real 404s rather than rewriting every unknown URL to the finder', () => {
    expect(JSON.parse(source('vercel.json')).rewrites).toBeUndefined()
    expect(source('public/404.html')).toContain('noindex')
  })
  it('includes public static guidance and policy links in the HTML entry', () => {
    const html = source('index.html')
    expect(html).toContain('/field-guide.html')
    expect(html).toContain('/privacy.html')
    expect(html).toContain('リアルタイムに調べるサービスではありません')
  })
  it('uses the final www host consistently across canonical pages, sitemap, hreflang and robots', () => {
    const files = ['index.html', 'public/about.html', 'public/guide.html', 'public/faq.html',
      'public/en/about.html', 'public/en/guide.html', 'public/en/faq.html',
      'public/field-guide.html', 'public/privacy.html']
    const sitemap = source('public/sitemap.xml')
    for (const file of files) {
      const url = 'https://www.gearmatchworld.org/' + (file === 'index.html' ? '' : file.slice(7))
      const html = source(file)
      expect(html).toContain(`rel="canonical" href="${url}"`)
      expect(html).not.toContain('https://gearmatchworld.org/')
      expect(sitemap).toContain(`<loc>${url}</loc>`)
    }
    expect(source('public/robots.txt')).toContain('Sitemap: https://www.gearmatchworld.org/sitemap.xml')
  })
  it('distinguishes the Nikon Z50 generations, shows verified credit, and explains the real match score', async () => {
    const { default: ResultCard } = await import('../../components/ResultCard.jsx')
    const { PRODUCT_IMAGES } = await import('../../data/images.js')
    const { getImageSource, getVerifiedImageCredit, VERIFIED_IMAGE_CREDITS } = await import('../../data/imageCredits.js')
    const { en } = await import('../../i18n/en.js')
    expect(PRODUCT_IMAGES['Nikon Z50 II']).not.toBe(PRODUCT_IMAGES['Nikon Z50'])
    expect(VERIFIED_IMAGE_CREDITS['Nikon Z50 II'].license).toBe('CC0 1.0')
    for (const [name, image] of Object.entries(PRODUCT_IMAGES)) {
      expect(getImageSource(image), name).not.toBeNull()
    }
    for (const [name, credit] of Object.entries(VERIFIED_IMAGE_CREDITS)) {
      expect(getVerifiedImageCredit(name, PRODUCT_IMAGES[name])).toEqual(credit)
    }
    expect(getVerifiedImageCredit('Nikon Z50 II', PRODUCT_IMAGES['Nikon Z50'])).toBeNull()
    expect(getImageSource('https://example.com/wikipedia/commons/0/a/Test.jpg')).toBeNull()
    const html = renderToStaticMarkup(createElement(ResultCard, {
      item: { name: 'Nikon Z50 II', brand: 'Nikon', price: 100000, score: 3,
        matchBreakdown: [{ kind: 'purpose', points: 3 }, { kind: 'priority', key: 'lowLight', points: 0 }] },
      rank: 1, region: 'US', condition: 'new', t: en, lang: 'en',
    }))
    expect(html).toContain('Match points')
    expect(html).toContain(`<span>${en.priorityOptions.find((option) => option.value === 'lowLight').label}</span><span>+0</span>`)
    expect(html).toContain(en.matchScoreNote)
    expect(html).toContain('Nikon_Z50II_28_nov_2024e.jpg')
    expect(html).toContain('CC0 1.0')
  })
  it('renders match explanations and image source in all eight supported locales', async () => {
    const { default: ResultCard } = await import('../../components/ResultCard.jsx')
    const [{ ja }, { en }, { ko }, { zh }, { zhTW }, { es }, { fr }, { de }] = await Promise.all([
      import('../../i18n/ja.js'), import('../../i18n/en.js'), import('../../i18n/ko.js'),
      import('../../i18n/zh.js'), import('../../i18n/zh-TW.js'), import('../../i18n/es.js'),
      import('../../i18n/fr.js'), import('../../i18n/de.js'),
    ])
    for (const [lang, t] of Object.entries({ ja, en, ko, zh, 'zh-TW': zhTW, es, fr, de })) {
      const html = renderToStaticMarkup(createElement(ResultCard, {
        item: { name: 'Nikon Z50 II', brand: 'Nikon', price: 100000, score: 3,
          matchBreakdown: [{ kind: 'purpose', points: 3 }, { kind: 'priority', key: 'lowLight', points: 0 }] },
        rank: 1, region: 'JP', condition: 'new', t, lang,
      }))
      expect(html, lang).toContain(t.matchScoreTitle)
      expect(html, lang).toContain(t.matchPurpose)
      expect(html, lang).toContain(t.priorityOptions.find((option) => option.value === 'lowLight').label)
      expect(html, lang).not.toContain('undefined')
    }
  })
  it('uses file-bound source metadata and withholds disputed or incomplete product photos', async () => {
    const { PRODUCT_IMAGES } = await import('../../data/images.js')
    const { SOURCE_IMAGE_CREDITS } = await import('../../data/sourceImageCredits.js')
    const { getDisplayImageCredit, getVerifiedImageCredit, getImageSource } = await import('../../data/imageCredits.js')
    for (const [name, credit] of Object.entries(SOURCE_IMAGE_CREDITS)) {
      expect(getImageSource(PRODUCT_IMAGES[name])?.source, name).toBe(credit.source)
      expect(getDisplayImageCredit(name, PRODUCT_IMAGES[name])).toEqual(credit)
      expect(getVerifiedImageCredit(name, PRODUCT_IMAGES[name])).toBeNull()
      expect(credit.author).toBeTruthy()
      expect(credit.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//)
      expect(credit.license).toBeTruthy()
      expect(credit.author).not.toMatch(/[<>@]|https?:/)
    }
    const withheld = [
  "Sony α9 II",
  "Canon RF 70-200mm F4 L IS USM",
  "Canon EF 70-200mm F2.8L IS III USM",
  "Sony α6400",
  "Sony α6000",
  "Canon EOS R",
  "Canon EOS C300 Mark III",
  "Nikon Z6 II",
  "Nikon Z5",
  "Nikon D7500",
  "Panasonic LUMIX S5IIX",
  "Olympus M.Zuiko 45mm F1.8",
  "Olympus M.Zuiko 17mm F1.8",
  "Panasonic LUMIX G 20mm F1.7 II ASPH",
  "Canon EF 70-200mm F4L IS II USM",
  "Canon EF 85mm F1.4L IS USM",
  "Canon RF 70-200mm F2.8 L IS USM",
  "Canon RF 10-20mm F4 L IS STM",
  "NIKKOR Z DX 16-50mm f/3.5-6.3 VR",
  "Olympus M.Zuiko 12-40mm F2.8 PRO",
  "Canon EF 16-35mm F4L IS USM",
  "Canon EF 17-40mm F4L USM"
]
    for (const name of withheld) {
      expect(PRODUCT_IMAGES[name], name).toBeTruthy()
      expect(getDisplayImageCredit(name, PRODUCT_IMAGES[name]), name).toBeNull()
    }
    expect(getDisplayImageCredit('Sony α1', PRODUCT_IMAGES['Sony α1 II'])).toBeNull()
    expect(getDisplayImageCredit('Nikon Z50 II', PRODUCT_IMAGES['Nikon Z50'])).toBeNull()
    expect(Object.keys(PRODUCT_IMAGES).filter(name => !getDisplayImageCredit(name, PRODUCT_IMAGES[name])).sort()).toEqual([...withheld].sort())
  })
  it('renders credited photos and a placeholder for withheld photos', async () => {
    const { default: ResultCard } = await import('../../components/ResultCard.jsx')
    const { PRODUCT_IMAGES } = await import('../../data/images.js')
    const { en } = await import('../../i18n/en.js')
    const card = (name) => renderToStaticMarkup(createElement(ResultCard, {
      item: { name, brand: 'Sony', price: 100000 }, rank: 1, region: 'US', condition: 'new', t: en, lang: 'en',
    }))
    const shown = card('Sony α1 II')
    expect(shown).toContain(PRODUCT_IMAGES['Sony α1 II'])
    expect(shown).toContain('BobSmith810')
    expect(shown).toContain('CC BY 4.0')
    const withheld = card('Sony α9 II')
    expect(withheld).not.toContain(PRODUCT_IMAGES['Sony α9 II'])
    expect(withheld).not.toContain('card-image-credit')
    expect(withheld).toContain('card-photo')
    const { VERIFIED_IMAGE_CREDITS } = await import('../../data/imageCredits.js')
    for (const [name, credit] of Object.entries(VERIFIED_IMAGE_CREDITS)) {
      const html = card(name)
      expect(html).toContain(`href="${credit.source}"`)
      expect(html).toContain(`href="${credit.licenseUrl}"`)
      expect(html).toContain(credit.author)
    }
  })
  it('withholds the photo and its credit after an image load failure', async () => {
    vi.doMock('react', async (importOriginal) => ({ ...await importOriginal(), useState: () => [true, () => {}] }))
    try {
      const { default: ResultCard } = await import('../../components/ResultCard.jsx')
      const { en } = await import('../../i18n/en.js')
      const html = renderToStaticMarkup(createElement(ResultCard, {
        item: { name: 'Nikon Z50 II', brand: 'Nikon', price: 100000 }, rank: 1, region: 'US', condition: 'new', t: en, lang: 'en',
      }))
      expect(html).not.toContain('card-photo-img')
      expect(html).not.toContain('card-image-credit')
      expect(html).toContain('card-photo-icon')
    } finally {
      vi.doUnmock('react')
    }
  })
  it.each([null, '', 'denied', 'anything'])('does not load ads for consent %s', async (consent) => {
    vi.stubGlobal('localStorage', { getItem: () => consent })
    const appendChild = vi.fn()
    vi.stubGlobal('document', { head: { appendChild }, createElement: vi.fn() })
    const { loadAdSense } = await import('../thirdParty.js')
    loadAdSense()
    expect(appendChild).not.toHaveBeenCalled()
  })
  it('loads only once after explicit consent', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'granted' })
    const appendChild = vi.fn()
    vi.stubGlobal('document', { querySelector: () => null, head: { appendChild }, createElement: () => ({}) })
    const { loadAdSense } = await import('../thirdParty.js')
    loadAdSense(); loadAdSense()
    expect(appendChild).toHaveBeenCalledTimes(1)
  })
  it('does not create a manual unit when explicitly disabled', async () => {
    vi.stubEnv('VITE_ADSENSE_SLOT', 'disabled')
    vi.stubGlobal('localStorage', { getItem: () => 'granted' })
    const { default: AdSlot } = await import('../../components/AdSlot.jsx')
    expect(renderToStaticMarkup(createElement(AdSlot))).toBe('')
  })
  it('uses the verified publisher unit after explicit consent', async () => {
    vi.stubEnv('VITE_ADSENSE_SLOT', '')
    vi.stubGlobal('localStorage', { getItem: () => 'granted' })
    const { default: AdSlot } = await import('../../components/AdSlot.jsx')
    const html = renderToStaticMarkup(createElement(AdSlot))
    expect(html).toContain('data-ad-slot="9120553910"')
    expect(html).toContain('data-ad-client="ca-pub-9932958665424466"')
    expect(html).toContain('data-full-width-responsive="false"')
  })
  it('does not render the configured unit before consent', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null })
    const { default: AdSlot } = await import('../../components/AdSlot.jsx')
    expect(renderToStaticMarkup(createElement(AdSlot))).toBe('')
  })
})
