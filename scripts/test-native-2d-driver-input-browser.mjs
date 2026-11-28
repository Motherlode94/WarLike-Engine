import {runNativeAcceptance} from './native-gameplay-browser.mjs';
import {vehicleFixture,verifyVehicleInput} from './native-vehicle-input-browser.mjs';
await runNativeAcceptance('2d-driver-input',mode=>vehicleFixture(mode,mode==='2d'),(page,mode)=>verifyVehicleInput(page,mode,mode==='2d'));
