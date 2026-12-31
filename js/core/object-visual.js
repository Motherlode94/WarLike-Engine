// A Transform / effect / camera is not a mesh. Appearance is decided at draw
// time; opening an old scene never rewrites its objects or their components.
const standaloneComponents=['camera2d','sceneCamera3d','cameraRig','lightType','light2d','audioEnabled','audioReverbZone','halo','lensFlare','lineRenderer','trailRenderer','particleSystem','fxEmitter','particleSystemForceField','volume','sky','weather','uiCanvas','uiRect','uiElement','eventSystem','textMesh','videoPlayer'];
export function hasObjectMesh3d(object){
 if(!object)return false;
 // A real model or primitive can also carry effects and other components.
 if(object.model3dId||object.assetId)return true;
 if(object.type!=='object')return true;
 // Hidden, non-colliding transforms have no fallback mesh or picking volume.
 if(object.visible===false&&object.collision3d===false&&!object.terrainHeightfield)return false;
 // Bare coloured boxes are a historical representation used by saved projects.
 return !standaloneComponents.some(key=>Boolean(object[key]));
}

export function hasObjectSprite2d(object){
 // A real sprite can carry an effect component without losing its image.
 if(object?.spriteDataUrl||object?.spriteRenderer2d||object?.water2d?.enabled)return true;
 return hasObjectMesh3d(object);
}
