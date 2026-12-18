for (const name of ["NEXT_PUBLIC_API_BASE_URL", "NEXT_PUBLIC_WS_URL"]) {
  const url = new URL(process.env[name]);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Use HTTP or HTTPS for " + name);
}
export default {
  devIndicators: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};
