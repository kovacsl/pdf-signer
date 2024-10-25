import { Component, createSignal, onMount, onCleanup } from "solid-js";
import SignaturePad from "signature_pad";
// @ts-ignore
import trimCanvas from 'trim-canvas';

import "./SignaturePadWrapper.scss";

interface SignaturePadWrapper {
  onSave: (dataUrl: string) => void;
  onClear?: () => void;
  width: number;
  height: number;
}

const SignaturePadWrapper: Component<SignaturePadWrapper> = (props) => {
  let canvasRef: HTMLCanvasElement;
  const [signaturePad, setSignaturePad] = createSignal<SignaturePad | null>(null);

  onMount(() => {
    const sigPad = new SignaturePad(canvasRef);
    sigPad.penColor = "#00c8fe";
    setSignaturePad(sigPad);
  });

  onCleanup(() => {
    signaturePad()?.off();
  });

  const handleSave = () => {
    if (signaturePad()) {
      const dataUrl = trimCanvas(canvasRef).toDataURL("image/png");
      props.onSave(dataUrl);
    }
  };

  const handleClear = () => {
    signaturePad()?.clear();
    props.onClear && props.onClear();
  };

   // Calculate the scale factor based on viewport width and selected area width
   const viewportWidth = window.innerWidth;
   const viewportHeight = window.innerHeight;
   const scale = Math.round(Math.min(Math.min(viewportWidth / props.width, viewportHeight / props.height), 5.0) / 0.5) * 0.5;
   const scaledWidth = Math.round(props.width * scale);
   const scaledHeight = Math.round(props.height * scale);

  return (
    <div class="signature-overlay">
      <div class="signature-pad-container">
        <canvas ref={canvasRef!} width={scaledWidth} height={scaledHeight} style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}></canvas>
        <div class="signature-pad-controls">
          <button onClick={handleSave}>Save</button>
          <button onClick={handleClear}>Clear</button>
        </div>
      </div>
    </div>
  );
};

export default SignaturePadWrapper;
