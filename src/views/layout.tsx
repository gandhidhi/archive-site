import { raw } from "hono/html";
import type { Child } from "hono/jsx";

type LayoutProps = {
  title: string;
  siteName: string;
  repoUrl: string;
  description?: string;
  ogImage?: string;
  children: Child;
  scripts?: string[];
};

export function Layout({ title, siteName, repoUrl, description, ogImage, children, scripts = [] }: LayoutProps) {
  return (
    <>
      {raw("<!DOCTYPE html>")}
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="theme-color" content="#087f88" />
          <title>{title}</title>
          {description && <meta name="description" content={description} />}
          <meta property="og:title" content={title} />
          <meta property="og:site_name" content={siteName} />
          {description && <meta property="og:description" content={description} />}
          {ogImage && <meta property="og:image" content={ogImage} />}
          <meta name="twitter:card" content={ogImage ? "summary_large_image" : "summary"} />
          <link rel="stylesheet" href="/styles.css" />
        </head>
        <body>
          <a class="skip-link" href="#main">
            本文へスキップ
          </a>
          <header class="site-header" id="top">
            <a class="brand" href="/">
              <span class="brand-mark" aria-hidden="true">
                ?
              </span>
              <span class="brand-text">
                <span class="brand-name">{siteName}</span>
                <span class="brand-tagline">学生がつくったアーカイブサイトの一覧</span>
              </span>
            </a>
          </header>
          <main id="main">{children}</main>
          <footer class="site-footer">
            <div class="footer-inner">
              <a class="footer-brand" href="/">
                {siteName} ?
              </a>
              <div class="footer-github">
                <p class="footer-label">SOURCE CODE</p>
                <p>
                  このサイトのソースコードは GitHub で公開しています：
                  <a href={repoUrl} target="_blank" rel="noopener">
                    {repoUrl.replace("https://", "")}
                  </a>
                </p>
                <p class="footer-note">
                  GitHub は、コードを保管し、変更の履歴を残し、ほかの人と共有するための場所です。 このサイトは、GitHub
                  にコードを送る（push する）と、自動で組み立てられて公開されます。
                </p>
              </div>
            </div>
          </footer>
          {scripts.map((src) => (
            <script src={src} defer />
          ))}
        </body>
      </html>
    </>
  );
}
