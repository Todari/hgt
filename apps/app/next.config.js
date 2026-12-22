import { fileURLToPath } from "node:url";

const isCapacitor = process.env.BUILD_TARGET === "capacitor";

// Guard the #1 native gotcha: the API URL is baked into the bundle. A localhost
// bundle works in the simulator but can never reach the Mac from a real phone.
// Simulator-only builds may opt in explicitly.
const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const nativeApi = apiUrl && URL.canParse(apiUrl) ? new URL(apiUrl) : null;
const allowsLocalNativeApi = process.env.CAPACITOR_ALLOW_LOCAL_API === "true";
const isProductionApi =
  nativeApi?.protocol === "https:" &&
  !["localhost", "[::1]", "10.0.2.2", "0.0.0.0"].includes(nativeApi.hostname) &&
  !nativeApi.hostname.startsWith("127.");

if (isCapacitor && !isProductionApi && !allowsLocalNativeApi) {
  throw new Error(
    "\n[capacitor build] A deployed HTTPS API URL is required.\n" +
      "Set NEXT_PUBLIC_API_URL to the deployed HTTPS API. For simulator-only work, " +
      "also set CAPACITOR_ALLOW_LOCAL_API=true.\n",
  );
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  // Workspace packages ship TypeScript source, so Next must transpile them.
  transpilePackages: ["@hgt-client/contract", "@hgt-client/ui"],
  // For the native (Capacitor) build only, emit a static SPA into `out/`.
  // Normal `next dev` / Vercel builds are unaffected.
  ...(isCapacitor ? { output: "export", images: { unoptimized: true } } : {}),
};

export default nextConfig;
