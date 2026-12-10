export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyAprY7F6j48OH2q1jdwgKlr-WwHioKt9jw',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'immortals-3.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'immortals-3',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'immortals-3.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '515749825593',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '1:515749825593:web:1b55995c75735beca511e8',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ?? 'G-WJH0J7G1ZB',
};

export type DataError = { kind: 'access' | 'network' | 'configuration' | 'unknown'; message: string };
