import { Component, createSignal, onMount, useRef } from "solid-js";
import SignDocumentPage from "./components/SignDocumentPage";

const App: Component = () => {
  const [showViewer, setShowViewer] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [file, setFile] = createSignal<File | null>(null);

  let ref: HTMLInputElement | undefined;

  onMount(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js").then(
        (registration) => {
          console.log("Service Worker registered with scope:", registration.scope);
        },
        (err) => {
          console.log("Service Worker registration failed:", err);
        }
      );
    }
  });

  const handleUpload = (event: Event) => {
    const uploadedFile = (event.target as HTMLInputElement).files?.[0];
    if (!uploadedFile) return;

    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "UPLOAD_PDF",
        file: uploadedFile,
      });
    }
  };

  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data.type === "UPLOAD_ERROR") {
      setError(event.data.message);
      setShowViewer(false);
    } else if (event.data.type === "UPLOAD_SUCCESS") {
      setFile(event.data.file);
      setError(null);
      setShowViewer(true);
    }
  });

  const handleCloseViewer = () => {
    setFile(null); // Clear the last uploaded file
    setShowViewer(false);

    // Reset the file input value
    if (ref) {
      ref.value = "";
    }
  };

  return (
    <div class="container">
      <div class="landing-page" style={{ display: showViewer() ? "none" : "block" }}>
        <h1>Sign Your PDF Document</h1>
        <section>
          <h2>How It Works</h2>
          <p>Upload a PDF, select where you want to place your signature, draw your signature, and download the signed document. No printing, scanning, or uploading required!</p>
          <h2>Privacy First</h2>
          <p>Everything happens locally on your device. Your data is not shared, stored, or sent to any server. You remain in full control of your documents.</p>
        </section>
        <section>
          <p>Upload a PDF to start the signing process.</p>
          <input type="file" accept="application/pdf" onInput={handleUpload} ref={ref} />
          {error() && <p style={{ color: "red" }}>{error()}</p>}
        </section>
      </div>
      {showViewer() && (
        <div class="overlay">
          <SignDocumentPage file={file()} onClose={handleCloseViewer} />
        </div>
      )}
    </div>
  );
};

export default App;
