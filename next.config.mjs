/** @type {import('next').NextConfig} */
const isGitHubPages = process.env.GITHUB_ACTIONS === "true";
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  ...(isGitHubPages ? { basePath: "/PalaAI" } : {}),
};
export default nextConfig;
