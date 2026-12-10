import { extname, resolve } from "node:path";
import { constants } from "node:zlib";

import tailwindcss from "@tailwindcss/vite";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { defineConfig, type UserConfig } from "vite";
import { compression, defineAlgorithm } from "vite-plugin-compression2";
import { sri } from "vite-plugin-sri3";

import pkg from "./package.json" with { type: "json" };
import assetContentVersion from "./plugins/vite-plugin-asset-content-version.ts";
import cleanupGeneratedCssComments from "./plugins/vite-plugin-cleanup-generated-css-comments.ts";
import tailwindcssMangleSignaturesPlugin from "./plugins/vite-plugin-tailwindcss-mangle-signatures.ts";
import thymeleafMinify from "./plugins/vite-plugin-thymeleaf-minify.ts";

// Build scope controls which theme asset set is emitted, such as the full bundle, tiny injections, or all-tiny.
const BUILD_SCOPES = ["all", "tiny-injection", "tiny"] as const;
type BuildScope = (typeof BUILD_SCOPES)[number];
// Precompress profile controls which pre-generated compressed assets are emitted alongside the build output.
const BUILD_PRECOMPRESS_OPTIONS = ["br-only", "all", "none"] as const;
type BuildPrecompressOption = (typeof BUILD_PRECOMPRESS_OPTIONS)[number];
// "minify" minimizes final artifact shape, including short asset names and Tailwind class mangling.
const BUILD_OUTPUT_OPTIONS = ["minify", "original"] as const;
type BuildOutputOption = (typeof BUILD_OUTPUT_OPTIONS)[number];
// Build modes select fixed presets for scope, precompress, output, and manifest.
const BUILD_MODES = ["default", "preview-for-docs", "dev", "full", "tiny"] as const;
type BuildMode = (typeof BUILD_MODES)[number];
type BuildEntryMap = Record<string, string>;
interface BuildModeConfig {
  scope: BuildScope;
  precompress: BuildPrecompressOption;
  output: BuildOutputOption;
  manifest: boolean;
  "extra-entries"?: BuildEntryMap;
}

const FONT_ASSET_EXTENSIONS = new Set([".woff", ".woff2", ".ttf"]);

function pickEnvValue<T extends string>(value: string | undefined, allowedValues: readonly T[], fallback: T): T {
  if (typeof value === "string") {
    const matchedValue = allowedValues.find((allowedValue) => allowedValue === value);

    if (matchedValue !== undefined) {
      return matchedValue;
    }
  }

  return fallback;
}

