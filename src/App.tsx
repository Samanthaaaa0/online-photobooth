import { useEffect, useState } from "react";

import CameraSetup from "./pages/CameraSetup";
import LayoutSelection from "./pages/LayoutSelection";
import CameraPage from "./pages/CameraPage";
import PhotoSelection from "./pages/PhotoSelection";
import Editor from "./pages/Editor";
import Deco from "./pages/Deco";
import Feedback from "./components/Feedback";
import Gallery from "./pages/Gallery";
import Home from "./pages/Home";
import FrameDesigner from "./pages/FrameDesigner";
import { onInstallAvailable, promptInstall } from "./pwa";

type Page =
  | "home"
  | "designer"
  | "intro"
  | "layout"
  | "camera"
  | "photo-selection"
  | "editor"
  | "deco"
  | "gallery";

type LayoutType =
  | "4-cuts"
  | "6-cuts"
  | "meme";

function App() {

  const [page, setPage] = useState<Page>("home");

  // the browser says whether the app can be installed (Chrome / Edge / Android)
  const [canInstall, setCanInstall] = useState(false);
  useEffect(() => onInstallAvailable(setCanInstall), []);

  // a frame just designed: the Editor opens on it
  const [startFrameId, setStartFrameId] = useState<string | null>(null);

  const [layout, setLayout] = useState<LayoutType | null>(null);

  const [photos, setPhotos] = useState<string[]>([]);

  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([]);

  // need to combine frame and photo before moving on
  const [finalImage, setFinalImage] = useState<string | null>(null);

  return (
    <>

      {page === "home" && (
        <Home
          onTakePhotos={() => {
            setStartFrameId(null);
            setPage("intro");
          }}
          onDesignFrames={() => setPage("designer")}
          onGallery={() => setPage("gallery")}
          canInstall={canInstall}
          onInstall={() => promptInstall()}
        />
      )}

      {page === "designer" && (
        <FrameDesigner
          onBack={() => setPage("home")}
          onUse={(id) => {
            setStartFrameId(id);
            setPage("intro");
          }}
        />
      )}

      {page === "gallery" && (
        <Gallery onBack={() => setPage("home")} onStart={() => setPage("intro")} />
      )}

      {page === "intro" && (
        <button className="back-chip" onClick={() => setPage("home")}>
          ◀ HOME
        </button>
      )}

      {page === "intro" && (
        <CameraSetup
          onStart={() => {
            console.log("START BUTTON CLICKED");
            setPage("layout");
          }}
        />
      )}

      {page === "layout" && (
        <LayoutSelection
          onSelectLayout={(selectedLayout) => {
            setLayout(selectedLayout);
            setPage("camera");
          }}
        />
      )}

      {page === "camera" && (
        <CameraPage
          layout={layout}
          onComplete={(takenPhotos) => {
            setPhotos(takenPhotos);
            setPage("photo-selection");
          }}
        />
      )}

      {page === "photo-selection" && (
        <PhotoSelection
          photos={photos}
          layout={layout}
          onBack={() => {
            setPage("camera");
          }}
          onContinue={(selectedPhotos) => {
            setSelectedPhotos(selectedPhotos);
            setPage("editor");
          }}
        />
      )}

      {page === "editor" && (
        <Editor
            photos={selectedPhotos}
            layout={layout}
            initialFrameId={startFrameId}
            onBack={() => {
                setPage("photo-selection");
            }}
            onContinue={(image) => {
                setFinalImage(image);
                setPage("deco");
            }}
        />
      )}

      {page === "deco" && finalImage && (
        <Deco
            image={finalImage}
            onBack={() => {
                setPage("editor");
            }}
        />
    )}

      <Feedback showLauncher={false} />

    </>
  );
}

export default App;