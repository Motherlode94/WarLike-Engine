// Shared vocabulary for component pickers and scene-wide component search.
export const componentSearchAliases=Object.freeze({
 boxCollider:'box collider boite collision hitbox cube',sphereCollider:'sphere collider boule',capsuleCollider:'capsule collider',meshCollider:'mesh collider maillage triangles',wheelCollider:'wheel collider roue voiture vehicule suspension',characterController:'character controller personnage joueur deplacement',cloth:'cloth tissu drapeau rideau cape',articulationBody:'articulation body robot bras ragdoll',hingeJoint3d:'hinge joint charniere porte',fixedJoint3d:'fixed joint soudure',
 boxCollider2d:'box collider 2d rectangle collision hitbox',circleCollider2d:'circle collider 2d rond cercle',capsuleCollider2d:'capsule collider 2d personnage',compositeCollider2d:'composite collider 2d fusion tilemap niveau',customCollider2d:'custom collider 2d forme libre physics shape',tilemapCollider2d:'tilemap collider 2d tuiles collision',
 rigidbody3d:'rigid body gravite masse',rigidbody2d:'rigid body 2d gravite masse',
 light:'point light spot light directional light lumiere lampe projecteur soleil sun',
 audio:'audio source son musique sound',sceneCamera3d:'camera',camera2d:'camera',cameraRig:'camera follow suivi',
 textMesh:'text texte label',uiElement:'button image text bouton',uiCanvas:'canvas hud interface',
 particleSystem:'particles particules vfx',fxEmitter:'particles particules vfx',animatorGraph:'animator state machine',
 webScripts:'script javascript typescript js ts code',warScripts:'script warscript wls code'
});
export const normalizeComponentSearch=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr');