function getBuildInputs(extraEntries: BuildEntryMap = {}): BuildEntryMap {
  return {
    // pages
    archives: resolve(import.meta.dirname, "src/templates/archives.html"),
    author: resolve(import.meta.dirname, "src/templates/author.html"),
    categories: resolve(import.meta.dirname, "src/templates/categories.html"),
    category: resolve(import.meta.dirname, "src/templates/category.html"),
    index: resolve(import.meta.dirname, "src/templates/index.html"),
    layout: resolve(import.meta.dirname, "src/templates/layout.html"),
    links: resolve(import.meta.dirname, "src/templates/links.html"),
    moment: resolve(import.meta.dirname, "src/templates/moment.html"),
    moments: resolve(import.meta.dirname, "src/templates/moments.html"),
    page: resolve(import.meta.dirname, "src/templates/page.html"),
    "page-like-post-style": resolve(import.meta.dirname, "src/templates/page-like-post-style.html"),
    photos: resolve(import.meta.dirname, "src/templates/photos.html"),
    post: resolve(import.meta.dirname, "src/templates/post.html"),
    tag: resolve(import.meta.dirname, "src/templates/tag.html"),
    tags: resolve(import.meta.dirname, "src/templates/tags.html"),
    friends: resolve(import.meta.dirname, "src/templates/friends.html"),
    error: resolve(import.meta.dirname, "src/templates/error/error.html"),
    // components
    "components-category-tree": resolve(import.meta.dirname, "src/templates/components/category-tree/template.html"),
    "components-moment-video-modal": resolve(
      import.meta.dirname,
      "src/templates/components/moment-video-modal/template.html",
    ),
    "components-pagination": resolve(import.meta.dirname, "src/templates/components/pagination/template.html"),
    "components-list-post-simple": resolve(
      import.meta.dirname,
      "src/templates/components/list-post-simple/template.html",
    ),
    "components-list-post-summary": resolve(
      import.meta.dirname,
      "src/templates/components/list-post-summary/template.html",
    ),
    "components-list-friends-summary": resolve(
      import.meta.dirname,
      "src/templates/components/list-friends-summary/template.html",
    ),
    "components-list-moment-summary": resolve(
      import.meta.dirname,
      "src/templates/components/list-moment-summary/template.html",
    ),
    "components-mermaid-injection": resolve(
      import.meta.dirname,
      "src/templates/components/mermaid-injection/template.html",
    ),
    "components-instantpage-injection": resolve(
      import.meta.dirname,
      "src/templates/components/instantpage-injection/template.html",
    ),
    "components-custom-font-face-style": resolve(
      import.meta.dirname,
      "src/templates/components/custom-font-face-style/template.html",
    ),
    "components-font-cjk-serif": resolve(import.meta.dirname, "src/templates/components/font-cjk-serif/template.html"),
    "components-custom-color-schema-style": resolve(
      import.meta.dirname,
      "src/templates/components/custom-color-schema-style/template.html",
    ),
    "components-custom-color-schema-config": resolve(
      import.meta.dirname,
      "src/templates/components/custom-color-schema-config/template.html",
    ),
    "components-custom-cursor-style": resolve(
      import.meta.dirname,
      "src/templates/components/custom-cursor-style/template.html",
    ),
    "components-cursor-clay-style": resolve(
      import.meta.dirname,
      "src/templates/components/cursor-clay-style/template.html",
    ),
    "components-click-effect": resolve(import.meta.dirname, "src/templates/components/click-effect/template.html"),
    "components-header-logo-style": resolve(
      import.meta.dirname,
      "src/templates/components/header-logo-style/template.html",
    ),
    "components-header": resolve(import.meta.dirname, "src/templates/components/header/template.html"),
    "components-halo-comment-widget": resolve(
      import.meta.dirname,
      "src/templates/components/halo-comment-widget/template.html",
    ),
    "components-halo-search-widget": resolve(
      import.meta.dirname,
      "src/templates/components/halo-search-widget/template.html",
    ),
    "components-color-scheme-light": resolve(
      import.meta.dirname,
      "src/templates/components/color-scheme-light/template.html",
    ),
    "components-color-scheme-dark": resolve(
      import.meta.dirname,
      "src/templates/components/color-scheme-dark/template.html",
    ),
    "components-color-scheme-auto": resolve(
      import.meta.dirname,
      "src/templates/components/color-scheme-auto/template.html",
    ),
    "components-style-footer-sidebar": resolve(
      import.meta.dirname,
      "src/templates/components/style-footer-sidebar/template.html",
    ),
    "components-text-size-small": resolve(
      import.meta.dirname,
      "src/templates/components/text-size-small/template.html",
    ),
    "components-text-size-normal": resolve(
      import.meta.dirname,
      "src/templates/components/text-size-normal/template.html",
    ),
    "components-text-size-large": resolve(
      import.meta.dirname,
      "src/templates/components/text-size-large/template.html",
    ),
    "components-toc-max-width-style": resolve(
      import.meta.dirname,
      "src/templates/components/toc-max-width-style/template.html",
    ),
    "components-inline-code-style": resolve(
      import.meta.dirname,
      "src/templates/components/inline-code-style/template.html",
    ),
    "components-dark-content-text-style": resolve(
      import.meta.dirname,
      "src/templates/components/dark-content-text-style/template.html",
    ),
    "components-upvote-runtime": resolve(import.meta.dirname, "src/templates/components/upvote-runtime/template.html"),
    "components-paragraph-first-line-indent-style": resolve(
      import.meta.dirname,
      "src/templates/components/paragraph-first-line-indent-style/template.html",
    ),
    "components-performance-monitor": resolve(
      import.meta.dirname,
      "src/templates/components/performance-monitor/template.html",
    ),
    "components-quote-fetcher": resolve(import.meta.dirname, "src/templates/components/quote-fetcher/template.html"),
    "components-layout-max-width-style": resolve(
      import.meta.dirname,
      "src/templates/components/layout-max-width-style/template.html",
    ),
    "components-layout-min-width-style": resolve(
      import.meta.dirname,
      "src/templates/components/layout-min-width-style/template.html",
    ),
    "components-layout-content-width-style": resolve(
      import.meta.dirname,
      "src/templates/components/layout-content-width-style/template.html",
    ),
    "components-layout-table-bottom-border-style": resolve(
      import.meta.dirname,
      "src/templates/components/layout-table-bottom-border-style/template.html",
    ),
    "components-layout-heading-paragraph-margin-style": resolve(
      import.meta.dirname,
      "src/templates/components/layout-heading-paragraph-margin-style/template.html",
    ),
    "components-heading-anchor-symbol-style": resolve(
      import.meta.dirname,
      "src/templates/components/heading-anchor-symbol-style/template.html",
    ),
    "components-heading-anchor-svg": resolve(
      import.meta.dirname,
      "src/templates/components/heading-anchor-svg/template.html",
    ),
    "components-photo-list-item": resolve(
      import.meta.dirname,
      "src/templates/components/photo-list-item/template.html",
    ),
    "components-meta-theme-color": resolve(
      import.meta.dirname,
      "src/templates/components/meta-theme-color/template.html",
    ),
    "components-theme-dark": resolve(import.meta.dirname, "src/templates/components/theme-dark/template.html"),
    "components-theme-light": resolve(import.meta.dirname, "src/templates/components/theme-light/template.html"),
    "components-theme-dark-blue": resolve(
      import.meta.dirname,
      "src/templates/components/theme-dark-blue/template.html",
    ),
    "components-theme-light-blue": resolve(
      import.meta.dirname,
      "src/templates/components/theme-light-blue/template.html",
    ),
    "components-theme-light-gray": resolve(
      import.meta.dirname,
      "src/templates/components/theme-light-gray/template.html",
    ),
    "components-theme-dark-gray": resolve(
      import.meta.dirname,
      "src/templates/components/theme-dark-gray/template.html",
    ),
    "components-theme-auto-gray": resolve(
      import.meta.dirname,
      "src/templates/components/theme-auto-gray/template.html",
    ),
    "components-theme-auto": resolve(import.meta.dirname, "src/templates/components/theme-auto/template.html"),
    "components-theme-auto-blue": resolve(
      import.meta.dirname,
      "src/templates/components/theme-auto-blue/template.html",
    ),
    "components-menu": resolve(import.meta.dirname, "src/templates/components/menu/template.html"),
    "components-theme-toggle-button": resolve(
      import.meta.dirname,
      "src/templates/components/theme-toggle-button/template.html",
    ),
    "components-share": resolve(import.meta.dirname, "src/templates/components/share/template.html"),
    "components-base-layout": resolve(import.meta.dirname, "src/templates/components/base-layout/template.html"),
    "components-footer-sidebar": resolve(import.meta.dirname, "src/templates/components/footer-sidebar/template.html"),
    "components-footer-bottom-content": resolve(
      import.meta.dirname,
      "src/templates/components/footer-bottom-content/template.html",
    ),
    "components-footer-nav-page-like-post-style": resolve(
      import.meta.dirname,
      "src/templates/components/footer-nav-page-like-post-style/template.html",
    ),
    "components-nav-page-like-post-style": resolve(
      import.meta.dirname,
      "src/templates/components/nav-page-like-post-style/template.html",
    ),
    "components-footer-nav-post": resolve(
      import.meta.dirname,
      "src/templates/components/footer-nav-post/template.html",
    ),
    "components-nav-post": resolve(import.meta.dirname, "src/templates/components/nav-post/template.html"),
    ...extraEntries,
  };
}

