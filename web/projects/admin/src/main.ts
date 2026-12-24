import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { loadFonts } from './app/fonts/load-fonts';

bootstrapApplication(App, appConfig)
  .then((app) => loadFonts(app))
  .catch((err) => console.error(err));
