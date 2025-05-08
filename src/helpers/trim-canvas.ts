/**
 * Canvas context options with willReadFrequently set to true
 */
const WILL_READ_FREQUENTLY: CanvasRenderingContext2DSettings = {
  willReadFrequently: true
};

/**
 * Trims a canvas by removing transparent (alpha=0) regions from all sides
 * @param canvas - The canvas element to trim
 * @returns The same canvas instance with its dimensions modified (for chaining)
 */
export default function trimCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  // Try to get a context with willReadFrequently flag
  // Note: This only works when creating a new context, not on an existing one
  let ctx = canvas.getContext('2d');
  
  // If we already have a context, we need a new canvas with the flag set
  if (ctx) {
    // Create a temporary canvas with the flag set properly
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    
    // Get context with the flag explicitly set
    const tempCtx = tempCanvas.getContext('2d', WILL_READ_FREQUENTLY);
    
    if (!tempCtx) {
      throw new Error('Unable to get 2D context from temporary canvas');
    }
    
    // Copy original canvas to temp canvas
    tempCtx.drawImage(canvas, 0, 0);
    
    // Find boundaries on the temp canvas
    const boundaries = findNonTransparentBoundaries(tempCanvas, tempCtx);
    
    if (!boundaries) {
      // Image is completely transparent
      return canvas;
    }
    
    const { left, top, width, height } = boundaries;
    
    // Resize original canvas
    canvas.width = width;
    canvas.height = height;
    
    // Get a fresh context after resizing
    ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('Unable to get 2D context after resizing');
    }
    
    // Draw the trimmed portion from temp canvas to original
    ctx.drawImage(
      tempCanvas, 
      left, top, width, height,  // Source rectangle
      0, 0, width, height        // Destination rectangle
    );
    
    return canvas;
  } else {
    throw new Error('Unable to get 2D context from canvas');
  }
}

/**
 * Represents the boundaries of non-transparent content
 */
interface Boundaries {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Finds the boundaries of non-transparent pixels in a canvas
 * @param canvas - The canvas element to analyze
 * @param ctx - The canvas rendering context (with willReadFrequently set)
 * @returns The boundaries of non-transparent content, or null if canvas is completely transparent
 */
function findNonTransparentBoundaries(
  canvas: HTMLCanvasElement, 
  ctx: CanvasRenderingContext2D
): Boundaries | null {
  const imgWidth = canvas.width;
  const imgHeight = canvas.height;
  
  // Only proceed if canvas has dimensions
  if (imgWidth === 0 || imgHeight === 0) {
    return null;
  }
  
  // Get image data once to minimize read operations
  const imageData = ctx.getImageData(0, 0, imgWidth, imgHeight);
  const data = imageData.data;
  
  let top = null;
  let left = null;
  let right = null;
  let bottom = null;
  
  // Scan from top
  scanLoop: for (let y = 0; y < imgHeight; y++) {
    for (let x = 0; x < imgWidth; x++) {
      const alpha = data[((y * imgWidth) + x) * 4 + 3];
      if (alpha !== 0) {
        top = y;
        break scanLoop;
      }
    }
  }
  
  // If top is null, the image is completely transparent
  if (top === null) {
    return null;
  }
  
  // Scan from bottom
  scanLoop: for (let y = imgHeight - 1; y >= 0; y--) {
    for (let x = 0; x < imgWidth; x++) {
      const alpha = data[((y * imgWidth) + x) * 4 + 3];
      if (alpha !== 0) {
        bottom = y;
        break scanLoop;
      }
    }
  }
  
  // Scan from left
  scanLoop: for (let x = 0; x < imgWidth; x++) {
    for (let y = 0; y < imgHeight; y++) {
      const alpha = data[((y * imgWidth) + x) * 4 + 3];
      if (alpha !== 0) {
        left = x;
        break scanLoop;
      }
    }
  }
  
  // Scan from right
  scanLoop: for (let x = imgWidth - 1; x >= 0; x--) {
    for (let y = 0; y < imgHeight; y++) {
      const alpha = data[((y * imgWidth) + x) * 4 + 3];
      if (alpha !== 0) {
        right = x;
        break scanLoop;
      }
    }
  }
  
  // Calculate width and height
  const width = right! - left! + 1;
  const height = bottom! - top! + 1;
  
  return {
    top: top!,
    right: right!,
    bottom: bottom!,
    left: left!,
    width,
    height
  };
}