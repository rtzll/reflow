import type { Handle, RemixNode } from 'remix/component'
import { ImportMap } from 'remix/component/server'
import type { getPageAssets } from './assets.ts'
import { accentCss, themeColorTags, type readSettings } from './public/site-settings.ts'
import { fontStylesheet, fontWeights } from './public/google-fonts.ts'
import { fontCatalog } from './public/google-font-catalog.ts'
import { ShowcaseIconSprite } from './public/icon-sprite.tsx'
import { routes } from './routes.ts'
import { SiteToaster } from './public/toaster-example.tsx'

interface DocumentProps {
  children: RemixNode
  assets: Awaited<ReturnType<typeof getPageAssets>>
  settings: ReturnType<typeof readSettings>
  title: string
  markdownHref?: string
  workspaceToaster?: boolean
  /** The requested page; link previews need absolute URLs. */
  url: URL
}

const description = 'Fluid components for Remix.'
const imageAlt =
  'Reflow. Fluid components for Remix. A switch, period selector, avatars, chart, volume slider and keyboard shortcut surround the logo.'

export function Document(handle: Handle<DocumentProps>) {
  return () => {
    const { assets, children, settings, title, url, markdownHref, workspaceToaster } = handle.props
    // Preference parameters only change the look, so the shared link drops them.
    const pageUrl = new URL(url.pathname, url.origin).href
    const imageUrl = new URL(assets.ogImage, url.origin).href
    const customFont = settings.font.startsWith('google:')
      ? fontCatalog.find((font) => font.n === settings.font.slice(7))
      : undefined
    return (
      <html
        lang="en"
        data-theme={settings.theme}
        data-density={settings.density}
        data-icons={settings.icons}
        data-shape={settings.shape}
        data-hover={settings.hover}
        data-accent={settings.accent}
        data-font={settings.font}
        data-font-weights={customFont ? fontWeights(customFont).join(',') : undefined}
        data-custom-font={settings.customFont}
        data-font-weight={settings.fontWeight}
        style={{
          '--rf-accent': accentCss(settings.accent),
          '--rf-heading-font': customFont ? JSON.stringify(customFont.n) : undefined,
          '--rf-heading-weight': settings.fontWeight !== 'auto' ? settings.fontWeight : undefined,
        }}
      >
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          {/* Names the layers before any stylesheet does: the page's resets
              (base) sit under Reflow, and Remix's css() styles (rmx) above it. */}
          <style>{'@layer base, reflow, rmx;'}</style>
          <meta name="color-scheme" content="light dark" />
          {themeColorTags(settings.theme).map((tag) => (
            <meta key={tag.media ?? 'theme'} name="theme-color" {...tag} />
          ))}
          <meta name="description" content={description} />
          <link rel="canonical" href={pageUrl} />
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="Reflow" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={pageUrl} />
          <meta property="og:image" content={imageUrl} />
          <meta property="og:image:type" content="image/png" />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:image:alt" content={imageAlt} />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:image" content={imageUrl} />
          <meta name="twitter:image:alt" content={imageAlt} />
          <link rel="icon" href={assets.favicon} type="image/svg+xml" />
          {markdownHref && <link rel="alternate" type="text/markdown" href={markdownHref} />}
          {(markdownHref || url.pathname === routes.gallery.href()) && (
            <link rel="describedby" href={routes.docsIndex.href()} />
          )}
          <title>{title}</title>
          {customFont && (
            <link id="reflow-custom-font" rel="stylesheet" href={fontStylesheet(customFont)} />
          )}
          <link
            rel="preload"
            href={assets.font}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
          {assets.stylesheets.map((href) => (
            <link key={href} rel="stylesheet" href={href} />
          ))}
          <ImportMap value={assets.entry.importMap} />
          {assets.entry.preloads.map((href) => (
            <link key={href} rel="modulepreload" href={href} />
          ))}
          <script type="module" src={assets.entry.href} />
        </head>
        <body>
          <ShowcaseIconSprite />
          <div data-rf-drawer-background>{children}</div>
          {!workspaceToaster && <SiteToaster />}
        </body>
      </html>
    )
  }
}
