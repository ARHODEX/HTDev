# DXCodeGlassTheme

Canonical name for the **admin glass** visual system (sign-in language). Coexists with **Disinab** on the public web app; do not rename Disinab surfaces to this.

## Atmosphere

- Soft primary **aura** (radial brand wash) over a light slate / deep navy base
- Optional **grid** overlay (auth / 404 full-bleed)
- Soft brand **orb** blur; short rise entrance (`dxc-signin-rise`) — no neon, no multi-layer chrome

## Plate

- Translucent **glass** shell: `bg-white/90` + `backdrop-blur-md` (light), `#0c1220`/88 (dark)
- **Hairline brand border**: `border-brand-500/20` (dark: `brand-400/25`)
- Radius **~22–24px** on the plate; controls slightly tighter
- Top hairline highlight + soft primary wash into the plate

## Brand & hierarchy

- Brand-first: DXCode mark → wordmark → kicker → status/title → muted line → actions
- RTL Persian copy; Outfit for Latin brand/numerals where used
- Light **and** dark variants required

## Reference surfaces

| Surface | Classes / component |
|---------|---------------------|
| Sign-in | `.dxc-signin` · `SignIn` |
| Premium 404 | `.dxc-signin` · `Error404` / locale `not-found` |
| Editor plate | `.dxc-editor-plate` · `DxcEditorPlate` |
| Analytics folio | `.dxc-analytics-folio` · `DxcAnalyticsFolio` |

## Code hooks

- Design-system id: `DXCodeGlassTheme` (JS: `DXCodeGlassTheme` in `dxcode-brand.tsx`)
- Additive root class: `.dxc-glass-theme` (does not replace surface classes)
- CSS custom property on that root: `--dxc-glass-theme: DXCodeGlassTheme`
- Styles live in `apps/admin/src/app/globals.css` under the DXCodeGlassTheme block
