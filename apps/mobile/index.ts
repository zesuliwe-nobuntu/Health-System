// Import the background GPS service before starting the React app.
// This ensures TaskManager.defineTask() is registered at startup.
import './src/services/location/backgroundLocationService';

import { registerRootComponent } from 'expo';
import App from './App';

// Register the main React Native application.
registerRootComponent(App);
