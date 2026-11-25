import type { ReactNode } from "react";
import { DxCodeLogo } from "./dxcode-logo";
import { DxCodeWordmark } from "./dxcode-wordmark";

/** DXCodeGlassTheme surface id — matches admin sign-in language. */
export const DXCodeGlassTheme = "DXCodeGlassTheme" as const;
export const dxcGlassThemeClass = "dxc-glass-theme";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  kicker = "آموزش DXCode",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Small brand line under the wordmark (admin uses «پنل مدیریت»). */
  kicker?: string;
}) {
  return (
    <div
      className={`${dxcGlassThemeClass} dxc-signin dxc-signin--site`}
      data-dxc-glass-theme={DXCodeGlassTheme}
    >
      <div aria-hidden className="dxc-signin__aura" />
      <div aria-hidden className="dxc-signin__grid" />
      <div aria-hidden className="dxc-signin__orb" />

      <section
        className="dxc-signin__plate"
        aria-labelledby="auth-heading"
      >
        <div aria-hidden className="dxc-signin__plate-hairline" />
        <div aria-hidden className="dxc-signin__plate-wash" />

        <header className="dxc-signin__brand">
          <div className="dxc-signin__mark">
            <span aria-hidden className="dxc-signin__mark-glow" />
            <DxCodeLogo
              className="dxc-signin__logo"
              decorative
              bare={false}
            />
          </div>
          <DxCodeWordmark as="p" className="dxc-signin__wordmark">
            DXCode
          </DxCodeWordmark>
          <p className="dxc-signin__kicker">{kicker}</p>
          <h1 id="auth-heading" className="dxc-signin__title">
            {title}
          </h1>
          <p className="dxc-signin__subtitle">{subtitle}</p>
        </header>

        <div className="dxc-signin__body">
          {children}
          {footer ? <div className="dxc-signin__footer">{footer}</div> : null}
        </div>
      </section>
    </div>
  );
}
