import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import "./FrameDesigner.css";
import {
  COLOURS,
  GEOMETRY,
  NO_SIZE,
  PATTERNS,
  blankSpec,
  newId,
  randomSpec,
  renderFrame,
} from "../utils/frameGen";
import type { FrameLayout, FrameSpec, StickerSpec } from "../utils/frameGen";
import { STICKER_TYPES, stickerIcon } from "../utils/stickerShapes";
import { FONTS, ensureFonts } from "../utils/decoAssets";
import { deleteCustomFrame, loadCustomFrames, saveCustomFrame } from "../utils/customFrames";

type Props = {
  onBack: () => void;
  /** save, then go and take photos with this frame ready */
  onUse: (frameId: string) => void;
};

type Tab = "bg" | "stickers" | "text" | "mine";

const Swatches = ({ value, onPick }: { value: string; onPick: (c: string) => void }) => (
  <div className="fd-swatches">
    {COLOURS.map((c) => (
      <button
        key={c}
        className={`fd-swatch${value.toLowerCase() === c ? " on" : ""}`}
        style={{ background: c }}
        onClick={() => onPick(c)}
        aria-label={`colour ${c}`}
      />
    ))}
    <label className="fd-swatch fd-swatch-custom" title="any colour">
      <input type="color" value={value} onChange={(e) => onPick(e.target.value)} />
      +
    </label>
  </div>
);

