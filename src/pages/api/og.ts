import satori from "satori";
import sharp from "sharp";
import type { APIRoute } from "astro";
// Inlined, so the server function doesn't have to find the files when deployed.
import regular from "@fontsource/hanken-grotesk/files/hanken-grotesk-latin-400-normal.woff?inline";
import semibold from "@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff?inline";

const readFont = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
const fonts = [
  { name: "Hanken Grotesk", data: readFont(regular), weight: 400 as const, style: "normal" as const },
  { name: "Hanken Grotesk", data: readFont(semibold), weight: 600 as const, style: "normal" as const },
];

const box = (style: Record<string, string | number>, children?: unknown) => ({
  type: "div",
  props: { style: { display: "flex", ...style }, children },
});

/** The picture shown when a page is shared, in the light colours of styles/global.css. A PNG, because social sites don't show SVGs. */
export const GET: APIRoute = async ({ url }) => {
  try {
    const title = url.searchParams.get("title") || "al Harkan's Blog";
    const subtitle = url.searchParams.get("subtitle") || "";

    const picture = box(
      {
        width: "100%",
        height: "100%",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "80px",
        backgroundColor: "#fdfdfc",
        backgroundImage: "linear-gradient(#fdfdfc 45%, #e8eef3)",
        fontFamily: "Hanken Grotesk",
        color: "#1b1b19",
      },
      [
        box({ flexDirection: "column" }, [
          box({ maxWidth: "1000px", fontSize: title.length > 80 ? "56px" : "68px", fontWeight: 600, lineHeight: 1.14, letterSpacing: "-0.03em" }, title),
          ...(subtitle ? [box({ maxWidth: "860px", marginTop: "26px", fontSize: "30px", lineHeight: 1.4, color: "#6a6a65" }, subtitle)] : []),
        ]),
        box({ justifyContent: "space-between", fontSize: "26px" }, [
          box({ fontWeight: 600 }, "al Harkan"),
          box({ color: "#57626b" }, "raihankalla.id"),
        ]),
      ],
    );

    const svg = await satori(picture as any, { width: 1200, height: 630, fonts });

    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600, immutable",
      },
    });
  } catch (error: any) {
    return new Response(`Error: ${error?.message || error?.toString() || "Unknown"}`, { status: 500 });
  }
};
