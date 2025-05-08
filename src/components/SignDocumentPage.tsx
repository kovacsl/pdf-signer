import { Component, createSignal, onMount, onCleanup } from "solid-js";
import { getDocument, PDFDocumentProxy, GlobalWorkerOptions } from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import SignaturePadWrapper from "./SignaturePadWrapper"; // Import the standalone component

import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Configure PDF.js to use the worker
GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface SignDocumentPageProps {
  file: File | null;
  originalFilename: string;
  onClose: () => void;
}

interface SelectedArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SignDocumentPage: Component<SignDocumentPageProps> = (props) => {
  const [pdfDoc, setPdfDoc] = createSignal<PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = createSignal(1);
  const [totalPages, setTotalPages] = createSignal(0);
  const [selectedArea, setSelectedArea] = createSignal<SelectedArea | null>(
    null
  );
  const [showSignaturePad, setShowSignaturePad] = createSignal(false);
  const [signedPdfBytes, setSignedPdfBytes] = createSignal<
    Uint8Array | undefined
  >(undefined);
  const [originalFilename, setOriginalFilename] = createSignal<string>("");

  onMount(() => {
    if (props.file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          loadPdf(reader.result as ArrayBuffer);
        }
      };
      reader.readAsArrayBuffer(props.file);
    }
    if (props.originalFilename) {
      setOriginalFilename(props.originalFilename);
    }
  });

  onCleanup(() => {
    setShowSignaturePad(false);
  });

  const loadPdf = async (data: ArrayBuffer) => {
    const pdf = await getDocument({ data }).promise;
    setPdfDoc(pdf);
    setTotalPages(pdf.numPages);
    renderPage(currentPage());
  };

  const renderPage = async (pageNum: number) => {
    const pdf = pdfDoc();
    if (!pdf) return;

    const page = await pdf.getPage(pageNum);
    const scale = 1.5;
    const viewport = page.getViewport({ scale: scale });
    const canvas = document.getElementById("pdf-canvas")! as HTMLCanvasElement;
    const overlayCanvas = document.getElementById(
      "overlay-canvas"
    ) as HTMLCanvasElement;
    const context = canvas.getContext("2d");
    const overlayContext = overlayCanvas.getContext("2d");

    canvas.height = viewport.height;
    canvas.width = viewport.width;
    overlayCanvas.height = viewport.height;
    overlayCanvas.width = viewport.width;

    await page.render({ canvasContext: context!, viewport }).promise;

    let startX: number, startY: number;
    let isSelecting = false;

    overlayCanvas.onmousedown = (event) => {
      const rect = overlayCanvas.getBoundingClientRect();
      startX = (event.clientX - rect.left) * (overlayCanvas.width / rect.width);
      startY =
        (event.clientY - rect.top) * (overlayCanvas.height / rect.height);
      isSelecting = true;
    };

    overlayCanvas.onmousemove = (event) => {
      if (!isSelecting) return;
      const rect = overlayCanvas.getBoundingClientRect();
      const currentX =
        (event.clientX - rect.left) * (overlayCanvas.width / rect.width);
      const currentY =
        (event.clientY - rect.top) * (overlayCanvas.height / rect.height);

      // Clear the previous rectangle
      overlayContext!.clearRect(
        0,
        0,
        overlayCanvas.width,
        overlayCanvas.height
      );

      // Draw the new rectangle
      overlayContext!.strokeStyle = "black";
      overlayContext!.lineWidth = 2;
      overlayContext!.strokeRect(
        Math.min(startX, currentX),
        Math.min(startY, currentY),
        Math.abs(currentX - startX),
        Math.abs(currentY - startY)
      );
    };

    overlayCanvas.onmouseup = (event) => {
      isSelecting = false;
      const rect = overlayCanvas.getBoundingClientRect();
      const endX =
        (event.clientX - rect.left) * (overlayCanvas.width / rect.width);
      const endY =
        (event.clientY - rect.top) * (overlayCanvas.height / rect.height);
      setSelectedArea({
        x: Math.min(startX, endX),
        y: Math.min(startY, endY),
        width: Math.abs(endX - startX),
        height: Math.abs(endY - startY),
      });
      setShowSignaturePad(true);
    };
  };

  const goToPage = (pageNum: number) => {
    const clampedPage = Math.max(1, Math.min(pageNum, totalPages()));
    setCurrentPage(clampedPage);
    renderPage(clampedPage);
  };

  const handleSignature = (signatureDataURL: string) => {
    const overlayCanvas = document.getElementById(
      "overlay-canvas"
    ) as HTMLCanvasElement;
    const overlayContext = overlayCanvas.getContext("2d");

    // Clear previous drawings
    //overlayContext!.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    // Draw the signature on the overlay canvas
    const img = new Image();
    img.src = signatureDataURL;
    img.onload = () => {
      const aspectRatio = img.width / img.height;
      let drawWidth = selectedArea()!.width;
      let drawHeight = selectedArea()!.height;

      if (drawWidth / drawHeight > aspectRatio) {
        drawWidth = drawHeight * aspectRatio; // Adjust width
      } else {
        drawHeight = drawWidth / aspectRatio; // Adjust height
      }

      // Calculate the position to center the image
      const centerX =
        selectedArea()!.x + (selectedArea()!.width - drawWidth) / 2;
      const centerY =
        selectedArea()!.y + (selectedArea()!.height - drawHeight) / 2;

      overlayContext!.drawImage(img, centerX, centerY, drawWidth, drawHeight);
    };

    setShowSignaturePad(false);
    addSignatureToPdf(signatureDataURL);
  };

  const addSignatureToPdf = async (signatureDataURL: string) => {
    if (!signatureDataURL) return;

    const data = await pdfDoc()?.getData();
    const pdfToEdit = await PDFDocument.load(data!);
    const pageToEdit = pdfToEdit.getPage(currentPage() - 1);
    const pngImage = await pdfToEdit.embedPng(signatureDataURL);

    const trimmedWidth = pngImage.width;
    const trimmedHeight = pngImage.height;

    // Account for scaling factor
    const scale = 1.5;

    // Calculate scale factor based on the trimmed signature size and selected area
    const scaleX = selectedArea()!.width / scale / trimmedWidth;
    const scaleY = selectedArea()!.height / scale / trimmedHeight;
    const scaleFactor = Math.min(scaleX, scaleY);

    // Calculate the new dimensions for the signature
    const drawWidth = trimmedWidth * scaleFactor;
    const drawHeight = trimmedHeight * scaleFactor;

    // Adjust for the PDF's coordinate system (bottom-left origin)
    const pageHeight = pageToEdit.getHeight();
    const adjustedX = selectedArea()!.x / scale;
    const adjustedY = pageHeight - (selectedArea()!.y / scale + drawHeight);

    // Center the signature within the selected area
    const centerX = adjustedX + (selectedArea()!.width / scale - drawWidth) / 2;
    const centerY =
      adjustedY + (selectedArea()!.height / scale - drawHeight) / 2;

    // Draw the image in the adjusted position
    pageToEdit.drawImage(pngImage, {
      x: centerX,
      y: centerY,
      width: drawWidth,
      height: drawHeight,
    });

    const pdfBytes = await pdfToEdit.save();
    setSignedPdfBytes(pdfBytes);
  };

  const downloadSignedPdf = () => {
    const signedFilename = originalFilename().replace(/\.pdf$/i, "-signed.pdf");
    const blob = new Blob([signedPdfBytes()!], { type: "application/pdf" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = signedFilename;
    link.click();
  };

  return (
    <div class="pdf-viewer">
      <div class="toolbar">
        <button onClick={props.onClose}>Close</button>
        <button onClick={() => goToPage(1)}>First</button>
        <button onClick={() => goToPage(currentPage() - 1)}>Previous</button>
        <span>
          Page {currentPage()} of {totalPages()}
        </span>
        <button onClick={() => goToPage(currentPage() + 1)}>Next</button>
        <button onClick={() => goToPage(totalPages())}>Last</button>
        <button onClick={downloadSignedPdf} disabled={!signedPdfBytes()}>
          Download Signed PDF
        </button>
      </div>
      <div class="pdf-container">
        <canvas id="pdf-canvas"></canvas>
        <canvas
          id="overlay-canvas"
          style="position: absolute; top: 0; left: 0;"
        ></canvas>
      </div>
      {showSignaturePad() && (
        <SignaturePadWrapper
          onSave={handleSignature}
          height={selectedArea()!.height}
          width={selectedArea()!.width}
        />
      )}
    </div>
  );
};

export default SignDocumentPage;
