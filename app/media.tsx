"use client";
import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import jsQR from "jsqr";
import { Camera, Upload, Download } from "lucide-react";
import { id, type Person, type Photo } from "./model";
import { sheet } from "./portraits";
export function Avatar({
  x,
  large = false,
  variant = 0,
}: {
  x: Person;
  large?: boolean;
  variant?: number;
}) {
  const f = x.face;
  return (
    <span
      aria-label={x.name}
      className={(large ? "proof" : "avatar") + (f >= 0 ? " face" : "")}
      style={
        f >= 0
          ? {
              backgroundImage: "url(" + sheet + ")",
              backgroundPosition:
                ((f % 4) * 100) / 3 +
                "% " +
                (Math.floor(f / 4) * 100) / 3 +
                "%",
              filter: variant === 2 ? "grayscale(1) contrast(1.12)" : undefined,
              transform: variant === 1 ? "scale(1.19)" : undefined,
            }
          : {}
      }
    >
      {f < 0
        ? x.name
            .split(" ")
            .slice(0, 2)
            .map((s) => s[0])
            .join("")
        : ""}
    </span>
  );
}
export function Pass({ code }: { code: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  return (
    <div className="stack qr">
      <QRCodeCanvas
        ref={ref}
        value={code}
        size={225}
        marginSize={4}
        level="M"
      />
      <code>{code}</code>
      <button
        className="btn"
        onClick={() => {
          const link = document.createElement("a");
          link.href = ref.current!.toDataURL();
          link.download = "CHIEFSHOTS-pass.png";
          link.click();
        }}
      >
        <Download /> Download QR pass
      </button>
    </div>
  );
}
export async function photo(file: File): Promise<Photo> {
  if (
    !/^image\/(jpeg|png|webp)$/.test(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Use JPEG, PNG or WebP up to 12 MB each.");
  const image = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    r = Math.min(1, 1280 / Math.max(image.width, image.height));
  c.width = Math.max(1, Math.round(image.width * r));
  c.height = Math.max(1, Math.round(image.height * r));
  c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
  image.close();
  return { id: id(), src: c.toDataURL("image/jpeg", 0.87), name: file.name };
}
export function Scanner({
  read,
  sample,
}: {
  read: (s: string) => void;
  sample?: string;
}) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null);
  const [active, start] = useState(false),
    [error, err] = useState("");
  const capture = useRef(read);
  capture.current = read;
  const [manual, edit] = useState("");
  function decode(image: CanvasImageSource, w: number, h: number) {
    const c = document.createElement("canvas"),
      r = Math.min(1, 1200 / Math.max(w, h));
    c.width = w * r;
    c.height = h * r;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0, c.width, c.height);
    return jsQR(
      ctx.getImageData(0, 0, c.width, c.height).data,
      c.width,
      c.height,
    )?.data;
  }
  useEffect(() => {
    if (!active) return;
    let stop = false,
      t = 0;
    async function open() {
      try {
        const source = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (stop) {
          source.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = source;
        const v = video.current!;
        v.srcObject = source;
        await v.play();
        if (stop) return;
        t = window.setInterval(() => {
          if (v.readyState >= 2 && v.videoWidth) {
            const result = decode(v, v.videoWidth, v.videoHeight);
            if (result) {
              start(false);
              capture.current(result);
            }
          }
        }, 350);
      } catch {
        if (!stop) {
          err("Camera unavailable. Upload a QR image or enter the pass code.");
          start(false);
        }
      }
    }
    open();
    return () => {
      stop = true;
      clearInterval(t);
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);
  return (
    <div className="stack">
      <p>
        Scan a current pass for this client and shoot day. A valid scan checks
        the employee in immediately.
      </p>
      {active && <video ref={video} playsInline muted className="camera" />}
      <button
        className="btn primary"
        onClick={() => {
          err("");
          start(!active);
        }}
      >
        <Camera />
        {active ? "Stop camera" : "Scan with camera"}
      </button>
      <label className="btn file">
        <Upload /> Upload QR image
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            start(false);
            try {
              const b = await createImageBitmap(file);
              const result = decode(b, b.width, b.height);
              b.close();
              if (result) read(result);
              else err("No readable QR code. Try the original PNG.");
            } catch {
              err("Could not read image.");
            }
          }}
        />
      </label>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          start(false);
          read(manual);
        }}
      >
        <input
          required
          className="grow"
          aria-label="Pass code"
          placeholder="Enter pass code"
          value={manual}
          onChange={(e) => edit(e.target.value)}
        />
        <button className="btn">Check in</button>
      </form>
      {error && <p className="danger">{error}</p>}
      {sample && (
        <div className="panel stack">
          <strong>Try the scanner with a sample pass</strong>
          <small>
            Download this pass and upload it above, or decode the sample
            directly.
          </small>
          <Pass code={sample} />
          <button
            className="btn"
            onClick={(e) => {
              let c = e.currentTarget.parentElement!.querySelector("canvas")!;
              let s = decode(c, c.width, c.height);
              if (s) read(s);
              else err("Could not read sample");
            }}
          >
            Scan sample QR
          </button>
        </div>
      )}
    </div>
  );
}
