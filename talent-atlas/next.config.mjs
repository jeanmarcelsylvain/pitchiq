/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
  // ARTIFACT=1 builds with relative asset URLs so the export can be hosted from any sub-path.
  ...(process.env.ARTIFACT ? { assetPrefix: "." } : {}),
};
export default nextConfig;
