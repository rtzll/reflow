# Customize Reflow

Load `@rtzll/reflow/styles.css` first, then your application CSS. Reflow uses inherited CSS variables and data attributes; no theme provider or Tailwind setup is required.

## Cascade layers

Every Reflow rule sits in the `reflow` [cascade layer](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer). Your CSS overrides it without needing a more specific selector:

- Styles from Remix's `css()`, such as `<Button mix={css({ paddingInline: '20px' })}>`, sit in Remix's `rmx` layer, which comes after `reflow` when Reflow's stylesheet is linked in the head.
- CSS outside any layer always beats layered CSS, so your ordinary stylesheets win too.

That second point also applies to broad resets. An unlayered `button { padding: 0 }` or `a { color: inherit }` now beats Reflow's component styles. Put resets and base styles in a layer before `reflow`, and name the order once, before any stylesheet link:

```tsx
<head>
  <style>{'@layer base, reflow, rmx, app;'}</style>
  <link rel="stylesheet" href={libraryStyles} />
  <link rel="stylesheet" href={appStyles} />
</head>
```

```css
@layer base {
  * {
    box-sizing: border-box;
  }
  :where(a) {
    color: inherit;
  }
}
```

Layers keep the order in which a page first names them, which is why the statement comes first. The showcase does the same in its [document](../apps/web/app/document.tsx) and [stylesheet](../apps/web/app/public/site.css).

## Appearance

In the [showcase](https://reflow.christianrotzoll.com/), open **Appearance → Use this design**. Choose **New app** for a configured [starter](../packages/create-reflow/README.md#start-with-your-design), **Theme** for HTML and CSS, or **Agent** for a prompt containing the same settings. In an existing app, merge the attributes into your server-rendered `<html>`, keep your document language, and put the CSS after Reflow. Supply Inter and any selected local heading font. For Google Fonts, review the external stylesheet link before adding it to your head. Sound and alternate icons belong to the showcase.

Set attributes on the document's `<html>` element for app-wide defaults, or on a container for a local example:

```html
<html lang="en" data-theme="dark" data-density="compact" data-shape="rounded">
```

| Attribute | Values | Default |
| --- | --- | --- |
| `data-theme` | `system`, `light`, `dark` | System color scheme |
| `data-density` | `default`, `compact` | Default |
| `data-shape` | `rounded`, `pill`, `sharp` | Rounded |
| `data-hover` | `fluid`, `standard` | Fluid moving highlights |

An explicit component size overrides inherited density where supported. Keep application layout responsive independently of control density.

Set accent and font tokens in your stylesheet:

```css
:root {
  --rf-accent: #9061f9;
  --rf-font: system-ui, sans-serif;
  --rf-heading-font: var(--rf-font);
}

body {
  background: var(--rf-bg);
  color: var(--rf-fg);
  font-family: var(--rf-font);
}
```

The library declares an Inter-first font stack but does not bundle the showcase's font assets in the package. Supply your own fonts or use the system stack above. Accent affects accent treatments such as focus rings; it does not recolor every component. The [foundation stylesheet](../packages/reflow/src/foundations.css) defines surface, spacing, typography, radius, and motion tokens.

For text links, add `class="rf-link"` to a native anchor. The class uses the theme's foreground color and keeps the underline visible at rest. The underline strengthens on hover and keyboard focus.

## Motion and application state

Components respond to `prefers-reduced-motion`. Reduced motion limits movement; it does not promise that all color and opacity transitions disappear. Keep that preference intact when overriding motion tokens.

The showcase's preference panel, cookies, and share links belong to the app. Library consumers own preference controls and persistence. Apply saved values in the server-rendered document and use the same initial values in the browser. The [starter settings page](../examples/starter/app/public/settings.tsx) demonstrates the controls; its [controller](../examples/starter/app/actions/controller.tsx) reads URL preferences.

See [integration](integration.md) for stylesheet and browser-runtime setup, and [components](components.md) for the catalog and roadmap. Deliberate differences from Fluid Functionalism are listed in [scope](scope.md#deliberate-differences).
