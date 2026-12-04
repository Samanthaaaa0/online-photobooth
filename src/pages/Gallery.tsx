import { useEffect, useState } from "react";
import "../Gallery.css";
import { clearStrips, deleteStrip, listStrips } from "../utils/gallery";

type Props = {
  onBack: () => void;
  onStart: () => void;
};

type Item = { id: string; created: number; url: string };

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}  ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function Gallery({ onBack, onStart }: Props) {
  const [items, setItems] = useState<Item[] | null>(null); // null = still loading
  const [sure, setSure] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];

    listStrips().then((records) => {
      if (cancelled) return;
      const next = records.map((r) => {
        const url = URL.createObjectURL(r.blob);
        urls.push(url);
        return { id: r.id, created: r.created, url };
      });
      setItems(next);
    });

    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const remove = async (id: string) => {
    await deleteStrip(id);
    setItems((cur) => (cur ? cur.filter((i) => i.id !== id) : cur));
  };

  const clearAll = async () => {
    if (!sure) {
      setSure(true);
      window.setTimeout(() => setSure(false), 3000);
      return;
    }
    await clearStrips();
    setItems([]);
    setSure(false);
  };

  return (
    <>
      <div className="gal-topbar">
        <span>✦ PHOTOBOOTH.EXE</span>
        <span>MY STRIPS</span>
        <span>{items ? `${pad(items.length)} SAVED` : "…"}</span>
      </div>

      <div className="gal-page">
        {items && items.length === 0 && (
          <div className="gal-empty">
            <div className="gal-empty-title">NO STRIPS YET</div>
            <p>Strips you save with SAVE PNG show up here, on this device only.</p>
            <button className="gal-btn gal-primary" onClick={onStart}>
              MAKE ONE ▶
            </button>
          </div>
        )}

        {items && items.length > 0 && (
          <>
            <p className="gal-note">
              Saved on this device only (never uploaded). Clearing your browser data removes them.
            </p>
            <div className="gal-grid">
              {items.map((it) => (
                <figure className="gal-card" key={it.id}>
                  <div className="gal-thumb">
                    <img src={it.url} alt={`Photo strip from ${stamp(it.created)}`} />
                  </div>
                  <figcaption>{stamp(it.created)}</figcaption>
                  <div className="gal-actions">
                    <a
                      className="gal-btn"
                      href={it.url}
                      download={`photobooth-${it.created}.png`}
                    >
                      DOWNLOAD
                    </a>
                    <button className="gal-btn gal-danger" onClick={() => remove(it.id)}>
                      DELETE
                    </button>
                  </div>
                </figure>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="gal-footer">
        <button className="gal-btn" onClick={onBack}>
          ◂ BACK
        </button>
        {items && items.length > 0 && (
          <button className="gal-btn gal-danger" onClick={clearAll}>
            {sure ? "SURE? CLICK AGAIN" : "CLEAR ALL"}
          </button>
        )}
      </div>
    </>
  );
}
