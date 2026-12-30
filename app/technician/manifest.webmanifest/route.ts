export function GET() {
  return Response.json({ id: "/technician", name: "Chill Pros Tech", short_name: "CP Tech", start_url: "/technician", scope: "/", display: "standalone", background_color: "#0b0b0d", theme_color: "#f97316", prefer_related_applications: false, icons: [192, 512].map(size => ({ src: `/brand/logo-tech-app-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any" })) }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
