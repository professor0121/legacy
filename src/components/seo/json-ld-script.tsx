export function JsonLdScript({ data }: { data: Record<string, unknown> }) {
  // Escape '<' to prevent closing </script> injection inside JSON-LD
  const serialized = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