const BUILD_MODE_CONFIGS: Record<BuildMode, BuildModeConfig> = {
  default: {
    scope: "all",
    precompress: "br-only",
    output: "minify",
    manifest: false,
  },
  "preview-for-docs": {
    scope: "tiny",
    precompress: "none",
    output: "original",
    manifest: true,
    "extra-entries": {
      "runtime-page-error": resolve(import.meta.dirname, "src/templates/_runtime/pages/error/index.ts"),
    },
  },
  dev: {
    scope: "all",
    precompress: "none",
    output: "original",
    manifest: true,
  },
  full: {
    scope: "all",
    precompress: "all",
    output: "minify",
    manifest: false,
  },
  tiny: {
    scope: "tiny",
    precompress: "none",
    output: "minify",
    manifest: false,
  },
};

export default defineConfig((): UserConfig => {
  const buildMode = pickEnvValue<BuildMode>(process.env.BUILD_MODE, BUILD_MODES, "default");
  const themeBase = "/themes/halo-theme-clay/";
  const {
    manifest: buildManifest,
    output: outputOption,
    precompress: precompressOption,
    scope: buildScope,
    "extra-entries": extraEntries = {},
  } = BUILD_MODE_CONFIGS[buildMode];
  const useTinyFont = buildScope === "tiny";
  const useTinyInjection = buildScope === "tiny-injection" || buildScope === "tiny";
  const input = getBuildInputs(extraEntries);

  const precompressAlgorithms =
    precompressOption === "none"
      ? []
      : [
          defineAlgorithm("brotliCompress", {
            params: {
              [constants.BROTLI_PARAM_QUALITY]: 11,
            },
          }),
          ...(precompressOption === "all"
            ? [
                defineAlgorithm("gzip", { level: 9 }),
                defineAlgorithm("zstandard", {
                  params: {
                    [constants.ZSTD_c_compressionLevel]: 19,
                  },
                }),
              ]
            : []),
        ];

  return {
    root: resolve(import.meta.dirname, "src/templates/"),
    base: themeBase,
    resolve: {
      alias: {
        "@runtime": resolve(import.meta.dirname, "src/templates/_runtime"),
        "$clay-font-family": resolve(
          import.meta.dirname,
          useTinyFont
            ? "src/templates/_runtime/global/fonts/font-family.tiny.css"
            : "src/templates/_runtime/global/fonts/font-family.css",
        ),
        // tiny 的字体栈只写系统族名，一个 webfont 都不引（Source Serif 4 也不在里面）。
        // 自托管的 CJK 衬线必须跟着一起去掉：族名没人引用，@font-face 却照样声明，
        // 结果是 tiny 构建产出 2.8 MB 的 woff2 分片和 24 KB 的 @font-face 表，
        // 一个字形也匹配不上——最小资产集反而付了全额字体成本。
        "$font-cjk-serif": resolve(
          import.meta.dirname,
          useTinyFont
            ? "src/templates/components/font-cjk-serif/index.tiny.ts"
            : "src/templates/components/font-cjk-serif/index.ts",
        ),
        $instantpage: resolve(
          import.meta.dirname,
          useTinyInjection
            ? "src/templates/components/instantpage-injection/index.tiny.ts"
            : "src/templates/components/instantpage-injection/index.ts",
        ),
        "$mermaid-injection": resolve(
          import.meta.dirname,
          useTinyInjection
            ? "src/templates/components/mermaid-injection/index.tiny.ts"
            : "src/templates/components/mermaid-injection/index.ts",
        ),
      },
    },
    plugins: [
      // Tailwind CSS with Vite integration
      tailwindcss(),
      // Unplugin Tailwind CSS Mangle to obfuscate Tailwind CSS class names
      tailwindcssMangleSignaturesPlugin({
        base: themeBase,
        input,
        projectRoot: import.meta.dirname,
        templateRoot: resolve(import.meta.dirname, "src/templates"),
      }),
      // Clean up generated CSS-related comments:
      // - strip Vite's injected `/* empty css */` markers from JS chunks
      // - strip leading `/*! ... */` license banners from emitted CSS assets
      cleanupGeneratedCssComments(),
      // Minify HTML while preserving Thymeleaf syntax
      thymeleafMinify({
        base: themeBase,
      }),
      // Generate Subresource Integrity (SRI) hashes for all output files
      sri(),
      // Stamp `?v=<content hash>` onto template asset references.
      // Must stay AFTER sri(): the file-name hash is frozen before the mangle/cleanup
      // passes rewrite the bytes, so a URL can outlive the content it names — and a
      // stale cached copy then fails SRI and is dropped outright. See the plugin header.
      assetContentVersion({
        base: themeBase,
      }),
      // precompress assets using specified algorithms for optimal delivery
      ...(precompressAlgorithms.length > 0
        ? [
            compression({
              algorithms: precompressAlgorithms,
              include: [
                /\.(atom|rss|xml|xhtml|js|mjs|ts|json|css|eot|otf|ttf|svg|ico|bmp|dib|txt|text|log|md|conf|ini|cfg)$/,
              ],
              // Root *.html, error/**/*.html and */ components/**/*.html are template files and should not be compressed
              // exclude: [/^[^/]*\.html$/, /^error\/.*\.html$/, /^components\/.*\.html$/],
            }),
          ]
        : []),
    ],
    css: {
      transformer: "lightningcss",
      lightningcss: {
        // https://cn.vitejs.dev/guide/features#lightning-css
        targets: browserslistToTargets(browserslist(pkg.browserslist)),
      },
    },
    build: {
      // Firefox 的下限是 121 而不是 114：主题在六个文件里依赖 :has()，
      // 而 Firefox 到 121 才支持它。选择器列表不容错——只要列表里有一个 :has()
      // 解析不了，整条规则都会被丢掉，首页的衬线主视觉、空简介的折叠都会失效。
      // 声明 114 只是让支持范围看起来更宽，实际早就不成立了；ESR 115 也已停止维护。
      target: ["chrome111", "edge111", "firefox121", "safari16.4"],
      outDir: resolve(import.meta.dirname, "templates"),
      emptyOutDir: true,
      manifest: buildManifest,
      modulePreload: {
        // https://vite.dev/config/build-options#build-modulepreload
        // Only manually injected in src/templates/components/base-layout/template.html
        polyfill: false,
      },
      rolldownOptions: {
        input,
        output:
          outputOption === "original"
            ? undefined
            : {
                assetFileNames: (assetInfo) => {
                  const isFontAsset = assetInfo.names.some((fileName) =>
                    FONT_ASSET_EXTENSIONS.has(extname(fileName).toLowerCase()),
                  );

                  if (isFontAsset) {
                    return "assets/[hash:7][extname]";
                  }

                  return `assets/[name]-[hash][extname]`;
                },
                // JS entry files
                // https://cn.rollupjs.org/configuration-options/#output-chunkfilenames
                entryFileNames: `assets/[name]-[hash].js`,
                // Dynamic chunks
                // https://cn.rollupjs.org/configuration-options/#output-chunkfilenames
                chunkFileNames: `assets/[name]-[hash].js`,
              },
      },
    },
  };
});
