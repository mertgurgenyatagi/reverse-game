import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import * as fs from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { createApp } from './app.js';
import { createAudio } from './audio.js';
import { createStore } from './store.js';

// Public by design: access is controlled by firestore.rules.
const config = {
  apiKey: 'AIzaSyBrh4-aOngN-tmDtS7x_voFZu50JH9oYqQ',
  authDomain: 'tersten-oyunu.firebaseapp.com',
  projectId: 'tersten-oyunu',
  appId: '1:184864162648:web:7a872c086e3b6e3b49db2d',
};

const db = fs.getFirestore(initializeApp(config));

createApp({
  root: document.getElementById('app'),
  store: createStore({ fs, db, config }),
  audio: createAudio(),
  storage: localStorage,
});
