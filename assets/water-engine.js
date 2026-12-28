// Only included when at least one hydrology asset is selected.
import './shader-engine.js';
import {waterSurface} from './water.js';
import {makeWaterStudy,prepareWater,waterscape} from './water-stage.js';

Object.assign(window.Studio.THREE,{waterSurface,makeWaterStudy,prepareWater,waterscape});
