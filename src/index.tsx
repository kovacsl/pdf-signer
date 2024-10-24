/* @refresh reload */
import { render } from 'solid-js/web'
import './index.scss'
import App from './App.tsx'

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js').then(
    registration => {
      console.log('Service Worker registered with scope:', registration.scope);
    },
    err => {
      console.log('Service Worker registration failed:', err);
    }
  );
}


const root = document.getElementById('root')

render(() => <App />, root!)
