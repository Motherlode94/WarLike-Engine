// Defaults and Inspector labels of Video Player, Event Trigger, Physics Raycaster.
export const defaultVideoPlayer=()=>({enabled:true,url:'',renderMode:'cameraNearPlane',playOnAwake:true,loop:true,playbackSpeed:1,volume:1,alpha:1,aspectRatio:'fitInside'});
export const defaultEventTrigger=()=>({enabled:true,pointerClick:'',pointerDown:'',pointerUp:'',pointerEnter:'',pointerExit:''});
export const defaultPhysicsRaycaster=()=>({enabled:true,maxDistance:100});
export const mediaComponentLabels=Object.freeze({
 videoPlayer:{enabled:'Actif',url:'Source · chemin du fichier vidéo du projet (ex. assets/video/intro.mp4)',renderMode:'Render Mode',playOnAwake:'Play On Awake',loop:'Loop',playbackSpeed:'Playback Speed (0–10)',volume:'Volume (0–1)',alpha:'Camera Alpha (0–1)',aspectRatio:'Aspect Ratio'},
 eventTrigger:{enabled:'Actif',pointerClick:'Pointer Click · signal (vide = pointer:click:ID)',pointerDown:'Pointer Down · signal',pointerUp:'Pointer Up · signal',pointerEnter:'Pointer Enter · signal',pointerExit:'Pointer Exit · signal'},
 physicsRaycaster:{enabled:'Actif',maxDistance:'Max Ray Distance · m (Event Trigger 3D)'}
});
export const mediaComponentOptions=Object.freeze({videoPlayer:{renderMode:[['cameraNearPlane','Camera Near Plane · plein écran'],['object2d','Sur l’objet (2D)']],aspectRatio:[['fitInside','Fit Inside'],['stretch','Stretch'],['fitOutside','Fit Outside']]}});
