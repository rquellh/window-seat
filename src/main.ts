import { startApp } from './app.ts';
import { createScene } from './scene.ts';
import { createSound } from './sound/index.ts';

startApp({ createScene, createSound });
