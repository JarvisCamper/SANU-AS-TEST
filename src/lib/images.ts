export type ImageTransformOptions = {
  width?: number;
  height?: number;
  quality?: number;
  format?: "webp" | "avif" | "jpeg" | "png";
  resize?: "cover" | "contain" | "fill" | "inside" | "outside";
};

const SUPABASE_PUBLIC_RE = /\/storage\/v1\/object\/public\//i;
const SUPABASE_RENDER_RE = /\/storage\/v1\/render\/image\/public\//i;

export const getOptimizedImageUrl = (src: string, options?: ImageTransformOptions) => {
  if (!src) return src;

  const isSupabase = SUPABASE_PUBLIC_RE.test(src) || SUPABASE_RENDER_RE.test(src);
  if (!isSupabase) return src;

  try {
    const url = new URL(src);
    if (SUPABASE_PUBLIC_RE.test(url.pathname)) {
      url.pathname = url.pathname.replace("/object/public/", "/render/image/public/");
    }

    const { width, height, quality, format, resize } = options || {};
    if (width) url.searchParams.set("width", String(width));
    if (height) url.searchParams.set("height", String(height));
    if (quality) url.searchParams.set("quality", String(quality));
    if (format) url.searchParams.set("format", format);
    if (resize) url.searchParams.set("resize", resize);

    return url.toString();
  } catch {
    return src;
  }
};

export const getOptimizedImageSrcSet = (
  src: string,
  widths: number[],
  options?: Omit<ImageTransformOptions, "width">,
) => {
  if (!src || widths.length === 0) return undefined;

  const entries = widths
    .filter((width) => width > 0)
    .map((width) => `${getOptimizedImageUrl(src, { ...options, width })} ${width}w`);

  return entries.length > 0 ? entries.join(", ") : undefined;
};

export const preloadOptimizedImage = (
  src: string,
  options?: ImageTransformOptions,
) => {
  if (!src || typeof window === "undefined") return;

  const img = new Image();
  img.decoding = "async";
  img.src = getOptimizedImageUrl(src, options);
};
