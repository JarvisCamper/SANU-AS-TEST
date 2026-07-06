import React from "react";
import { getOptimizedImageSrcSet, getOptimizedImageUrl, type ImageTransformOptions } from "@/lib/images";

type OptimizedImageProps = Omit<
  React.ImgHTMLAttributes<HTMLImageElement>,
  "src" | "loading" | "decoding"
> &
  ImageTransformOptions & {
    src: string;
    srcSetWidths?: number[];
    loading?: "eager" | "lazy";
    decoding?: "async" | "sync" | "auto";
  };

const OptimizedImage = React.forwardRef<HTMLImageElement, OptimizedImageProps>(
  (
    {
      src,
      width,
      height,
      quality = 70,
      format = "webp",
      resize = "cover",
      srcSetWidths,
      loading = "lazy",
      decoding = "async",
      ...rest
    },
    ref,
  ) => {
    const optimizedSrc = getOptimizedImageUrl(src, {
      width,
      height,
      quality,
      format,
      resize,
    });
    const optimizedSrcSet = srcSetWidths
      ? getOptimizedImageSrcSet(src, srcSetWidths, {
          height,
          quality,
          format,
          resize,
        })
      : undefined;

    return (
      <img
        ref={ref}
        src={optimizedSrc}
        srcSet={optimizedSrcSet}
        loading={loading}
        decoding={decoding}
        width={width}
        height={height}
        {...rest}
      />
    );
  },
);

OptimizedImage.displayName = "OptimizedImage";

export default OptimizedImage;
