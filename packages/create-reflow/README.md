# create-reflow

Creates a Remix 3 app that uses [Reflow](https://github.com/rtzll/reflow) components.

```sh
pnpm create @rtzll/reflow my-app
cd my-app
pnpm dev
```

`npm create @rtzll/reflow my-app` works too. The app is a pnpm project, so the installer needs pnpm 12 and Node 26 LTS (26.15.1 or later).

Options:

- `-t, --template <starter|form|auth|minimal>`:
  - `starter` (default) — settings workspace with Sidebar, Select, Switch, CheckboxGroup, and Dialog.
  - `form` — native Remix 3 `POST` action with `FormData` validation, `Field`/`FieldSet` errors, masked `InputCopy`, and `@rtzll/reflow/core.css`.
  - `auth` — multi-step sign-up and MFA verification flow with `TopNav`, `Stepper`, `PasswordInput`, `OtpInput`, native Remix `POST` actions, and `@rtzll/reflow/core.css`.
  - `minimal` — lean single-page Remix 3 shell using `@rtzll/reflow/core.css`.
- `--css <styles|core>` — pick the full stylesheet (`styles.css`) or the smaller core bundle (`core.css`).
- `--no-install` — copy files without running `pnpm install`.

## Start with your design

In the [showcase](https://reflow.christianrotzoll.com/), choose **Appearance → Use this design → New app**, pick a template and copy the command. Change `my-app` to the directory you want.

```sh
pnpm create @rtzll/reflow my-app --template auth --theme dark --accent violet --shape pill --density compact
```

All templates accept these options:

| Flag | Values |
| --- | --- |
| `--theme` | `system`, `light`, `dark` |
| `--accent` | A showcase color name such as `violet` or a quoted hex color like `"#347AE0"` |
| `--shape` | `rounded`, `pill`, `sharp` |
| `--density` | `default`, `compact` |
| `--hover` | `fluid`, `standard` |
| `--font` | `inter`, `geist-serif`, or `"google:Playfair Display"` for a Google Fonts family |
| `--font-weight` | `auto` or a heading weight from `100` to `1000` in steps of `100` |

With any appearance flag, the generator writes the defaults to `app/actions/controller.tsx` and `app/public/starter.css`. It includes Inter and, when selected, Geist Serif with their SIL Open Font licenses. A `google:` family adds a request to Google Fonts; choose a weight available for that family. Icons and sound are showcase preferences. With no appearance flags the generator skips the font files.

Each release of this package creates apps for the Reflow version with the same number.

MIT. See LICENSE.
