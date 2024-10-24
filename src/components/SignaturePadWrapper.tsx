import { Component, createSignal, onMount, onCleanup } from "solid-js";
import SignaturePad from "signature_pad";
// @ts-ignore
import trimCanvas from 'trim-canvas';

import "./SignaturePadWrapper.scss";

interface SignaturePadWrapper {
  onSave: (dataUrl: string) => void;
  onClear?: () => void;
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

  return (
    <div class="signature-overlay">
      <div class="signature-pad-container">
        <canvas ref={canvasRef!} width="400" height="200"></canvas>
        <div class="signature-pad-controls">
          <button onClick={handleSave}>Save</button>
          <button onClick={handleClear}>Clear</button>
        </div>
      </div>
    </div>
  );
};

export default SignaturePadWrapper;
