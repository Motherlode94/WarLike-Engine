import {runNativeAcceptance} from './native-gameplay-browser.mjs';
import {vehicleFixture,verifyVehicleInput} from './native-vehicle-input-browser.mjs';
await runNativeAcceptance('3d-driver-input',mode=>vehicleFixture(mode,mode==='3d'),(page,mode)=>verifyVehicleInput(page,mode,mode==='3d'));
