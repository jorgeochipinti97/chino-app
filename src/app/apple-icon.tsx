import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Sombras sin desenfoque alrededor del caracter: hacen de trazo grueso. */
const ring = (r: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    return `${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 #fbbf24`;
  }).join(", ");

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#141821",
          color: "#fbbf24",
          // La fuente del render no tiene negrita para el 汉: se engrosa con un contorno del mismo color.
          textShadow: ring(2.5),
          fontSize: 116,
          fontWeight: 700,
        }}
      >
        汉
      </div>
    ),
    { ...size }
  );
}
