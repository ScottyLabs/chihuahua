import { type PointerEvent, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { today } from "./answers";
import { type FieldProps, RequiredMark, TextField } from "./fields";

export function SignatureStep(props: FieldProps) {
  const { answers, errors, update } = props;
  const [mode, setMode] = useState<"draw" | "type">(
    answers.signature?.kind === "typed" ? "type" : "draw",
  );
  const typedId = useId();
  const errorId = useId();
  const error = errors.signature;

  function switchMode(next: "draw" | "type") {
    setMode(next);
    update("signature", null);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={cn("text-base font-semibold", error && "text-destructive")}>
            Your signature
            <RequiredMark />
          </h3>
          <Button
            type="button"
            variant="link"
            onClick={() => switchMode(mode === "draw" ? "type" : "draw")}
          >
            {mode === "draw" ? "Type your signature instead" : "Draw your signature instead"}
          </Button>
        </div>
        {mode === "draw" ? (
          <SignaturePad
            image={answers.signature?.kind === "drawn" ? answers.signature.image : null}
            invalid={Boolean(error)}
            errorId={errorId}
            onChange={(image) => update("signature", image ? { kind: "drawn", image } : null)}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={typedId} className={cn("font-medium", error && "text-destructive")}>
              Type your full name
            </label>
            <Input
              id={typedId}
              autoComplete="off"
              aria-required
              value={answers.signature?.kind === "typed" ? answers.signature.text : ""}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => update("signature", { kind: "typed", text: event.target.value })}
              className="h-12 font-serif text-xl italic"
            />
          </div>
        )}
        {error && (
          <p id={errorId} className="text-destructive">
            {error}
          </p>
        )}
      </div>
      <TextField
        {...props}
        field="signatureDate"
        label="Date"
        type="date"
        max={today()}
        className="max-w-xs"
      />
    </div>
  );
}

interface SignaturePadProps {
  image: string | null;
  invalid: boolean;
  errorId: string;
  onChange: (image: string | null) => void;
}

function SignaturePad({ image, invalid, errorId, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  // Size the canvas to its displayed size, so that lines follow the pointer exactly.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    context.scale(ratio, ratio);
    context.lineWidth = 2;
    context.lineCap = "round";
    context.lineJoin = "round";
    // Show a signature drawn earlier, such as before going back a page.
    if (image) {
      const picture = new Image();
      picture.onload = () =>
        context.drawImage(picture, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
      picture.src = image;
    }
    // Only when the pad first appears.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y);
    context.stroke();
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const context = event.currentTarget.getContext("2d");
    if (!drawing.current || !context) return;
    const { x, y } = point(event);
    context.lineTo(x, y);
    context.stroke();
  }

  function end(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(event.currentTarget.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Signature pad. Draw your signature here, or type it instead."
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className="h-40 w-full touch-none rounded-lg border border-input bg-white aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
      />
      <div className="flex justify-between text-muted-foreground">
        <span>Draw with your mouse, finger, or stylus.</span>
        <Button type="button" variant="outline" size="sm" onClick={clear} disabled={!image}>
          Clear
        </Button>
      </div>
    </div>
  );
}
