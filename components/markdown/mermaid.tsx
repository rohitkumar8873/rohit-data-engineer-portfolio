"use client";
import { useEffect, useId, useState } from "react";
import { useTheme } from "next-themes";

export function Mermaid({ code }: { code: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { resolvedTheme } = useTheme();
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: resolvedTheme === "light" ? "default" : "dark",
          fontFamily: "inherit",
        });
        const { svg } = await mermaid.render(`m${id}`, code);
        if (!cancelled) {
          setSvg(svg);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Invalid diagram");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, id, resolvedTheme]);

  if (error)
    return (
      <pre className="not-prose my-6 overflow-x-auto rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs text-red-500">
        Diagram error: {error}
        {"\n\n"}
        {code}
      </pre>
    );
  return (
    <figure className="not-prose glass my-6 flex justify-center overflow-x-auto rounded-xl p-6">
      {svg ? <div className="w-full [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full [&_svg]:!max-w-2xl" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="h-40 w-full animate-pulse rounded-lg bg-muted" />}
    </figure>
  );
}
