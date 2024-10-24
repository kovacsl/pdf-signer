// service-worker.js

self.addEventListener('install', event => {
  console.log('Service Worker installed');
});

self.addEventListener('activate', event => {
  console.log('Service Worker activated');
  return self.clients.claim();
});

// Listen for messages from the main thread
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'UPLOAD_PDF') {
    handlePDFUpload(event.data.file, event.source);
  }
});

// Function to handle PDF upload and size validation
const handlePDFUpload = (file, client) => {
  const MAX_SIZE = 25 * 1024 * 1024; // 25MB

  if (file.size > MAX_SIZE) {
    client.postMessage({ type: 'UPLOAD_ERROR', message: 'File size exceeds 25MB limit.' });
    return;
  }

  // File size is valid, proceed with further handling (e.g., passing to main thread)
  client.postMessage({ type: 'UPLOAD_SUCCESS', file });
};