export default function FrameDesigner({ onBack, onUse }: Props) {
  const [spec, setSpec] = useState<FrameSpec>(() => blankSpec());
  const [layout, setLayout] = useState<FrameLayout>("4");
  const [tab, setTab] = useState<Tab>("bg");
  const [sel, setSel] = useState<string | null>(null);
  const [mine, setMine] = useState<FrameSpec[]>(() => loadCustomFrames());
  const [toast, setToast] = useState("");
  const [fontsReady, setFontsReady] = useState(0);
  const [k, setK] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const G = GEOMETRY[layout];

  useEffect(() => {
    let alive = true;
    ensureFonts()
      .catch(() => false)
      .then(() => alive && setFontsReady((n) => n + 1));
    return () => {
      alive = false;
    };
  }, []);

  // fit the preview to the screen
  useEffect(() => {
    const fit = () => {
      const narrow = window.innerWidth < 900;
      const availH = window.innerHeight - (narrow ? 330 : 190);
      const availW = narrow ? window.innerWidth - 40 : 520;
      setK(Math.max(0.35, Math.min(1.15, availH / G.h, availW / G.w)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [G.h, G.w]);

  // draw
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const src = renderFrame(layout, spec, 2);
    c.width = src.width;
    c.height = src.height;
    c.getContext("2d")?.drawImage(src, 0, 0);
  }, [spec, layout, fontsReady]);

  const flash = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(""), 1800);
  };

  const patch = (p: Partial<FrameSpec>) => setSpec((s) => ({ ...s, ...p }));
  const patchSticker = (id: string, p: Partial<StickerSpec>) =>
    setSpec((s) => ({ ...s, stickers: s.stickers.map((st) => (st.id === id ? { ...st, ...p } : st)) }));
  const selected = spec.stickers.find((s) => s.id === sel) ?? null;

  // DELETE / BACKSPACE removes the selected sticker, or clears the selected text
  const removeSelected = useCallback(() => {
    setSpec((s) => {
      if (sel === "top") return { ...s, topText: "" };
      if (sel === "bottom") return { ...s, bottomText: "" };
      return { ...s, stickers: s.stickers.filter((x) => x.id !== sel) };
    });
    setSel(null);
  }, [sel]);
  useEffect(() => {
    if (!sel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return; // typing: leave it alone
      e.preventDefault();
      removeSelected();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel, removeSelected]);

  const addSticker = (type: StickerSpec["type"]) => {
    const st: StickerSpec = {
      id: newId(),
      type,
      x: 0.5,
      y: layout === "4" ? 0.035 : 0.04,
      size: 0.12,
      rot: 0,
      color: spec.bg.toLowerCase() === "#ff1694" ? "#00ffef" : "#ff1694",
    };
    setSpec((s) => ({ ...s, stickers: [...s.stickers, st] }));
    setSel(st.id);
    // on a phone the preview is above the buttons: bring the new sticker into view
    if (window.innerWidth < 900) boxRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  // drag a sticker around the preview
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const onDown = (e: RPointerEvent, st: StickerSpec) => {
    e.preventDefault();
    const box = boxRef.current!.getBoundingClientRect();
    drag.current = { id: st.id, dx: e.clientX - (box.left + st.x * box.width), dy: e.clientY - (box.top + st.y * box.height) };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSel(st.id);
    setTab("stickers");
  };
  const onMove = useCallback((e: RPointerEvent) => {
    const d = drag.current;
    if (!d || !boxRef.current) return;
    const box = boxRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - d.dx - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (e.clientY - d.dy - box.top) / box.height));
    setSpec((s) => ({ ...s, stickers: s.stickers.map((st) => (st.id === d.id ? { ...st, x, y } : st)) }));
  }, []);
  const onUp = () => {
    drag.current = null;
  };

  const save = (): boolean => {
    const name = spec.name.trim() || "MY FRAME";
    const final = { ...spec, name };
    const ok = saveCustomFrame(final);
    if (!ok) {
      flash("COULD NOT SAVE (BROWSER STORAGE FULL)");
      return false;
    }
    setSpec(final);
    setMine(loadCustomFrames());
    return true;
  };

  const edit = (f: FrameSpec) => {
    setSpec(f);
    setSel(null);
    setTab("bg");
  };

  return (
    <div className="fd">
      <header className="fd-top">
        <button className="fd-btn" onClick={onBack}>
          ◀ HOME
        </button>
        <h1>DESIGN A FRAME</h1>
        <span className="fd-top-spacer" />
      </header>

      <div className="fd-main">
        {/* ---- preview ---- */}
        <section className="fd-preview">
          <div className="fd-toggle" role="group" aria-label="strip type">
            {(["4", "6"] as FrameLayout[]).map((l) => (
              <button key={l} className={layout === l ? "on" : ""} onClick={() => setLayout(l)}>
                {l} CUTS
              </button>
            ))}
          </div>

          <div
            ref={boxRef}
            className="fd-strip"
            style={{ width: G.w * k, height: G.h * k }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerDown={(e) => e.target === e.currentTarget && setSel(null)}
          >
            <canvas ref={canvasRef} className="fd-canvas" style={{ width: "100%", height: "100%" }} />
            {(["top", "bottom"] as const).map((w) => {
              const txt = w === "top" ? spec.topText : spec.bottomText;
              if (!txt.trim()) return null;
              const cy = w === "top" ? 16 : G.bandBottom;
              return (
                <button
                  key={w}
                  className={`fd-texthit${sel === w ? " on" : ""}`}
                  style={{ top: (cy - 14) * k, height: 28 * k }}
                  onClick={() => {
                    setSel(w);
                    setTab("text");
                  }}
                  aria-label={`${w} text (press delete to remove)`}
                />
              );
            })}
            {spec.stickers.map((st) => {
              const px = st.size * 280 * k;
              return (
                <div
                  key={st.id}
                  className={`fd-hit${st.id === sel ? " on" : ""}`}
                  style={{ left: `${st.x * 100}%`, top: `${st.y * 100}%`, width: px * 1.15, height: px * 1.15 }}
                  onPointerDown={(e) => onDown(e, st)}
                />
              );
            })}
          </div>
          <p className="fd-hint">Click a sticker or the text to select it. Drag stickers to move. Press DELETE to remove.</p>
        </section>

        {/* ---- controls ---- */}
        <section className="fd-panel">
          <div className="fd-tabs" role="tablist">
            {(
              [
                ["bg", "BACKGROUND"],
                ["stickers", "STICKERS"],
                ["text", "TEXT"],
                ["mine", `MY FRAMES${mine.length ? ` (${mine.length})` : ""}`],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>

          <div className="fd-tabbody">
            {tab === "bg" && (
              <>
                <div className="fd-label">PATTERN</div>
                <div className="fd-chips">
                  {PATTERNS.map((p) => (
                    <button key={p.id} className={spec.pattern === p.id ? "on" : ""} onClick={() => patch({ pattern: p.id })}>
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="fd-label">MAIN COLOUR</div>
                <Swatches value={spec.bg} onPick={(c) => patch({ bg: c })} />

                {!["solid", "holo", "sunset"].includes(spec.pattern) && (
                  <>
                    <div className="fd-label">{spec.pattern === "gradient" ? "FADE TO" : "PATTERN COLOUR"}</div>
                    <Swatches value={spec.fg} onPick={(c) => patch({ fg: c })} />
                  </>
                )}

                <details className="fd-more">
                  <summary>MORE OPTIONS</summary>
                {!NO_SIZE.includes(spec.pattern) && (
                  <label className="fd-range">
                    <span>PATTERN SIZE</span>
                    <input type="range" min={12} max={60} value={spec.size} onChange={(e) => patch({ size: +e.target.value })} />
                  </label>
                )}

                <label className="fd-range">
                  <span>PHOTO BORDER</span>
                  <input type="range" min={0} max={8} value={spec.border} onChange={(e) => patch({ border: +e.target.value })} />
                </label>
                {spec.border > 0 && <Swatches value={spec.borderColor} onPick={(c) => patch({ borderColor: c })} />}

                <label className="fd-range">
                  <span>ROUND CORNERS</span>
                  <input type="range" min={0} max={24} value={spec.radius} onChange={(e) => patch({ radius: +e.target.value })} />
                </label>

                <label className="fd-check">
                  <input type="checkbox" checked={spec.film} onChange={(e) => patch({ film: e.target.checked })} />
                  <span>FILM HOLES</span>
                </label>
                </details>
              </>
            )}

            {tab === "stickers" && (
              <>
                <div className="fd-label">TAP TO ADD</div>
                <div className="fd-stickers">
                  {STICKER_TYPES.map(({ id: t, label }) => (
                    <button key={t} onClick={() => addSticker(t)} aria-label={`add ${label}`}>
                      <img src={stickerIcon(t, "#ff1694", 56)} alt="" />
                    </button>
                  ))}
                </div>

                {selected ? (
                  <div className="fd-selected">
                    <div className="fd-label">SELECTED STICKER</div>
                    <label className="fd-range">
                      <span>SIZE</span>
                      <input type="range" min={0.05} max={0.4} step={0.01} value={selected.size} onChange={(e) => patchSticker(selected.id, { size: +e.target.value })} />
                    </label>
                    <label className="fd-range">
                      <span>TURN</span>
                      <input type="range" min={-180} max={180} value={selected.rot} onChange={(e) => patchSticker(selected.id, { rot: +e.target.value })} />
                    </label>
                    <Swatches value={selected.color} onPick={(c) => patchSticker(selected.id, { color: c })} />
                    <button
                      className="fd-btn fd-danger"
                      onClick={removeSelected}
                    >
                      REMOVE STICKER (DELETE KEY)
                    </button>
                  </div>
                ) : (
                  <p className="fd-note">Click a sticker on the strip to change its size, turn or colour. Press DELETE to remove it.</p>
                )}
              </>
            )}

            {tab === "text" && (
              <>
                <label className="fd-field">
                  <span>TOP TEXT</span>
                  <input value={spec.topText} maxLength={24} onChange={(e) => patch({ topText: e.target.value })} placeholder="(small, optional)" />
                </label>
                <label className="fd-field">
                  <span>BOTTOM TEXT</span>
                  <input value={spec.bottomText} maxLength={20} onChange={(e) => patch({ bottomText: e.target.value })} placeholder="e.g. bestie" />
                </label>
                <div className="fd-label">FONT</div>
                <div className="fd-chips">
                  {FONTS.map((f) => (
                    <button key={f.id} className={spec.textFont === f.id ? "on" : ""} onClick={() => patch({ textFont: f.id })}>
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="fd-label">TEXT COLOUR</div>
                <Swatches value={spec.textColour} onPick={(c) => patch({ textColour: c })} />
              </>
            )}

            {tab === "mine" && (
              <>
                {mine.length === 0 && <p className="fd-note">No saved frames yet. Make one and press SAVE.</p>}
                <ul className="fd-mine">
                  {mine.map((f) => (
                    <li key={f.id}>
                      <span>{f.name}</span>
                      <button className="fd-btn" onClick={() => edit(f)}>
                        EDIT
                      </button>
                      <button className="fd-btn" onClick={() => onUse(f.id)}>
                        USE
                      </button>
                      <button
                        className="fd-btn fd-danger"
                        aria-label={`delete ${f.name}`}
                        onClick={() => {
                          deleteCustomFrame(f.id);
                          setMine(loadCustomFrames());
                        }}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
                <button className="fd-btn" onClick={() => { setSpec(blankSpec()); setSel(null); setTab("bg"); }}>
                  NEW FRAME
                </button>
              </>
            )}
          </div>

          <div className="fd-name">
            <label className="fd-field">
              <span>FRAME NAME</span>
              <input value={spec.name} maxLength={20} onChange={(e) => patch({ name: e.target.value })} />
            </label>
          </div>

          <div className="fd-actions">
            <button className="fd-btn fd-big" onClick={() => { setSpec((s) => randomSpec(s)); setSel(null); }}>
              RANDOMISE
            </button>
            <button className="fd-btn fd-big" onClick={() => save() && flash("SAVED. FIND IT IN MY FRAMES")}>
              SAVE
            </button>
            <button className="fd-btn fd-big fd-go" onClick={() => save() && onUse(spec.id)}>
              SAVE &amp; TAKE PHOTOS
            </button>
          </div>
        </section>
      </div>

      {toast && <div className="fd-toast">{toast}</div>}
    </div>
  );
}
