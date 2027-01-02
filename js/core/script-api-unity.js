// @ts-check
import {gameCursor,setGameCursor} from './pointer-state.js';
import {audioSpatialBlend} from './audio.js';
import {applyGripCommand} from './skeletal-animation.js';
import * as animatorApi from './animator-api.js';
import {transformBefore3d,transformAfter3d,touchHierarchy3d,flushTouchedTransforms3d} from './transform-hierarchy.js';
import {entityById,sceneVersion,bumpSceneVersion} from './entity-lookup.js';
import {setActiveSelf} from './active-hierarchy.js';
import {pivotFrame3d,hasAffinePose,legacyReferenceMatrix3d} from './scene-graph-v2.js';
import {inputActionPressed} from './input-actions.js';
import {scriptHost} from './script-host.js';
import {getEnvironment,setEnvironment,setEnvironmentSwitch,getWeatherType,setWeatherType,setHazeColor} from './environment-controls.js';
import {isoCellAt2d,isoTilemaps2d,isoWalkable2d,isoFindPath2d,isoDirection2d,isoHeightAt2d} from './isometric-2d.js';
import {placementBlockedBy,objectsInRadius} from './placement.js';
import {setProceduralValue,getProceduralValue} from './procedural-runtime.js';
import {isoStepAllowed2d} from './iso-heights-2d.js';
import {cellCenter2d} from './gaia-2d-look.js';
import {tileSolid2d} from './tilemap-2d.js';
import {castRoundedBox,distanceToRoundedBox,queryRoundedBoxes3d,roundedBox2d,castSpheres,capsuleSpheres,castBox} from './physics-queries.js';
import {COLLIDER_KEYS_3D,colliderComponentKey3d,implicitCollider3d,queryCollider3d,defaultCollider3d,colliderGeometry3d} from './collider-3d.js';
import {scaleBase,sizeOf} from './transform-scale.js';
import {snapshotPose2d,propagatePose2d,setHierarchySize3d,inspectorLocalScale,sizeForLocalScale} from './local-transform-editor.js';
import {spritePivotUnit2d} from './sprite-pivot-2d.js';
import {spriteTint2d,multiplySpriteColor2d} from './sprite-animation-2d.js';
import {lightShadowType,lightShadowStrength} from './lighting.js';
import {calculateAgentPath,agentState,setAgentDestination,remainingDistance,warpAgent,resetAgentPath,defaultNavMeshAgent,setGroupDestination,createEnvironmentQuery} from './nav-mesh-agent.js';
import {previewGroupDestination,confirmGroupDestination,cancelGroupDestination,destinationPreview} from './destination-preview.js';
import {previewPlacement,placementPreview,confirmPlacement,cancelPlacement} from './placement-preview.js';
import {showMarkers,clearMarkers} from './ground-markers.js';
import {pushHudAlert,clearHudAlerts} from './ui-hud-preset.js';
// @ts-check
import {uiLayoutTree} from './ui-canvas-layout.js';
import {applyToggleChange} from './ui-layout-components.js';
// Unity's scripting API for WarScript MonoBehaviours: GameObject, Transform, components, value types
// (Vector2, Vector3, Quaternion, Color), static classes (Mathf, Random, Time, Input, Physics,
// Physics2D, Debug, GameObject, SceneManager, PlayerPrefs, Application, Screen) and enums (KeyCode,
// ForceMode, ForceMode2D, Space, RigidbodyType2D).
//
// Values the VM sees:
//   Vector3 {x,y,z} · Vector2 {x,y} · Quaternion {x,y,z,w} · Color {r,g,b,a}       (copied on assignment)
//   {$native:'GameObject'|'Transform'|'Rigidbody'|…, id}                         references to scene objects
//   {$native:'Script', id, script}                                               another script on an object
//   {$native:'Collision'|'RaycastHit'|'RaycastHit2D'|…, …}                        snapshots
//   {$enum:'KeyCode', value:'Space'}                                             enum constants
//
// Units: metres (64 px). Scripts created since December 2026 (component.unityAxes) use Unity's frame:
// Transform.position is the object's centre and, in 2D, y points up and angles turn counter-clockwise.
// Older scripts keep the historical frame (corner position, screen y down in 2D).

/** @typedef {{x:number,y:number,z?:number}} Vec */
/** @typedef {{entity:any,ctx:any,component:any,clock:{delta:number,elapsed:number},scripts?:any,frame?:number}} UnityEnv */

// ---- Type information for the compiler ----------------------------------------------------------
export const UNITY_VALUE_TYPES=Object.freeze(['Vector2','Vector3','Quaternion','Color']);
export const UNITY_COMPONENT_TYPES=Object.freeze(['Transform','Rigidbody','Rigidbody2D','CharacterController','Collider','BoxCollider','SphereCollider','CapsuleCollider','MeshCollider','Collider2D','BoxCollider2D','CircleCollider2D','CapsuleCollider2D','PolygonCollider2D','EdgeCollider2D','Animator','AudioSource','Light','Camera','SpriteRenderer','ParticleSystem','NavMeshAgent','MonoBehaviour','Component','Behaviour',
 // Unity UI (UnityEngine.UI, TextMeshPro)
 'RectTransform','Canvas','CanvasGroup','Text','TMP_Text','TextMeshProUGUI','Image','RawImage','Button','Toggle','Slider','Scrollbar','Dropdown','TMP_Dropdown','InputField','TMP_InputField','ScrollRect']);
export const UNITY_OBJECT_TYPES=Object.freeze(['GameObject',...UNITY_COMPONENT_TYPES,'Collision','Collision2D','ContactPoint','ContactPoint2D','RaycastHit','RaycastHit2D','Scene','Coroutine','IEnumerator','WaitForSeconds','WaitForSecondsRealtime','WaitForFixedUpdate','WaitForEndOfFrame','WaitUntil','WaitWhile','Object','Bounds','Ray','UnityEvent','Rect','AnimatorStateInfo','AnimatorTransitionInfo','AnimatorClipInfo','AnimationClip','AnimatorControllerParameter']);
const KEYS=['None','Backspace','Tab','Return','Escape','Space','Delete','UpArrow','DownArrow','RightArrow','LeftArrow','LeftShift','RightShift','LeftControl','RightControl','LeftAlt','RightAlt','Insert','Home','End','PageUp','PageDown',
 ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),...[0,1,2,3,4,5,6,7,8,9].map(n=>'Alpha'+n),...[0,1,2,3,4,5,6,7,8,9].map(n=>'Keypad'+n),...[1,2,3,4,5,6,7,8,9,10,11,12].map(n=>'F'+n),'Mouse0','Mouse1','Mouse2','KeypadEnter','Comma','Period','Slash','Minus','Equals'];
export const UNITY_ENUMS=Object.freeze({
 KeyCode:KEYS,ForceMode:['Force','Acceleration','Impulse','VelocityChange'],CapsuleDirection2D:['Vertical','Horizontal'],QueryTriggerInteraction:['UseGlobal','Ignore','Collide'],AnimatorControllerParameterType:['Float','Int','Bool','Trigger'],AnimatorUpdateMode:['Normal','AnimatePhysics','UnscaledTime'],AvatarIKGoal:['LeftFoot','RightFoot','LeftHand','RightHand'],AvatarIKHint:['LeftKnee','RightKnee','LeftElbow','RightElbow'],AnimatorCullingMode:['AlwaysAnimate','CullUpdateTransforms','CullCompletely'],ForceMode2D:['Force','Impulse'],Space:['World','Self'],
 RigidbodyType2D:['Dynamic','Kinematic','Static'],CollisionFlags:['None','Sides','Above','Below','CollidedSides','CollidedAbove','CollidedBelow'],PrimitiveType:['Cube','Sphere','Capsule','Cylinder','Plane','Quad'],
 LightType:['Spot','Directional','Point'],LightShadows:['None','Hard','Soft'],LoadSceneMode:['Single','Additive']
});
/** [Flags] enums: their values combine with | and test with &. */
export const UNITY_FLAG_ENUMS=Object.freeze(/** @type {Record<string,Record<string,number>>} */({CollisionFlags:{None:0,Sides:1,Above:2,Below:4,CollidedSides:1,CollidedAbove:2,CollidedBelow:4}}));
/** Numeric value of an enum value: its bits for a [Flags] enum ("Sides, Below"), its position otherwise. @param {any} e */
export function enumNumber(e){
 if(typeof e.index==='number')return e.index;
 const flags=UNITY_FLAG_ENUMS[e.$enum];
 if(flags)return String(e.value).split(',').map(s=>s.trim()).reduce((bits,name)=>bits|(flags[name]??0),0);
 const list=/** @type {Record<string,string[]>} */(UNITY_ENUMS)[e.$enum];return list?Math.max(0,list.indexOf(e.value)):0;
}
/** The enum value of a number (Unity prints combined flags as "Sides, Below"). @param {string} type @param {number} bits */
export function enumFromNumber(type,bits){
 const flags=UNITY_FLAG_ENUMS[type];
 if(!flags){const list=/** @type {Record<string,string[]>} */(UNITY_ENUMS)[type];const name=list?.[bits];if(name===undefined)throw Error(type+' : valeur '+bits+' inconnue.');return {$enum:type,value:name}}
 const names=Object.entries(flags).filter(([name,v])=>v&&(bits&v)===v&&!name.startsWith('Collided')).map(([name])=>name);
 return {$enum:type,value:names.length?names.join(', '):'None'};
}
/** Statically known member types (compile-time help; the VM checks again at run time). */
const V3='Vector3',V2='Vector2',Q='Quaternion',F='float',I='int',B='bool',S='string',GO='GameObject',T='Transform';
const common={gameObject:GO,transform:T,name:S,tag:S,enabled:B};
export const UNITY_MEMBERS=Object.freeze({
 Vector3:{x:F,y:F,z:F,magnitude:F,sqrMagnitude:F,normalized:V3},
 Vector2:{x:F,y:F,magnitude:F,sqrMagnitude:F,normalized:V2},
 Quaternion:{x:F,y:F,z:F,w:F,eulerAngles:V3,normalized:Q},
 Color:{r:F,g:F,b:F,a:F},
 GameObject:{id:I,name:S,tag:S,layer:I,activeSelf:B,activeInHierarchy:B,transform:T,gameObject:GO},
 Transform:{...common,position:V3,localPosition:V3,eulerAngles:V3,localEulerAngles:V3,rotation:Q,localRotation:Q,localScale:V3,lossyScale:V3,forward:V3,right:V3,up:V3,parent:T,root:T,childCount:I},
 Rigidbody:{...common,velocity:V3,linearVelocity:V3,angularVelocity:V3,mass:F,useGravity:B,isKinematic:B,drag:F,linearDamping:F,angularDrag:F,angularDamping:F,position:V3,rotation:Q,freezeRotation:B},
 Rigidbody2D:{...common,velocity:V2,linearVelocity:V2,angularVelocity:F,mass:F,gravityScale:F,isKinematic:B,bodyType:'RigidbodyType2D',freezeRotation:B,drag:F,linearDamping:F,angularDrag:F,angularDamping:F,position:V2,rotation:F},
 CharacterController:{...common,isGrounded:B,velocity:V3,collisionFlags:I,height:F,radius:F,slopeLimit:F,stepOffset:F,skinWidth:F,center:V3},
 Collider:{...common,isTrigger:B,attachedRigidbody:'Rigidbody'},Collider2D:{...common,isTrigger:B,attachedRigidbody:'Rigidbody2D'},
 AnimatorStateInfo:{normalizedTime:F,length:F,loop:B,speed:F,speedMultiplier:F,shortNameHash:I,fullPathHash:I,nameHash:I,tagHash:I},
 AnimatorTransitionInfo:{normalizedTime:F,duration:F,nameHash:I,fullPathHash:I,userNameHash:I,anyState:B},
 AnimatorClipInfo:{clip:'AnimationClip',weight:F},AnimationClip:{name:S,length:F,isLooping:B},
 AnimatorControllerParameter:{name:S,nameHash:I,type:'AnimatorControllerParameterType',defaultFloat:F,defaultInt:I,defaultBool:B},
 Animator:{...common,speed:F,layerCount:I,parameterCount:I,parameters:'AnimatorControllerParameter[]',applyRootMotion:B,updateMode:'AnimatorUpdateMode',cullingMode:'AnimatorCullingMode',keepAnimatorStateOnDisable:B,deltaPosition:V3,deltaRotation:'Quaternion',velocity:V3,angularVelocity:V3,isInitialized:B,hasBoundPlayables:B},AudioSource:{...common,volume:F,pitch:F,isPlaying:B,mute:B,loop:B,spatialBlend:F},
 NavMeshAgent:{...common,destination:V3,speed:F,angularSpeed:F,acceleration:F,stoppingDistance:F,remainingDistance:F,isStopped:B,hasPath:B,pathPending:B,velocity:V3,desiredVelocity:V3,updateRotation:B,updatePosition:B,autoBraking:B,radius:F,height:F,isOnNavMesh:B,nextPosition:V3,baseOffset:F},
 Light:{...common,intensity:F,range:F,color:'Color',spotAngle:F,innerSpotAngle:F,type:'LightType',shadows:'LightShadows',shadowStrength:F},Camera:{...common,orthographicSize:F,fieldOfView:F,orthographic:B},
 SpriteRenderer:{...common,flipX:B,flipY:B,color:'Color',sortingOrder:I},ParticleSystem:{...common,isPlaying:B,isStopped:B},
 Collision:{gameObject:GO,transform:T,collider:'Collider',rigidbody:'Rigidbody',relativeVelocity:V3,contactCount:I,impulse:V3},
 Collision2D:{gameObject:GO,transform:T,collider:'Collider2D',otherCollider:'Collider2D',rigidbody:'Rigidbody2D',relativeVelocity:V2,contactCount:I},
 ContactPoint:{point:V3,normal:V3,separation:F},ContactPoint2D:{point:V2,normal:V2,separation:F},
 Ray:{origin:V3,direction:V3},
 RaycastHit:{point:V3,normal:V3,distance:F,collider:'Collider',transform:T,rigidbody:'Rigidbody',gameObject:GO},
 RaycastHit2D:{point:V2,normal:V2,distance:F,fraction:F,collider:'Collider2D',transform:T,rigidbody:'Rigidbody2D'},
 Scene:{name:S,buildIndex:I,isLoaded:B,handle:I,rootCount:I},
 // Unity UI
 RectTransform:{...common,anchoredPosition:V2,sizeDelta:V2,anchorMin:V2,anchorMax:V2,pivot:V2,rect:'Rect',offsetMin:V2,offsetMax:V2,localEulerAngles:V3,parent:T,root:T,childCount:I},
 Canvas:{...common,sortingOrder:I},CanvasGroup:{...common,alpha:F,interactable:B,blocksRaycasts:B},
 Text:{...common,text:S,color:'Color',fontSize:I},TMP_Text:{...common,text:S,color:'Color',fontSize:F},TextMeshProUGUI:{...common,text:S,color:'Color',fontSize:F},
 Image:{...common,color:'Color',fillAmount:F,raycastTarget:B},RawImage:{...common,color:'Color'},
 Button:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',interactable:B,onClick:'UnityEvent'},
 Toggle:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',isOn:B,interactable:B,onValueChanged:'UnityEvent'},
 Slider:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',value:F,minValue:F,maxValue:F,wholeNumbers:B,normalizedValue:F,interactable:B,onValueChanged:'UnityEvent'},
 Scrollbar:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',value:F,size:F,interactable:B,onValueChanged:'UnityEvent'},
 Dropdown:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',value:I,interactable:B,onValueChanged:'UnityEvent'},TMP_Dropdown:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',value:I,interactable:B,onValueChanged:'UnityEvent'},
 InputField:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',text:S,interactable:B,characterLimit:I,onValueChanged:'UnityEvent',onEndEdit:'UnityEvent'},TMP_InputField:{...common,onPointerEnter:'UnityEvent',onPointerExit:'UnityEvent',text:S,interactable:B,characterLimit:I,onValueChanged:'UnityEvent',onEndEdit:'UnityEvent'},
 ScrollRect:{...common,horizontal:B,vertical:B},
 Rect:{x:F,y:F,width:F,height:F,xMin:F,yMin:F,xMax:F,yMax:F,center:V2,size:V2},UnityEvent:{}
});
const comp={GetComponent:'*',TryGetComponent:B,GetComponentInChildren:'*',GetComponentInParent:'*',GetComponents:'*',GetComponentsInChildren:'*',GetComponentsInParent:'*',CompareTag:B,SendMessage:'void'};
export const UNITY_METHODS=Object.freeze({
 Vector3:{Normalize:'void',Set:'void',ToString:S,Equals:B},Vector2:{Normalize:'void',Set:'void',ToString:S,Equals:B},Quaternion:{ToString:S},Color:{ToString:S},
 GameObject:{SetActive:'void',CompareTag:B,GetComponent:'*',TryGetComponent:B,AddComponent:'*',GetComponentInChildren:'*',GetComponentInParent:'*',SendMessage:'void',BroadcastMessage:'void'},
 Transform:{...comp,Translate:'void',Rotate:'void',RotateAround:'void',LookAt:'void',TransformPoint:V3,InverseTransformPoint:V3,TransformDirection:V3,InverseTransformDirection:V3,TransformVector:V3,InverseTransformVector:V3,GetChild:T,Find:T,SetParent:'void',IsChildOf:B,DetachChildren:'void',SetPositionAndRotation:'void',GetSiblingIndex:I,SetSiblingIndex:'void',SetAsFirstSibling:'void',SetAsLastSibling:'void'},
 Rigidbody:{...comp,AddForce:'void',AddRelativeForce:'void',AddTorque:'void',AddExplosionForce:'void',MovePosition:'void',MoveRotation:'void',Sleep:'void',WakeUp:'void',IsSleeping:B},
 Rigidbody2D:{...comp,AddForce:'void',AddRelativeForce:'void',AddTorque:'void',MovePosition:'void',MoveRotation:'void',Sleep:'void',WakeUp:'void',IsTouching:B},
 CharacterController:{...comp,Move:'CollisionFlags',SimpleMove:B},
 Collider:{...comp,ClosestPoint:V3},Collider2D:{...comp,IsTouching:B,ClosestPoint:V2},
 Animator:{...comp,SetGripEnabled:'void',SetGripOffset:'void',SetGripRotation:'void',SetGripWeight:'void',SetGripRotationWeight:'void',SetFloat:'void',SetBool:'void',SetInteger:'void',SetTrigger:'void',ResetTrigger:'void',GetFloat:F,GetBool:B,GetInteger:I,Play:'void',PlayInFixedTime:'void',CrossFade:'void',CrossFadeInFixedTime:'void',GetCurrentAnimatorStateInfo:'AnimatorStateInfo',GetNextAnimatorStateInfo:'AnimatorStateInfo',GetAnimatorTransitionInfo:'AnimatorTransitionInfo',GetCurrentAnimatorClipInfo:'AnimatorClipInfo[]',GetNextAnimatorClipInfo:'AnimatorClipInfo[]',GetCurrentAnimatorClipInfoCount:I,GetNextAnimatorClipInfoCount:I,GetParameter:'AnimatorControllerParameter',Update:'void',SetIKPosition:'void',SetIKPositionWeight:'void',SetIKRotation:'void',SetIKRotationWeight:'void',GetIKPosition:V3,GetIKPositionWeight:F,GetIKRotation:'Quaternion',GetIKRotationWeight:F,SetIKHintPosition:'void',SetIKHintPositionWeight:'void',GetIKHintPosition:V3,GetIKHintPositionWeight:F,SetLookAtPosition:'void',SetLookAtWeight:'void',ApplyBuiltinRootMotion:'void',IsInTransition:B,HasState:B,GetLayerName:S,GetLayerIndex:I,GetLayerWeight:F,SetLayerWeight:'void',Rebind:'void'},
 AnimatorStateInfo:{IsName:B,IsTag:B},
 AudioSource:{...comp,Play:'void',Stop:'void',Pause:'void',UnPause:'void',PlayOneShot:'void',ClipDuration:F},
 NavMeshAgent:{...comp,CanReach:B,GetPathLength:F,SetDestination:B,ResetPath:'void',Warp:B,Move:'void',Stop:'void',Resume:'void'},
 Light:{...comp},Camera:{...comp,ScreenToWorldPoint:V3,WorldToScreenPoint:V3,ScreenPointToRay:'Ray'},SpriteRenderer:{...comp},ParticleSystem:{...comp,Play:'void',Stop:'void',Emit:'void',Clear:'void'},
 Collision:{GetContact:'ContactPoint'},Collision2D:{GetContact:'ContactPoint2D'},Scene:{GetRootGameObjects:'GameObject[]',IsValid:B},
 RectTransform:{...comp,GetChild:T,Find:T,SetParent:'void',SetAsFirstSibling:'void',SetAsLastSibling:'void',SetSizeWithCurrentAnchors:'void'},
 Canvas:{...comp},CanvasGroup:{...comp},Text:{...comp},TMP_Text:{...comp,SetText:'void'},TextMeshProUGUI:{...comp,SetText:'void'},Image:{...comp},RawImage:{...comp},
 Button:{...comp,Select:'void'},Toggle:{...comp,SetIsOnWithoutNotify:'void',Select:'void'},Slider:{...comp,SetValueWithoutNotify:'void',Select:'void'},Scrollbar:{...comp,SetValueWithoutNotify:'void'},
 Dropdown:{...comp,ClearOptions:'void',AddOptions:'void',SetValueWithoutNotify:'void',RefreshShownValue:'void'},TMP_Dropdown:{...comp,ClearOptions:'void',AddOptions:'void',SetValueWithoutNotify:'void',RefreshShownValue:'void'},
 InputField:{...comp,SetTextWithoutNotify:'void',ActivateInputField:'void',Select:'void'},TMP_InputField:{...comp,SetTextWithoutNotify:'void',ActivateInputField:'void',Select:'void'},ScrollRect:{...comp},
 UnityEvent:{AddListener:'void',RemoveListener:'void',RemoveAllListeners:'void',Invoke:'void'},Rect:{Contains:B}
});
export const UNITY_STATICS=Object.freeze({
 Vector3:{props:{zero:V3,one:V3,up:V3,down:V3,left:V3,right:V3,forward:V3,back:V3},methods:{Distance:F,Lerp:V3,LerpUnclamped:V3,MoveTowards:V3,Dot:F,Cross:V3,Normalize:V3,Angle:F,SignedAngle:F,ClampMagnitude:V3,Scale:V3,Project:V3,ProjectOnPlane:V3,Reflect:V3,Min:V3,Max:V3,Magnitude:F,SqrMagnitude:F,Slerp:V3,RotateTowards:V3,SmoothDamp:V3}},
 Vector2:{props:{zero:V2,one:V2,up:V2,down:V2,left:V2,right:V2},methods:{Distance:F,Lerp:V2,LerpUnclamped:V2,MoveTowards:V2,Dot:F,Angle:F,SignedAngle:F,ClampMagnitude:V2,Scale:V2,Reflect:V2,Perpendicular:V2,Min:V2,Max:V2,SmoothDamp:V2}},
 Quaternion:{props:{identity:Q},methods:{Euler:Q,AngleAxis:Q,LookRotation:Q,Slerp:Q,Lerp:Q,RotateTowards:Q,Angle:F,Inverse:Q,FromToRotation:Q,Dot:F}},
 Color:{props:{white:'Color',black:'Color',red:'Color',green:'Color',blue:'Color',yellow:'Color',cyan:'Color',magenta:'Color',gray:'Color',grey:'Color',clear:'Color'},methods:{Lerp:'Color'}},
 Mathf:{props:{PI:F,Infinity:F,NegativeInfinity:F,Epsilon:F,Deg2Rad:F,Rad2Deg:F},methods:{Sin:F,Cos:F,Tan:F,Asin:F,Acos:F,Atan:F,Atan2:F,Sqrt:F,Pow:F,Exp:F,Log:F,Log10:F,Abs:F,Min:F,Max:F,Clamp:F,Clamp01:F,Lerp:F,LerpUnclamped:F,InverseLerp:F,MoveTowards:F,MoveTowardsAngle:F,LerpAngle:F,DeltaAngle:F,Round:F,Floor:F,Ceil:F,RoundToInt:I,FloorToInt:I,CeilToInt:I,Sign:F,Repeat:F,PingPong:F,SmoothDamp:F,SmoothDampAngle:F,Approximately:B,SmoothStep:F,PerlinNoise:F}},
 Random:{props:{value:F,insideUnitCircle:V2,insideUnitSphere:V3,onUnitSphere:V3,rotation:Q},methods:{Range:'*',InitState:'void'}},
 Time:{props:{deltaTime:F,fixedDeltaTime:F,time:F,timeSinceLevelLoad:F,unscaledDeltaTime:F,unscaledTime:F,timeScale:F,frameCount:I,realtimeSinceStartup:F,fixedTime:F,fixedUnscaledTime:F},methods:{}},
 Cursor:{props:{visible:B},methods:{SetCursor:'void'}},
 Input:{props:{mousePosition:V3,mouseScrollDelta:V2,anyKey:B,anyKeyDown:B},methods:{GetKey:B,GetKeyDown:B,GetKeyUp:B,GetAction:B,GetActionDown:B,GetActionUp:B,GetAxis:F,GetAxisRaw:F,GetButton:B,GetButtonDown:B,GetButtonUp:B,GetMouseButton:B,GetMouseButtonDown:B,GetMouseButtonUp:B,GetMouseButtonDownPosition:V3}},
 Physics:{props:{gravity:V3},methods:{Raycast:B,RaycastAll:'RaycastHit[]',SphereCast:B,SphereCastAll:'RaycastHit[]',CapsuleCast:B,CapsuleCastAll:'RaycastHit[]',BoxCast:B,OverlapCapsule:'Collider[]',CheckCapsule:B,OverlapSphere:'Collider[]',OverlapBox:'Collider[]',Linecast:B,CheckSphere:B,CheckBox:B,HasLineOfSight:B,IsInViewCone:B}},
 // WarLike: isometric grids (ISO.06, ISO.07, ISO.12). World positions in the script's own axes.
 // WarLike: the sky and the weather of the scene (environment-controls.js: the same as Blueprint and the Inspector).
 Sky:{props:{},methods:{Get:F,Set:'void',SetEnabled:'void',IsEnabled:B,GetHour:F,SetHour:'void',SetHazeColor:'void'}},
 Weather:{props:{},methods:{Get:F,Set:'void',SetEnabled:'void',IsEnabled:B,GetType:S,SetType:'void',Temperature:F}},
 Navigation:{props:{},methods:{SetGroupDestination:I,PreviewGroupDestination:I,ConfirmGroupDestination:I,CancelGroupDestination:'void',GetPreviewDestination:V3,GroundHeight:F,GroundSlope:F,WaterDepth:F}},
 Markers:{props:{},methods:{Rings:I,Clear:'void'}},
 Hud:{props:{},methods:{Alert:B,ClearAlerts:'void'}},
 Placement:{props:{},methods:{Snap:V3,CanPlace:B,BlockedBy:GO,ObjectsInRadius:'GameObject[]',Preview:B,Confirm:GO,Cancel:'void',GetPreviewPosition:V3}},
 Procedural:{props:{},methods:{Set:F,Get:F}},
 IsoGrid:{props:{},methods:{WorldToCell:V2,CellToWorld:V2,IsWalkable:B,FindPath:'Vector2[]',Direction:S,DirectionIndex:I,Move:V2,HeightAt:F,CanStep:B}},
 Physics2D:{props:{gravity:V2},methods:{Raycast:'RaycastHit2D',OverlapCircle:'Collider2D',OverlapCircleAll:'Collider2D[]',OverlapPoint:'Collider2D',OverlapBox:'Collider2D',OverlapBoxAll:'Collider2D[]',Linecast:'RaycastHit2D',RaycastAll:'RaycastHit2D[]',CircleCast:'RaycastHit2D',CircleCastAll:'RaycastHit2D[]',BoxCast:'RaycastHit2D',CapsuleCast:'RaycastHit2D',HasLineOfSight:B,IsInViewCone:B}},
 LayerMask:{props:{},methods:{GetMask:I,NameToLayer:I,LayerToName:S}},
 Animator:{props:{},methods:{StringToHash:I}},
 Debug:{props:{},methods:{Log:'void',LogWarning:'void',LogError:'void',DrawLine:'void',DrawRay:'void',Break:'void'}},
 GameObject:{props:{},methods:{Find:GO,FindWithTag:GO,FindGameObjectWithTag:GO,FindGameObjectsWithTag:'GameObject[]',CreatePrimitive:GO}},
 SceneManager:{props:{sceneCount:I,loadedSceneCount:I,sceneCountInBuildSettings:I},methods:{LoadScene:'void',GetActiveScene:'Scene',GetSceneByName:'Scene',GetSceneByBuildIndex:'Scene',GetSceneAt:'Scene',SetActiveScene:B,UnloadSceneAsync:'void',MoveGameObjectToScene:'void'}},
 PlayerPrefs:{props:{},methods:{SetInt:'void',GetInt:I,SetFloat:'void',GetFloat:F,SetString:'void',GetString:S,HasKey:B,DeleteKey:'void',DeleteAll:'void',Save:'void'}},
 Application:{props:{isPlaying:B,platform:S,targetFrameRate:I,productName:S,builtInPause:B},methods:{Quit:'void',OpenURL:'void'}},
 Screen:{props:{width:I,height:I},methods:{}},
 Camera:{props:{main:'Camera'},methods:{}},
 Object:{props:{},methods:{Instantiate:'*',Destroy:'void',FindObjectOfType:'*',FindObjectsOfType:'*',DontDestroyOnLoad:'void'}}
});
/** Static properties a script may assign. */
const NOT_HANDLED=animatorApi.ANIMATOR_NOT_HANDLED;
/** C# names of the Animator calls that differ from the shared dispatcher's. */
const ANIMATOR_CS=/** @type {Record<string,string>} */({GetCurrentAnimatorStateInfo:'GetCurrentStateInfo',GetNextAnimatorStateInfo:'GetNextStateInfo',GetAnimatorTransitionInfo:'GetTransitionInfo',
 GetCurrentAnimatorClipInfo:'GetCurrentClipInfo',GetNextAnimatorClipInfo:'GetNextClipInfo',GetCurrentAnimatorClipInfoCount:'GetCurrentClipInfoCount',GetNextAnimatorClipInfoCount:'GetNextClipInfoCount'});
/**
 * Animator calls from C#: the shared dispatcher of animator-api.js (the one WarScript and JavaScript use), with its
 * results wrapped in Unity's types (AnimatorStateInfo, AnimatorTransitionInfo).
 * @param {any} o @param {string} name @param {any[]} args
 */
function animatorCall(o,name,args){
 const method=ANIMATOR_CS[name]||name,r=animatorApi.callAnimator(o,method,args);
 return r===NOT_HANDLED?r:animatorApi.animatorScriptValue(method,r);
}
export const UNITY_STATIC_WRITES=Object.freeze(new Set(['Cursor.visible','Time.timeScale','Physics.gravity','Physics2D.gravity','Application.targetFrameRate','Application.builtInPause','Random.state']));
/** Functions MonoBehaviour gives a script without a receiver. */
export const UNITY_SELF_CALLS=Object.freeze({GetComponent:'*',TryGetComponent:B,GetComponentInChildren:'*',GetComponentInParent:'*',GetComponents:'*',GetComponentsInChildren:'*',GetComponentsInParent:'*',AddComponent:'*',CompareTag:B,SendMessage:'void',BroadcastMessage:'void',
 Instantiate:'*',Destroy:'void',DestroyImmediate:'void',DontDestroyOnLoad:'void',FindObjectOfType:'*',FindObjectsOfType:'*',print:'void'});
/** Names a script reads on itself (MonoBehaviour members). */
export const UNITY_SELF_READS=Object.freeze({gameObject:GO,transform:T,name:S,tag:S});
export const isUnityType=(/** @type {string} */t)=>UNITY_VALUE_TYPES.includes(t)||UNITY_OBJECT_TYPES.includes(t)||Object.hasOwn(UNITY_ENUMS,t);

// ---- Values -------------------------------------------------------------------------------------
const n=(/** @type {unknown} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const num=(/** @type {unknown} */v,/** @type {string} */what='valeur')=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error(what+' : nombre attendu.');return v};
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.max(a,Math.min(b,v));
export const isVector=(/** @type {any} */v)=>!!v&&typeof v==='object'&&!v.$native&&!v.$enum&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&!('w' in v);
export const isQuaternion=(/** @type {any} */v)=>!!v&&typeof v==='object'&&['x','y','z','w'].every(k=>Number.isFinite(v[k]));
export const isColor=(/** @type {any} */v)=>!!v&&typeof v==='object'&&['r','g','b'].every(k=>Number.isFinite(v[k]));
export const isNative=(/** @type {any} */v)=>!!v&&typeof v==='object'&&typeof v.$native==='string';
export const isEnum=(/** @type {any} */v)=>!!v&&typeof v==='object'&&typeof v.$enum==='string';
const v3=(/** @type {number} */x=0,/** @type {number} */y=0,/** @type {number} */z=0)=>({x,y,z});
const v2=(/** @type {number} */x=0,/** @type {number} */y=0)=>({x,y});
const vec=(/** @type {any} */v,/** @type {string} */what='Vector3')=>{if(!isVector(v))throw Error(what+' attendu.');return {x:v.x,y:v.y,z:n(v.z)}};
const add=(/** @type {Vec} */a,/** @type {Vec} */b)=>v3(a.x+b.x,a.y+b.y,n(a.z)+n(b.z)),sub=(/** @type {Vec} */a,/** @type {Vec} */b)=>v3(a.x-b.x,a.y-b.y,n(a.z)-n(b.z)),scale=(/** @type {Vec} */a,/** @type {number} */k)=>v3(a.x*k,a.y*k,n(a.z)*k);
const dot=(/** @type {Vec} */a,/** @type {Vec} */b)=>a.x*b.x+a.y*b.y+n(a.z)*n(b.z),len=(/** @type {Vec} */a)=>Math.sqrt(dot(a,a));
const cross=(/** @type {Vec} */a,/** @type {Vec} */b)=>v3(a.y*n(b.z)-n(a.z)*b.y,n(a.z)*b.x-a.x*n(b.z),a.x*b.y-a.y*b.x);
const normalize=(/** @type {Vec} */a)=>{const l=len(a);return l>1e-5?scale(a,1/l):v3()};
const same2=(/** @type {any} */a,/** @type {Vec} */r)=>('z' in a)?r:v2(r.x,r.y);
const deg=Math.PI/180;
// Quaternions in Unity's frame (left-handed, y up). Euler order Z, X, Y as Unity.
const qmul=(/** @type {any} */a,/** @type {any} */b)=>({x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z});
const axisAngle=(/** @type {Vec} */axis,/** @type {number} */degrees)=>{const u=normalize(axis),h=degrees*deg/2,s=Math.sin(h);return {x:u.x*s,y:u.y*s,z:n(u.z)*s,w:Math.cos(h)}};
export const euler=(/** @type {number} */x,/** @type {number} */y,/** @type {number} */z)=>qmul(qmul(axisAngle(v3(0,1,0),y),axisAngle(v3(1,0,0),x)),axisAngle(v3(0,0,1),z));
const qnorm=(/** @type {any} */q)=>{const l=Math.hypot(q.x,q.y,q.z,q.w)||1;return {x:q.x/l,y:q.y/l,z:q.z/l,w:q.w/l}};
export const rotateVec=(/** @type {any} */q,/** @type {Vec} */v)=>{const z=n(v.z),t=v3(2*(q.y*z-q.z*v.y),2*(q.z*v.x-q.x*z),2*(q.x*v.y-q.y*v.x));return v3(v.x+q.w*t.x+q.y*t.z-q.z*t.y,v.y+q.w*t.y+q.z*t.x-q.x*t.z,z+q.w*t.z+q.x*t.y-q.y*t.x)};
const wrap360=(/** @type {number} */a)=>((a%360)+360)%360;
export function toEuler(/** @type {any} */q){
 const m=qnorm(q),sinX=clamp(2*(m.w*m.x-m.y*m.z),-1,1),x=Math.asin(sinX);
 let y,z;
 if(Math.abs(sinX)<.9999){y=Math.atan2(2*(m.w*m.y+m.x*m.z),1-2*(m.x*m.x+m.y*m.y));z=Math.atan2(2*(m.w*m.z+m.x*m.y),1-2*(m.x*m.x+m.z*m.z))}
 else{y=Math.atan2(-2*(m.x*m.z-m.w*m.y),1-2*(m.y*m.y+m.z*m.z));z=0}
 return v3(wrap360(x/deg),wrap360(y/deg),wrap360(z/deg));
}
const lookRotation=(/** @type {Vec} */forward,/** @type {Vec} */upward=v3(0,1,0))=>{
 const f=normalize(forward);if(len(f)<1e-6)return {x:0,y:0,z:0,w:1};
 const yaw=Math.atan2(f.x,n(f.z))/deg,pitch=-Math.asin(clamp(f.y,-1,1))/deg;
 let q=euler(pitch,yaw,0);
 // Roll so that up stays as close as possible to the requested up.
 const up=rotateVec(q,v3(0,1,0)),want=normalize(sub(upward,scale(f,dot(upward,f))));
 if(len(want)>1e-6){const roll=Math.atan2(dot(cross(up,want),f),dot(up,want))/deg;if(Math.abs(roll)>1e-3)q=qmul(axisAngle(f,roll),q)}
 return qnorm(q);
};
const slerp=(/** @type {any} */a,/** @type {any} */b,/** @type {number} */t)=>{let d=a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w;const bb=d<0?{x:-b.x,y:-b.y,z:-b.z,w:-b.w}:b;d=Math.abs(d);if(d>.9995)return qnorm({x:a.x+(bb.x-a.x)*t,y:a.y+(bb.y-a.y)*t,z:a.z+(bb.z-a.z)*t,w:a.w+(bb.w-a.w)*t});const th=Math.acos(d),s=Math.sin(th),k1=Math.sin((1-t)*th)/s,k2=Math.sin(t*th)/s;return {x:a.x*k1+bb.x*k2,y:a.y*k1+bb.y*k2,z:a.z*k1+bb.z*k2,w:a.w*k1+bb.w*k2}};
const qangle=(/** @type {any} */a,/** @type {any} */b)=>{const d=Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w));return d>1-1e-6?0:2*Math.acos(d)/deg};
const color=(/** @type {number} */r,/** @type {number} */g,/** @type {number} */b,/** @type {number} */a=1)=>({r,g,b,a});
const hexColor=(/** @type {any} */hex)=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||''));if(!m)return color(1,1,1,1);const v=parseInt(m[1],16);return color((v>>16&255)/255,(v>>8&255)/255,(v&255)/255,1)};
const toHex=(/** @type {any} */c)=>'#'+[c.r,c.g,c.b].map(v=>Math.round(clamp(n(v),0,1)*255).toString(16).padStart(2,'0')).join('');

/** Arithmetic on Unity values (the VM calls it before its own number/string rules). Returns undefined when not concerned. @param {string} op @param {any} a @param {any} b */
export function unityBinary(op,a,b){
 if(op==='*'&&isQuaternion(a)&&isQuaternion(b))return qmul(a,b);
 if(op==='*'&&isQuaternion(a)&&isVector(b))return same2(b,rotateVec(a,b));
 if(isColor(a)&&isColor(b)&&['+','-','*'].includes(op)){const [r,g,bl,al]=['r','g','b','a'].map(k=>op==='+'?a[k]+b[k]:op==='-'?a[k]-b[k]:a[k]*b[k]);return color(r,g,bl,al)}
 if(isColor(a)&&typeof b==='number'&&['*','/'].includes(op)){const [r,g,bl,al]=['r','g','b','a'].map(k=>op==='*'?a[k]*b:a[k]/b);return color(r,g,bl,al)}
 if(typeof a==='number'&&isColor(b)&&op==='*')return unityBinary('*',b,a);
 if(isVector(a)&&isVector(b)){
  if(op==='+'||op==='-'){const r=op==='+'?add(a,b):sub(a,b);return ('z' in a)||('z' in b)?r:v2(r.x,r.y)}
  if(op==='=='||op==='!=')return (len(sub(a,b))<1e-5)===(op==='==');
 }
 if(isQuaternion(a)&&isQuaternion(b)&&(op==='=='||op==='!='))return (qangle(a,b)<1e-3)===(op==='==');
 if(isVector(a)&&typeof b==='number'&&(op==='*'||op==='/')){if(op==='/'&&b===0)throw Error('Division par zéro.');return same2(a,scale(a,op==='*'?b:1/b))}
 if(typeof a==='number'&&isVector(b)&&op==='*')return same2(b,scale(b,a));
 if(isEnum(a)||isEnum(b)){
  // [Flags]: (flags & CollisionFlags.Below) != 0, flags |= CollisionFlags.Above.
  if(isEnum(a)&&isEnum(b)&&a.$enum===b.$enum&&UNITY_FLAG_ENUMS[a.$enum]&&['&','|','^'].includes(op)){const x=enumNumber(a),y=enumNumber(b);return enumFromNumber(a.$enum,op==='&'?x&y:op==='|'?x|y:x^y)}
  if(op==='=='||op==='!='){if(isEnum(a)&&isEnum(b))return (a.$enum===b.$enum&&enumNumber(a)===enumNumber(b))===(op==='==');const e=isEnum(a)?a:b,k=isEnum(a)?b:a;if(typeof k==='number')return (enumNumber(e)===k)===(op==='==');return op==='!='}}
 if((isNative(a)||a===null)&&(isNative(b)||b===null)&&(op==='=='||op==='!='))return (sameObject(a,b))===(op==='==');
 return undefined;
}
const sameObject=(/** @type {any} */a,/** @type {any} */b)=>a===b||!!a&&!!b&&a.$native===b.$native&&a.id===b.id&&a.script===b.script&&a.key===b.key;
/** Unity's implicit bool: a destroyed object, a RaycastHit2D that hit nothing, null are false. @param {any} v @param {any[]} [entities] */
export function unityTruthy(v,entities){
 if(isNative(v)){if(v.$native==='RaycastHit2D')return v.hit===true;if(typeof v.id==='number'&&entities){const e=entityById(entities,v.id);return !!e&&!e._sequenceDestroyed}return true}
 return !!v;
}
/** Copies of value types (structs are copied on assignment). @param {string} type @param {any} value */
export function unityValue(type,value){
 if(type==='Vector3'){if(!isVector(value))throw Error('Vector3 attendu.');return v3(value.x,value.y,n(value.z))}
 if(type==='Vector2'){if(!isVector(value))throw Error('Vector2 attendu.');return v2(value.x,value.y)}
 if(type==='Quaternion'){if(!isQuaternion(value))throw Error('Quaternion attendu.');return {x:value.x,y:value.y,z:value.z,w:value.w}}
 if(type==='Color'){if(!isColor(value))throw Error('Color attendue.');return color(value.r,value.g,value.b,n(value.a,1))}
 if(Object.hasOwn(UNITY_ENUMS,type)){if(isEnum(value)&&value.$enum===type)return value;throw Error(type+' attendu.')}
 if(value===null)return null;
 if(!isNative(value))throw Error(type+' attendu.');
 if(type==='Object'||type==='Component'||type==='MonoBehaviour'&&value.$native==='Script')return value;
 if(componentFamily(value.$native)!==componentFamily(type)&&value.$native!==type&&!(value.$native==='Script'&&value.script===type))throw Error('Un '+value.$native+' ne va pas dans '+type+'.');
 return value;
}
const componentFamily=(/** @type {string} */t)=>['BoxCollider','SphereCollider','CapsuleCollider','MeshCollider','Collider'].includes(t)?'Collider':['BoxCollider2D','CircleCollider2D','CapsuleCollider2D','PolygonCollider2D','EdgeCollider2D','Collider2D'].includes(t)?'Collider2D':t;
/** Unity-like text of a value (Debug.Log). @param {any} v */
export function unityText(v){
 const f=(/** @type {number} */x)=>(Math.round(x*100)/100).toFixed(2);
 if(isQuaternion(v))return '('+[v.x,v.y,v.z,v.w].map(f).join(', ')+')';
 if(isColor(v))return 'RGBA('+[v.r,v.g,v.b,n(v.a,1)].map(x=>x.toFixed(3)).join(', ')+')';
 if(isVector(v))return '('+('z' in v?[v.x,v.y,n(v.z)]:[v.x,v.y]).map(f).join(', ')+')';
 if(isEnum(v))return v.value;
 if(isNative(v))return (v.name?v.name+' ':'')+'('+v.$native+')';
 return undefined;
}

// ---- Scene objects --------------------------------------------------------------------------------
const COLLIDERS_3D=COLLIDER_KEYS_3D;
const COLLIDERS_2D=['boxCollider2d','circleCollider2d','capsuleCollider2d','polygonCollider2d','edgeCollider2d','compositeCollider2d','customCollider2d','tilemapCollider2d','collider2d'];
/** Which data a component type reads on an object (null: the type is always there). */
const componentKeys=/** @type {Record<string,(o:any,three:boolean)=>string|null|false>} */({
 Transform:()=>null,GameObject:()=>null,Rigidbody:o=>o.rigidbody3d?'rigidbody3d':false,Rigidbody2D:o=>o.rigidbody2d?'rigidbody2d':false,CharacterController:o=>o.characterController?'characterController':false,
 Collider:o=>colliderComponentKey3d(o),BoxCollider:o=>colliderComponentKey3d(o,'BoxCollider'),SphereCollider:o=>colliderComponentKey3d(o,'SphereCollider'),CapsuleCollider:o=>colliderComponentKey3d(o,'CapsuleCollider'),MeshCollider:o=>colliderComponentKey3d(o,'MeshCollider'),
 Collider2D:o=>COLLIDERS_2D.find(k=>o[k])||false,BoxCollider2D:o=>o.boxCollider2d?'boxCollider2d':o.collider2d&&(o.collider2d.shape||'box')==='box'?'collider2d':false,CircleCollider2D:o=>o.circleCollider2d?'circleCollider2d':o.collider2d?.shape==='circle'?'collider2d':false,
 CapsuleCollider2D:o=>o.capsuleCollider2d?'capsuleCollider2d':o.collider2d?.shape==='capsule'?'collider2d':false,PolygonCollider2D:o=>o.polygonCollider2d?'polygonCollider2d':false,EdgeCollider2D:o=>o.edgeCollider2d?'edgeCollider2d':false,
 Animator:o=>o.animatorGraph?'animatorGraph':false,NavMeshAgent:o=>o.navMeshAgent?'navMeshAgent':false,AudioSource:o=>Object.hasOwn(o,'audioEnabled')?'audioEnabled':false,Light:o=>o.lightType&&o.lightType!=='none'?'lightType':false,
 Camera:(o,three)=>three?(o.sceneCamera3d?'sceneCamera3d':false):(o.camera2d?'camera2d':false),SpriteRenderer:(o,three)=>!three?'spriteRenderer2d':false,ParticleSystem:o=>o.particleSystem?'particleSystem':false,
 // Unity UI: a Button carries its own label here (Unity puts a Text child under it).
 RectTransform:o=>o.uiRect?'uiRect':false,Canvas:o=>o.uiCanvas?'uiCanvas':false,CanvasGroup:o=>o.canvasGroup?'canvasGroup':false,
 Text:o=>uiKind(o,['text','button'])?'uiElement':false,TMP_Text:o=>uiKind(o,['text','button'])?'uiElement':false,TextMeshProUGUI:o=>uiKind(o,['text','button'])?'uiElement':false,
 Image:o=>uiKind(o,['image','panel','button'])?'uiElement':false,RawImage:o=>uiKind(o,['rawImage'])?'uiElement':false,Button:o=>uiKind(o,['button'])?'uiElement':false,
 Toggle:o=>o.uiToggle?'uiToggle':false,Slider:o=>o.uiSlider?'uiSlider':false,Scrollbar:o=>o.uiScrollbar?'uiScrollbar':false,Dropdown:o=>o.uiDropdown?'uiDropdown':false,TMP_Dropdown:o=>o.uiDropdown?'uiDropdown':false,
 InputField:o=>o.uiInputField?'uiInputField':false,TMP_InputField:o=>o.uiInputField?'uiInputField':false,ScrollRect:o=>o.uiScrollRect?'uiScrollRect':false
});
const uiKind=(/** @type {any} */o,/** @type {string[]} */kinds)=>!!o.uiElement&&kinds.includes(o.uiElement.kind||'panel')&&!['uiToggle','uiSlider','uiScrollbar','uiDropdown','uiInputField','uiScrollRect'].some(k=>o[k]);
const RECT_MEMBERS=new Set(['anchoredPosition','sizeDelta','anchorMin','anchorMax','pivot','rect','offsetMin','offsetMax']);
const UI_EVENTS=/** @type {Record<string,string>} */({onClick:'click',onValueChanged:'valueChanged',onEndEdit:'endEdit',onPointerEnter:'pointerEnter',onPointerExit:'pointerExit'});
export const unityComponentKnown=(/** @type {string} */t)=>Object.hasOwn(componentKeys,t);
/** Engine data added by AddComponent<T>(). */
const addable=/** @type {Record<string,(o:any)=>void>} */({
 Rigidbody:o=>{o.rigidbody3d??={enabled:true,kinematic:false,lockRotations:false,ccd:true,mass:1,gravity:9.81,restitution:0,friction:.6,vx:0,vy:0,vz:0};if(!colliderComponentKey3d(o))o.boxCollider={enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,sizeX:0,sizeY:0,sizeZ:0,friction:.6,bounciness:0};o.collision3d=true},
 Rigidbody2D:o=>{o.rigidbody2d??={enabled:true,bodyType:'dynamic',mass:1,gravity:980,gravityScale:1,restitution:0,friction:.8,vx:0,vy:0,linearDamping:0,angularDamping:.05,angularVelocity:0}},
 BoxCollider:o=>{if(!colliderComponentKey3d(o,'BoxCollider'))o.boxCollider??={enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,sizeX:0,sizeY:0,sizeZ:0,friction:.6,bounciness:0};o.collision3d=true},
 SphereCollider:o=>{if(!colliderComponentKey3d(o,'SphereCollider'))o.sphereCollider??={enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,radius:0,friction:.6,bounciness:0};o.collision3d=true},
 BoxCollider2D:o=>{o.boxCollider2d??={enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,sizeX:0,sizeY:0,edgeRadius:0,layer:0,mask:4294967295};o.collision2d=true},
 CircleCollider2D:o=>{o.circleCollider2d??={enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,radius:0,layer:0,mask:4294967295};o.collision2d=true}
});

// Ground sampling for scripts (Navigation.GroundHeight / GroundSlope / WaterDepth): the same Gaia
// environment query navigation itself uses (heightfield height, slope, water depth at a world x/z,
// metres), so a game script — a helicopter choosing a landing spot, say — reads the real ground
// instead of guessing. Building the query profiles rivers, so it is cached per entity list and
// rebuilt only when a terrain or water body appears, disappears, is edited (terrainRevision3d)
// or moves. No scene values here: the answer comes from the scene's own terrain and water.
const environmentQueries=new WeakMap();
/** @param {any[]} entities */
function environmentQuery(entities){
 const signature=entities.length+'|'+entities.filter(o=>o&&(o.terrainHeightfield||o.gaiaRiver3d||o.gaiaLake3d))
  .map(o=>o.id+':'+(Number(o.terrainRevision3d)||0)+':'+(Number(o.elevation3d)||0)+':'+(o.enabled===false?0:1)).join(',');
 const cached=environmentQueries.get(entities);
 if(cached&&cached.signature===signature)return cached.query;
 const query=createEnvironmentQuery(entities);
 environmentQueries.set(entities,{signature,query});
 return query;
}
/** Shared tag-group indexes, one per entities list (see tagGroups in createUnityApi).
 * @type {WeakMap<any[],{version:number,frame:number,tick:number,byTag:Map<string,any[]>,firstByTag:Map<string,any>}>} */
const tagRegistries=new WeakMap();
/**
 * The Unity API of one script. `env` gives the object, the frame context and the clock; `env.scripts`
 * (from the runtime) reaches the other scripts of the scene.
 * @param {UnityEnv} env
 */
export function createUnityApi(env){
 const three=()=>env.ctx?.mode==='3d',unity=()=>env.component?.unityAxes===true;
 const entities=()=>/** @type {any[]} */(env.ctx?.entities||[]);
 const byId=(/** @type {number} */id)=>entityById(entities(),id);
 const live=(/** @type {any} */ref)=>{if(ref===null||ref===undefined)throw Error('NullReferenceException : la référence est null.');const o=byId(ref.id);if(!o||o._sequenceDestroyed)throw Error('MissingReferenceException : l’objet '+(ref.name||'#'+ref.id)+' a été détruit.');return o};
 const ref=(/** @type {string} */type,/** @type {any} */o)=>o?{$native:type,id:o.id,name:String(o.name||'')}:null;
 const self=()=>env.entity;
 const flipY=()=>!three()&&unity();
 // ---- Positions (metres). Unity frame: centre, y up in 2D. Historical frame: corner, screen y in 2D.
 const worldOf=(/** @type {any} */o)=>{
  // Unity axes: the pivot (centre) of the object, scale inherited from parents included (scene-graph-v2 pivot frames).
  if(three()){if(unity()){const f=pivotFrame3d(hasAffinePose(o)?o.worldMatrix3d:legacyReferenceMatrix3d(o),o);return v3(f[12],f[13],f[14])}return v3(n(o.x)/64,n(o.elevation3d),n(o.y)/64)}
  // 2D: transform.position is the sprite pivot, as in Unity (rectangle centre by default).
  if(unity()){const u=spritePivotUnit2d(o);return v3((n(o.x)+n(o.w,32)*u.x)/64,-(n(o.y)+n(o.h,32)*u.y)/64,0)}
  return v3(n(o.x)/64,n(o.y)/64,0);
 };
 // Nav Mesh Agent points: Unity positions ↔ the agent's ground point in scene pixels (nav-mesh-agent.js).
 const agentMode=()=>three()?'3d':'2d';
 const toAgentPx=(/** @type {any} */o,/** @type {Vec} */p)=>{if(three())return unity()?{x:p.x*64,y:n(p.z)*64}:{x:p.x*64+n(o.w,32)/2,y:n(p.z)*64+n(o.depth3d??o.h,32)/2};if(unity())return {x:p.x*64,y:-p.y*64};const u=spritePivotUnit2d(o);return {x:p.x*64+n(o.w,32)*u.x,y:p.y*64+n(o.h,32)*u.y}};
 const fromAgentPx=(/** @type {any} */o,/** @type {{x:number,y:number}} */q)=>{if(three())return unity()?v3(q.x/64,worldOf(o).y,q.y/64):v3((q.x-n(o.w,32)/2)/64,worldOf(o).y,(q.y-n(o.depth3d??o.h,32)/2)/64);if(unity())return v3(q.x/64,-q.y/64,0);const u=spritePivotUnit2d(o);return v3((q.x-n(o.w,32)*u.x)/64,(q.y-n(o.h,32)*u.y)/64,0)};
 const descendants=(/** @type {any} */root)=>{const out=/** @type {any[]} */([]),stack=[root.id];while(stack.length){const id=stack.pop();for(const o of entities())if(o.parentId===id&&!out.includes(o)){out.push(o);stack.push(o.id)}}return out};
 const setWorld=(/** @type {any} */o,/** @type {Vec} */p)=>{
  const before=worldOf(o);
  if(three()){if(unity()){/* move by the pivot's offset: the world matrix (scale, shear) follows, see updateEditorEntityHierarchy3d */const d=sub(p,before);o.x=n(o.x)+d.x*64;o.elevation3d=n(o.elevation3d)+d.y;o.y=n(o.y)+n(d.z)*64}else{o.x=p.x*64;o.elevation3d=p.y;o.y=n(p.z)*64}}
  else if(unity()){const u=spritePivotUnit2d(o);o.x=p.x*64-n(o.w,32)*u.x;o.y=-p.y*64-n(o.h,32)*u.y}
  else{o.x=p.x*64;o.y=p.y*64}
  // 2D has no hierarchy pass: children move with their parent, as in Unity.
  if(!three()){const dx=(p.x-before.x)*64,dy=(unity()?-(p.y-before.y):p.y-before.y)*64;for(const child of descendants(o)){child.x=n(child.x)+dx;child.y=n(child.y)+dy}}
 };
 // 3D: the renderer turns yaw clockwise (rotationQuaternion3d negates Y), so
 // the script-facing Unity euler Y is the negation of the stored rotation.
 // Without this, transform.forward / LookRotation aimed in mirror
 // left/right of the drawn model (REALISTIC.FIX.FACING).
 const eulerOf=(/** @type {any} */o)=>three()?v3(n(o.rotationX3d),-n(o.rotation),n(o.rotationZ3d)):v3(0,0,unity()?-n(o.rotation):n(o.rotation));
 const setEuler=(/** @type {any} */o,/** @type {Vec} */e)=>{if(three()){o.rotationX3d=e.x;o.rotation=-e.y;o.rotationZ3d=n(e.z)}else{const before=snapshotPose2d(o);o.rotation=unity()?-n(e.z):n(e.z);propagatePose2d(entities(),o,before)}};
 const rotationOf=(/** @type {any} */o)=>{const e=eulerOf(o);return euler(e.x,e.y,n(e.z))};
 const dirOf=(/** @type {any} */o,/** @type {Vec} */local)=>{if(three())return rotateVec(rotationOf(o),local);const a=n(eulerOf(o).z)*deg,c=Math.cos(a),s=Math.sin(a);return v3(local.x*c-local.y*s,local.x*s+local.y*c,0)};
 // ---- Velocities (m/s)
 const rb3=(/** @type {any} */o)=>{const rb=o.rigidbody3d;if(!rb)throw Error('MissingComponentException : '+(o.name||'objet')+' n’a pas de Rigidbody.');return rb};
 const rb2=(/** @type {any} */o)=>{const rb=o.rigidbody2d;if(!rb)throw Error('MissingComponentException : '+(o.name||'objet')+' n’a pas de Rigidbody2D.');return rb};
 const vel3=(/** @type {any} */o)=>{const rb=rb3(o);return v3(n(rb.vx)/64,n(rb.vy),n(rb.vz)/64)};
 const setVel3=(/** @type {any} */o,/** @type {Vec} */v)=>{const rb=rb3(o);rb.vx=v.x*64;rb.vy=v.y;rb.vz=n(v.z)*64};
 const vel2=(/** @type {any} */o)=>{const rb=rb2(o),k=flipY()?-1:1;return v2(n(rb.vx)/64,k*n(rb.vy)/64)};
 const setVel2=(/** @type {any} */o,/** @type {Vec} */v)=>{const rb=rb2(o),k=flipY()?-1:1;rb.vx=v.x*64;rb.vy=k*v.y*64};
 const massOf=(/** @type {any} */o)=>Math.max(.0001,n((three()?o.rigidbody3d:o.rigidbody2d)?.mass,1));
 const fixedDt=.02;
 /** ForceMode → velocity change. @param {Vec} f @param {any} mode @param {number} m */
 const deltaV=(f,mode,m)=>{const k=isEnum(mode)?mode.value:'Force';return k==='Impulse'?scale(f,1/m):k==='VelocityChange'?f:k==='Acceleration'?scale(f,fixedDt):scale(f,fixedDt/m)};
 // ---- Components
 const component=(/** @type {any} */o,/** @type {string} */type)=>{
  if(componentKeys[type]){const k=componentKeys[type](o,three());return k===false?null:{$native:type,id:o.id,name:String(o.name||''),...(k?{key:k}:{})}}
  const script=env.scripts?.find?.(o.id,type);return script?{$native:'Script',id:o.id,script:type,name:String(o.name||'')}:null;
 };
 // Every component of a type on one object (several scripts of the same class count separately).
 const allComponents=(/** @type {any} */o,/** @type {string} */type)=>{if(!componentKeys[type]&&env.scripts?.findAll){return env.scripts.findAll(o.id,type).map((/** @type {any} */s)=>({$native:'Script',id:o.id,script:type,name:String(o.name||''),...(s?.index!==undefined?{index:s.index}:{})}))}const c=component(o,type);return c?[c]:[]};
 const getComponent=(/** @type {any} */o,/** @type {string} */type)=>{if(!type)throw Error('GetComponent<T>() : précise le type entre < >.');return component(o,type)};
 const ownerOf=(/** @type {any} */target)=>{if(target===null||target===undefined)throw Error('NullReferenceException : la référence est null.');if(!isNative(target))throw Error('Objet Unity attendu.');return live(target)};
 // ---- Physics queries
 const box3=(/** @type {any} */o)=>{const x=n(o.x)/64,y=n(o.elevation3d),z=n(o.y)/64;return {min:v3(x,y,z),max:v3(x+n(o.w,32)/64,y+n(o.h,32)/64,z+n(o.depth3d??o.h,32)/64)}};
 const box2=(/** @type {any} */o)=>{const s={x:n(o.x),y:n(o.y),w:n(o.w,32),h:n(o.h,32)};if(unity())return {min:v3(s.x/64,-(s.y+s.h)/64,0),max:v3((s.x+s.w)/64,-s.y/64,0)};return {min:v3(s.x/64,s.y/64,0),max:v3((s.x+s.w)/64,(s.y+s.h)/64,0)}};
 const solid2d=(/** @type {any} */o)=>o.enabled!==false&&!o._sequenceDestroyed&&o.collision2d!==false&&(COLLIDERS_2D.some(k=>o[k]&&o[k].enabled!==false)||o.solid2d===true);
 // QueryTriggerInteraction is explicit and opt-in. UseGlobal retains the historical
 // WarLike default (ignore triggers); no persistent project setting is introduced.
 const queryTriggers=(/** @type {any} */policy,/** @type {boolean} */two)=>{
  if(policy===undefined||two)return false;
  if(!isEnum(policy)||policy.$enum!=='QueryTriggerInteraction'||!['UseGlobal','Ignore','Collide'].includes(policy.value))throw Error('QueryTriggerInteraction attendu.');
  return policy.value==='Collide';
 };
 const queryColliderAllowed=(/** @type {any} */o,/** @type {boolean} */two,/** @type {boolean} */triggers)=>{
  if(!activeInHierarchy(o))return false;
  if(!two)return queryCollider3d(o,triggers);
  if(!solid2d(o))return false;
  const keys=COLLIDERS_2D;
  // Never let colliders from the other dimension decide whether a hit is a trigger.
  const declared=keys.filter(k=>o[k]&&typeof o[k]==='object');
  const enabled=declared.filter(k=>o[k].enabled!==false);
  if(declared.length&&!enabled.length)return false;
  if(!enabled.length)return true; // legacy implicit solid
  return triggers||enabled.some(k=>o[k].isTrigger!==true);
 };
 /** Ray against boxes: nearest hit {o, distance, normal}. @param {Vec} origin @param {Vec} dir @param {number} max @param {boolean} two @param {number} mask */
 function rayBoxes(origin,dir,max,two,mask,{inflate=0,all=/** @type {any[]|null} */(null),triggers=false}={}){
  const d=normalize(dir);if(len(d)<1e-9)return null;let best=null;
  for(const o of entities()){
   if(o===self()&&!includeSelf||!queryColliderAllowed(o,two,triggers)||!layerAllowed(o,mask))continue;
   // The collider's real shape (rotated box, sphere, capsule; rounded 2D boxes, circles, capsules), grown by the
   // swept sphere's radius (physics-queries.js): exact rays and sphere / circle casts with surface normals.
   const shapes=two?[roundedBox2d(o,unity())]:queryRoundedBoxes3d(o,triggers);
   const cast=shapes.reduce((best,shape)=>{const hit=castRoundedBox(v3(n(origin.x),n(origin.y),two?0:n(origin.z)),d,max,shape,inflate);return hit&&(!best||hit.distance<best.distance)?hit:best},/** @type {ReturnType<typeof castRoundedBox>} */(null));
   if(cast){const hit={o,distance:cast.distance,normal:two?v3(cast.normal.x,cast.normal.y,0):v3(cast.normal.x,cast.normal.y,cast.normal.z)};if(all)all.push({...hit,point:add(origin,scale(d,cast.distance))});if(!best||cast.distance<best.distance)best=hit}
  }
  if(all)all.sort((p,q)=>p.distance-q.distance);
  return best&&{...best,point:add(origin,scale(d,best.distance))};
 }
 let includeSelf=false;
 // Layers: Unity's built-in ones, then the scene's own layer names (Inspector › Layer) from 8 up, in order of appearance.
 const BUILTIN_LAYERS=['Default','TransparentFX','Ignore Raycast','','Water','UI'];
 const layerNames=()=>{const names=BUILTIN_LAYERS.slice();while(names.length<8)names.push('');for(const o of entities()){const v=typeof o.layer==='string'?o.layer.trim():'';if(v&&!names.includes(v)&&names.length<32)names.push(v)}return names};
 const nameToLayer=(/** @type {string} */name)=>{const i=layerNames().indexOf(String(name));return i<0||!String(name)?-1:i};
 const layerOf=(/** @type {any} */o)=>Number.isInteger(o.layer)?o.layer:typeof o.layer==='string'&&o.layer.trim()?Math.max(0,nameToLayer(o.layer.trim())):0;
 const layerAllowed=(/** @type {any} */o,/** @type {number} */mask)=>{if(mask===undefined||mask===-1||mask>>>0===4294967295)return true;return ((mask>>>0)&(1<<layerOf(o)))!==0};
 /** @param {Vec} origin @param {Vec} dir @param {number} max @param {boolean} two @param {number} mask */
 function raycast(origin,dir,max,two,mask,triggers=false){
  // The ray starts inside the caster: like Unity's default, the caster's own collider is skipped.
  const hit=rayBoxes(origin,dir,max,two,mask,{triggers});return hit;
 }
 // Overlap queries (Unity: triggers included): an active object with an enabled collider, not destroyed.
 const queryable=(/** @type {any} */o,/** @type {boolean} */two)=>!!o&&o.enabled!==false&&!o._sequenceDestroyed&&activeInHierarchy(o)&&(two?solid2d(o)||COLLIDERS_2D.some(k=>o[k]&&typeof o[k]==='object'&&o[k].enabled!==false):queryCollider3d(o,true));
 const overlap=(/** @type {Vec} */c,/** @type {number} */r,/** @type {boolean} */two,/** @type {number} */mask)=>entities().filter(o=>queryable(o,two)&&layerAllowed(o,mask)&&(two?[roundedBox2d(o,unity())]:queryRoundedBoxes3d(o,true)).some(shape=>distanceToRoundedBox(v3(n(c.x),n(c.y),two?0:n(c.z)),shape)<=r+1e-9));
 // ---- Input
 const keyNames=(/** @type {any} */k)=>{
  if(isEnum(k)){const v=String(k.value);
   const map=/** @type {Record<string,string[]>} */({Space:[' ','space'],Return:['enter'],KeypadEnter:['enter'],Escape:['escape'],Backspace:['backspace'],Tab:['tab'],Delete:['delete'],UpArrow:['arrowup'],DownArrow:['arrowdown'],LeftArrow:['arrowleft'],RightArrow:['arrowright'],LeftShift:['shift'],RightShift:['shift'],LeftControl:['control'],RightControl:['control'],LeftAlt:['alt'],RightAlt:['alt'],Comma:[','],Period:['.'],Slash:['/'],Minus:['-'],Equals:['=']});
   if(map[v])return map[v];if(/^[A-Z]$/.test(v))return [v.toLowerCase()];if(/^(Alpha|Keypad)\d$/.test(v))return [v.slice(-1)];return [v.toLowerCase()]}
  if(typeof k==='string'){const s=k.toLowerCase();return s==='space'?[' ','space']:s.startsWith('left ')||s.startsWith('right ')?[s.split(' ')[1]]:[s==='up'?'arrowup':s==='down'?'arrowdown':s==='left'?'arrowleft':s==='right'?'arrowright':s==='return'?'enter':s]}
  throw Error('KeyCode ou nom de touche attendu.');
 };
 const has=(/** @type {Set<string>|undefined} */set,/** @type {string[]} */names)=>!!set&&names.some(k=>set.has(k));
 const pointerState=()=>env.ctx?.pointer||{};
 const mouseKey=(/** @type {any} */k)=>isEnum(k)&&/^Mouse\d$/.test(k.value)?Number(k.value.slice(-1)):-1;
 const keyHeld=(/** @type {any} */k)=>{const m=mouseKey(k);if(m>=0)return !!pointerState().buttons?.has?.(m)||m===0&&pointerState().down===true;return has(env.ctx?.keys,keyNames(k))};
 const keyDown=(/** @type {any} */k)=>{const m=mouseKey(k);if(m>=0)return !!pointerState().pressed?.has?.(m);return has(env.ctx?.pressedKeys,keyNames(k))||has(env.ctx?.keys,keyNames(k))&&!has(env.ctx?.previousKeys,keyNames(k))};
 const keyUp=(/** @type {any} */k)=>{const m=mouseKey(k);if(m>=0)return !!pointerState().released?.has?.(m);return !has(env.ctx?.keys,keyNames(k))&&has(env.ctx?.previousKeys,keyNames(k))};
 const axes=/** @type {Record<string,[string[],string[]]>} */({Horizontal:[['a','q','arrowleft'],['d','arrowright']],Vertical:[['s','arrowdown'],['w','z','arrowup']]});
 const buttons=/** @type {Record<string,any[]>} */({Jump:[' ','space'],Fire1:['control',{mouse:0}],Fire2:['alt',{mouse:1}],Fire3:['shift',{mouse:2}],Submit:['enter',' '],Cancel:['escape']});
 const button=(/** @type {string} */name,/** @type {'held'|'down'|'up'} */how)=>{const list=buttons[name];if(!list)throw Error('Bouton inconnu : '+name+' (Jump, Fire1, Fire2, Fire3, Submit, Cancel).');
  return list.some(k=>typeof k==='object'?(how==='held'?keyHeld({$enum:'KeyCode',value:'Mouse'+k.mouse}):how==='down'?keyDown({$enum:'KeyCode',value:'Mouse'+k.mouse}):keyUp({$enum:'KeyCode',value:'Mouse'+k.mouse})):how==='held'?has(env.ctx?.keys,[k]):how==='down'?keyDown(k):keyUp(k))};
 // Analog sticks of the first pad that moves one (browser Gamepad API, after the dead zone). Y is up, as in Unity.
 const stick=(/** @type {number} */index,/** @type {number} */sign)=>{for(const pad of Object.values(scriptHost.gamepadAxes)){const v=pad?.[index]||0;if(v)return v*sign}return 0};
 const padAxes=/** @type {Record<string,[number,number]>} */({'Gamepad Left X':[0,1],'Gamepad Left Y':[1,-1],'Gamepad Right X':[2,1],'Gamepad Right Y':[3,-1]});
 const axis=(/** @type {string} */name)=>{if(name==='Mouse X'||name==='Mouse Y')return n(pointerState()[name==='Mouse X'?'dx':'dy']);
  if(padAxes[name])return stick(...padAxes[name]);
  const a=axes[name];if(!a)throw Error('Axe inconnu : '+name+' (Horizontal, Vertical, Mouse X, Mouse Y, Gamepad Left X / Y, Gamepad Right X / Y).');
  const keyboard=(has(env.ctx?.keys,a[1])?1:0)-(has(env.ctx?.keys,a[0])?1:0);
  // Horizontal and Vertical follow the keyboard, else the left stick (Unity's default Input Manager does both).
  return keyboard||(name==='Horizontal'?stick(0,1):name==='Vertical'?stick(1,-1):0)};
 // ---- Logs and misc
 const log=(/** @type {any} */v,level='info')=>{env.ctx?.log?.(unityText(v)??(v===null?'Null':String(v)),level,self());return null};
 // Scenes loaded in this Play (SCENE.ADD): one instance per loaded copy; a context without a session reports the project's active scene.
 const loadedScenes=()=>/** @type {{key:string,sceneId:string,active:boolean,loadOrder:number}[]} */(env.ctx?.scenes?.()||[]).slice().sort((a,b)=>a.loadOrder-b.loadOrder);
 const sceneValue=(/** @type {{key:string,sceneId:string,loadOrder:number}} */inst)=>{const p=env.ctx?.project,scenes=p?.scenes||[],index=scenes.findIndex((/** @type {any} */s)=>s.id===inst.sceneId);return {$native:'Scene',name:String(scenes[index]?.name||inst.sceneId||'Scene'),buildIndex:index,id:inst.sceneId,key:inst.key,handle:inst.loadOrder}};
 const noScene=()=>({$native:'Scene',name:'',buildIndex:-1,id:'',key:'',handle:-1});
 const sceneOf=()=>{const active=loadedScenes().find(i=>i.active);if(active)return sceneValue(active);const p=env.ctx?.project,id=p?.activeSceneId,index=Math.max(0,(p?.scenes||[]).findIndex((/** @type {any} */s)=>s.id===id));return {$native:'Scene',name:String(p?.scenes?.[index]?.name||id||'Scene'),buildIndex:index,id}};
 const prefs=(/** @type {string} */name,/** @type {any[]} */args)=>{if(!env.ctx?.prefs)throw Error('PlayerPrefs indisponible ici.');return env.ctx.prefs(name,args)};

 // ---- Unity UI --------------------------------------------------------------------------------------------
 const colorOf=(/** @type {any} */hex,/** @type {string} */fallback)=>hexColor(typeof hex==='string'&&/^#?[0-9a-f]{6}$/i.test(hex)?hex:fallback);
 const queueUi=(/** @type {any} */o,/** @type {string} */type,/** @type {any} */value)=>env.scripts?.uiQueue?.(o.id,type,value);
 /** Size of the canvas the object belongs to, in canvas units (screen / Canvas Scaler). */
 const uiRectOf=(/** @type {any} */o)=>{
  let canvas=o;for(let i=0;canvas&&!canvas.uiCanvas&&i<64;i++)canvas=canvas.parentId!=null?byId(canvas.parentId):null;if(!canvas)return {x:0,y:0,width:0,height:0};
  const ref=Array.isArray(canvas.uiCanvas.referenceResolution)?canvas.uiCanvas.referenceResolution:[1920,1080];
  const w=n(env.ctx?.camera2d?.width,ref[0]),h=n(env.ctx?.camera2d?.height,ref[1]);
  try{const item=uiLayoutTree(entities(),w,h,{all:true}).find(i=>i.id===o.id);if(item){const s=item.scale||1;return {x:0,y:0,width:item.rect.width/s,height:item.rect.height/s}}}catch{}
  return {x:0,y:0,width:n(o.uiRect.sizeDelta?.[0]),height:n(o.uiRect.sizeDelta?.[1])};
 };
 const control=(/** @type {any} */o,/** @type {string} */key)=>{const c=o[key];if(!c)throw Error('MissingComponentException : '+(o.name||'objet')+' n’a pas ce composant UI.');return c};
 const optionsOf=(/** @type {any} */c)=>String(c.options||'').split(';').map(x=>x.trim()).filter(Boolean);
 /** @param {string} t @param {any} o @param {string} name @param {any} r @returns {any} */
 function uiGet(t,o,name,r){
  if(Object.hasOwn(UI_EVENTS,name)&&['Button','Toggle','Slider','Scrollbar','Dropdown','TMP_Dropdown','InputField','TMP_InputField'].includes(t))return {$native:'UnityEvent',id:o.id,name:String(o.name||''),event:UI_EVENTS[name],source:t};
  if(t==='RectTransform'){const u=o.uiRect;if(!u)throw Error('RectTransform absent.');
   if(['anchoredPosition','sizeDelta','anchorMin','anchorMax','pivot'].includes(name))return v2(n(u[name]?.[0]),n(u[name]?.[1]));
   if(name==='rect'){const box=uiRectOf(o),p=u.pivot||[.5,.5];return {$native:'Rect',x:-box.width*n(p[0],.5),y:-box.height*n(p[1],.5),width:box.width,height:box.height}}
   if(name==='offsetMin'){const s=u.sizeDelta,a=u.anchoredPosition,p=u.pivot;return v2(a[0]-s[0]*p[0],a[1]-s[1]*p[1])}
   if(name==='offsetMax'){const s=u.sizeDelta,a=u.anchoredPosition,p=u.pivot;return v2(a[0]+s[0]*(1-p[0]),a[1]+s[1]*(1-p[1]))}
   return undefined}
  if(t==='Canvas'&&name==='sortingOrder')return n(o.uiCanvas?.sortOrder);
  if(t==='CanvasGroup'){const g=control(o,'canvasGroup');if(name==='alpha')return n(g.alpha,1);if(name==='interactable')return g.interactable!==false;if(name==='blocksRaycasts')return g.blocksRaycasts!==false}
  if(['Text','TMP_Text','TextMeshProUGUI'].includes(t)){const e=o.uiElement;if(name==='text')return String(e.text??'');if(name==='color')return colorOf(e.textColor,'#ffffff');if(name==='fontSize')return n(e.fontSize,15)}
  if(t==='Image'||t==='RawImage'){const e=o.uiElement;if(name==='color')return colorOf(e.color,'#ffffff');if(name==='fillAmount')return n(e.fillAmount,1);if(name==='raycastTarget')return e.raycastTarget!==false}
  if(t==='Button'&&name==='interactable')return o.uiElement.interactable!==false;
  const keys=/** @type {Record<string,string>} */({Toggle:'uiToggle',Slider:'uiSlider',Scrollbar:'uiScrollbar',Dropdown:'uiDropdown',TMP_Dropdown:'uiDropdown',InputField:'uiInputField',TMP_InputField:'uiInputField',ScrollRect:'uiScrollRect'});
  if(keys[t]){const c=control(o,keys[t]);
   if(name==='interactable')return c.interactable!==false;
   if(t==='Toggle'&&name==='isOn')return c.isOn===true;
   if(t==='Slider'){if(name==='value')return n(c.value);if(name==='minValue')return n(c.minValue);if(name==='maxValue')return n(c.maxValue,1);if(name==='wholeNumbers')return c.wholeNumbers===true;if(name==='normalizedValue'){const lo=n(c.minValue),hi=n(c.maxValue,1);return hi===lo?0:(n(c.value)-lo)/(hi-lo)}}
   if(t==='Scrollbar'){if(name==='value')return n(c.value);if(name==='size')return n(c.size,.2)}
   if(t.endsWith('Dropdown')&&name==='value')return Math.trunc(n(c.value));
   if(t.endsWith('InputField')){if(name==='text')return String(c.text??'');if(name==='characterLimit')return Math.trunc(n(c.characterLimit))}
   if(t==='ScrollRect'&&(name==='horizontal'||name==='vertical'))return c[name]===true}
  return undefined;
 }
 /** @param {string} t @param {any} o @param {string} name @param {any} value @returns {boolean} handled */
 function uiSet(t,o,name,value){
  const bool=(/** @type {any} */v)=>{if(typeof v!=='boolean')throw Error(name+' : booléen attendu.');return v};
  if(t==='RectTransform'){const u=o.uiRect;if(!u)throw Error('RectTransform absent.');
   if(['anchoredPosition','sizeDelta','anchorMin','anchorMax','pivot'].includes(name)){const v=vec(value,'Vector2'),next=[num(v.x),num(v.y)];if(name!=='anchoredPosition'&&name!=='sizeDelta'&&next.some(x=>x<0||x>1))throw Error(name+' : valeurs entre 0 et 1.');u[name]=next;return true}
   if(name==='offsetMin'||name==='offsetMax'){const v=vec(value,'Vector2'),s=u.sizeDelta,a=u.anchoredPosition,p=u.pivot;let min=[a[0]-s[0]*p[0],a[1]-s[1]*p[1]],max=[a[0]+s[0]*(1-p[0]),a[1]+s[1]*(1-p[1])];if(name==='offsetMin')min=[v.x,v.y];else max=[v.x,v.y];u.sizeDelta=[max[0]-min[0],max[1]-min[1]];u.anchoredPosition=[min[0]+u.sizeDelta[0]*p[0],min[1]+u.sizeDelta[1]*p[1]];return true}
   return false}
  if(t==='Canvas'&&name==='sortingOrder'){o.uiCanvas.sortOrder=clamp(Math.trunc(num(value)),-100,100);return true}
  if(t==='CanvasGroup'){const g=control(o,'canvasGroup');if(name==='alpha'){g.alpha=clamp(num(value),0,1);return true}if(name==='interactable'||name==='blocksRaycasts'){g[name]=bool(value);return true}return false}
  if(['Text','TMP_Text','TextMeshProUGUI'].includes(t)){const e=o.uiElement;if(name==='text'){e.text=String(value??'').slice(0,4096);return true}if(name==='color'){if(!isColor(value))throw Error('Color attendue.');e.textColor=toHex(value);return true}if(name==='fontSize'){e.fontSize=clamp(num(value),1,400);return true}return false}
  if(t==='Image'||t==='RawImage'){const e=o.uiElement;if(name==='color'){if(!isColor(value))throw Error('Color attendue.');e.color=toHex(value);return true}if(name==='fillAmount'){e.fillAmount=clamp(num(value),0,1);return true}if(name==='raycastTarget'){e.raycastTarget=bool(value);return true}return false}
  if(t==='Button'&&name==='interactable'){o.uiElement.interactable=bool(value);return true}
  const keys=/** @type {Record<string,string>} */({Toggle:'uiToggle',Slider:'uiSlider',Scrollbar:'uiScrollbar',Dropdown:'uiDropdown',TMP_Dropdown:'uiDropdown',InputField:'uiInputField',TMP_InputField:'uiInputField',ScrollRect:'uiScrollRect'});
  if(!keys[t])return false;const c=control(o,keys[t]);
  if(name==='interactable'){c.interactable=bool(value);return true}
  // Setting the value from a script fires onValueChanged when it changes, as in Unity.
  // A Toggle Group keeps its rules (one on, Allow Switch Off) for scripts too; each changed toggle notifies.
  if(t==='Toggle'&&name==='isOn'){const v=bool(value);for(const change of applyToggleChange(entities(),o,v))queueUi(change.entity,'valueChanged',change.value);return true}
  if(t==='Slider'||t==='Scrollbar'){
   if(t==='Slider'&&(name==='minValue'||name==='maxValue')){c[name]=num(value);return true}
   if(t==='Slider'&&name==='wholeNumbers'){c.wholeNumbers=bool(value);return true}
   if(t==='Scrollbar'&&name==='size'){c.size=clamp(num(value),0,1);return true}
   if(name==='value'||name==='normalizedValue'){const v=sliderValue(c,t,name==='normalizedValue'?n(c.minValue)+num(value)*(n(c.maxValue,1)-n(c.minValue)):num(value));if(v!==n(c.value)){c.value=v;queueUi(o,'valueChanged',v)}return true}}
  if(t.endsWith('Dropdown')&&name==='value'){const v=clamp(Math.trunc(num(value)),0,Math.max(0,optionsOf(c).length-1));if(v!==Math.trunc(n(c.value))){c.value=v;queueUi(o,'valueChanged',v)}return true}
  if(t.endsWith('InputField')){if(name==='text'){const limit=Math.trunc(n(c.characterLimit));let v=String(value??'');if(limit>0)v=v.slice(0,limit);if(v!==String(c.text??'')){c.text=v;queueUi(o,'valueChanged',v)}return true}if(name==='characterLimit'){c.characterLimit=Math.max(0,Math.trunc(num(value)));return true}}
  if(t==='ScrollRect'&&(name==='horizontal'||name==='vertical')){c[name]=bool(value);return true}
  return false;
 }
 const sliderValue=(/** @type {any} */c,/** @type {string} */t,/** @type {number} */v)=>{if(t==='Scrollbar')return clamp(v,0,1);const lo=n(c.minValue),hi=n(c.maxValue,1);let x=clamp(v,Math.min(lo,hi),Math.max(lo,hi));if(c.wholeNumbers===true)x=Math.round(x);return x};
 /** @param {string} t @param {any} o @param {string} name @param {any[]} args @returns {any} */
 function uiInvoke(t,o,name,args){
  if((t==='TMP_Text'||t==='TextMeshProUGUI')&&name==='SetText'){o.uiElement.text=String(args[0]??'').slice(0,4096);return null}
  if(name==='Select'&&['Button','Toggle','Slider','InputField','TMP_InputField'].includes(t)){env.scripts?.uiSelect?.(o.id);return null}
  if(name==='SetIsOnWithoutNotify'&&t==='Toggle'){control(o,'uiToggle').isOn=args[0]===true;return null}
  if(name==='SetValueWithoutNotify'){const key=t==='Slider'?'uiSlider':t==='Scrollbar'?'uiScrollbar':'uiDropdown',c=control(o,key);c.value=key==='uiDropdown'?clamp(Math.trunc(num(args[0])),0,Math.max(0,optionsOf(c).length-1)):sliderValue(c,t,num(args[0]));return null}
  if(name==='SetTextWithoutNotify'&&t.endsWith('InputField')){control(o,'uiInputField').text=String(args[0]??'');return null}
  if(t.endsWith('Dropdown')){const c=control(o,'uiDropdown');
   if(name==='ClearOptions'){c.options='';c.value=0;return null}
   if(name==='AddOptions'){const list=Array.isArray(args[0])?args[0]:args[0]?.items;if(!Array.isArray(list))throw Error('AddOptions attend une List<string>.');c.options=[...optionsOf(c),...list.map(x=>String(x).replace(/;/g,','))].join(' ; ');return null}
   if(name==='RefreshShownValue')return null}
  if(name==='ActivateInputField'){env.scripts?.uiSelect?.(o.id);return null}
  if(t==='RectTransform'&&name==='SetSizeWithCurrentAnchors'){const axis=isEnum(args[0])?args[0].value:String(args[0]),size=num(args[1]),u=o.uiRect,i=axis==='Vertical'?1:0;const parent=(()=>{const p=o.parentId!=null?byId(o.parentId):null;return p?.uiRect||p?.uiCanvas?uiRectOf(p):{width:0,height:0}})();const extent=(u.anchorMax[i]-u.anchorMin[i])*(i?parent.height:parent.width);u.sizeDelta[i]=size-extent;return null}
  return undefined;
 }
 /** button.onClick.AddListener(Methode) and friends. @param {any} r @param {string} name @param {any[]} args */
 function uiEvent(r,name,args){
  if(!env.scripts?.uiListen)throw Error('Événements UI indisponibles ici.');
  if(name==='AddListener'||name==='RemoveListener'){const fn=args[0];if(!fn||fn.$native!=='Lambda')throw Error(name+' attend une méthode ou une lambda : '+name+'(OnClick) ou '+name+'(() => …).');if(name==='AddListener')env.scripts.uiListen(r.id,r.event,fn);else env.scripts.uiUnlisten(r.id,r.event,fn);return null}
  if(name==='RemoveAllListeners'){env.scripts.uiUnlisten(r.id,r.event,null);return null}
  if(name==='Invoke'){env.scripts.uiQueue(r.id,r.event,args[0]);return null}
  throw Error('UnityEvent n’a pas de méthode '+name+'.');
 }
 // ---- Members of values and objects
 // 3D hierarchy, as in Unity: a transform write marks it, the next read (or method) brings the children onto their
 // parents first — immediate for the script, one pass for many writes (transform-hierarchy.js).
 // Reading or finding a component moves nothing: it is not noted.
 const readOnlyCall=/^(?:(?:Try)?GetComponent|CompareTag$|GetInstanceID$|ToString$|Equals$|GetChild$|Find$)/;
 /** Runs one write or call of a script, and notes the object it acted on when it moved. @template T @param {any} obj @param {()=>T} run @returns {T} */
 const acting=(obj,run)=>{
  if(!three()||!obj||typeof obj!=='object'||!obj.$native||obj.id===undefined)return run();
  const list=entities(),before=transformBefore3d(list,obj.id);try{return run()}finally{transformAfter3d(list,before)}
 };
 const flushHierarchy=()=>{if(three())flushTouchedTransforms3d(entities())};
 // Unity's local space: rotation and scale of the parent (lossyScale), both ways.
 /** @returns {Vec} */
 const lossyOf=(/** @type {any} */o)=>get(ref('Transform',o),'lossyScale');
 const invRot=(/** @type {any} */q)=>({x:-q.x,y:-q.y,z:-q.z,w:q.w});
 const scaleBy=(/** @type {Vec} */v,/** @type {Vec} */k,divide=false)=>v3(divide?v.x/(k.x||1):v.x*k.x,divide?v.y/(k.y||1):v.y*k.y,divide?n(v.z)/(n(k.z,1)||1):n(v.z)*n(k.z,1));
 /** Point/vector of the local space of `o` to world (vector: no translation), and back. */
 /** @returns {Vec} */
 const toWorld=(/** @type {any} */o,/** @type {Vec} */v,point=true)=>{const scaled=scaleBy(v,lossyOf(o)),d=three()?rotateVec(rotationOf(o),scaled):dirOf(o,scaled);return point?add(worldOf(o),d):d};
 /** @returns {Vec} */
 const toLocal=(/** @type {any} */o,/** @type {Vec} */v,point=true)=>{const d=point?sub(v,worldOf(o)):v;const r=three()?rotateVec(invRot(rotationOf(o)),d):(()=>{const a=-n(eulerOf(o).z)*deg;return v3(d.x*Math.cos(a)-d.y*Math.sin(a),d.x*Math.sin(a)+d.y*Math.cos(a),0)})();return scaleBy(r,lossyOf(o),true)};
 /** Siblings in Hierarchy order (the scene's order): the parent's children, or the roots. */
 const siblingsOf=(/** @type {any} */o)=>entities().filter(e=>(e.parentId??null)===(o.parentId??null)&&!e._sequenceDestroyed);
 /** Moves `o` to `index` among its siblings, in the scene's order (Hierarchy, GetChild). */
 const setSibling=(/** @type {any} */o,/** @type {number} */index)=>{
  const list=entities(),others=siblingsOf(o).filter(e=>e!==o),i=Math.max(0,Math.min(others.length,Math.trunc(index)));
  list.splice(list.indexOf(o),1);
  const anchor=others[i]??null,at=anchor?list.indexOf(anchor):(others.length?list.indexOf(others[others.length-1])+1:list.length);
  list.splice(at,0,o);
 };
 /** Re-parents keeping the world pose (Unity's default): the 3D local matrix is computed again from the world. */
 const reparent=(/** @type {any} */o,/** @type {any} */p)=>{
  const old=o.parentId??null;if(p===o||p&&descendants(o).includes(p))throw Error('Un objet ne peut pas devenir l’enfant de lui-même ou de son descendant.');
  flushHierarchy();o.parentId=p?p.id:null;delete o.localMatrix3d;touchHierarchy3d(entities());
  if((p?.id??null)!==old){
   for(const e of [o,...descendants(o)])env.scripts?.send?.(e.id,'OnTransformParentChanged',[]);
   for(const id of [old,p?.id??null])if(id!==null)env.scripts?.send?.(id,'OnTransformChildrenChanged',[]);
  }
 };
 /** @param {any} obj @param {string} name @returns {any} */
 function get(obj,name){
  if(obj===null||obj===undefined)throw Error('NullReferenceException : '+name+' sur une référence null.');
  flushHierarchy();
  if(isQuaternion(obj)){if(name==='eulerAngles')return toEuler(obj);if(name==='normalized')return qnorm(obj);if('xyzw'.includes(name)&&name.length===1)return obj[name]}
  else if(isColor(obj)){if('rgba'.includes(name)&&name.length===1)return n(obj[name],1)}
  else if(isVector(obj)){if(name==='magnitude')return len(obj);if(name==='sqrMagnitude')return dot(obj,obj);if(name==='normalized')return same2(obj,normalize(obj));if(name==='x'||name==='y')return obj[name];if(name==='z'&&'z' in obj)return obj.z}
  else if(isNative(obj))return getNative(obj,name);
  throw Error('Pas de membre '+name+' sur cette valeur.');
 }
 /** @param {any} r @param {string} name @returns {any} */
 function getNative(r,name){
  const t=r.$native;
  if(t==='Ray'){if(name==='origin'||name==='direction')return structuredClone(r[name]);throw Error('Ray n’a pas de membre '+name+'.')}
  if(t==='AnimatorClipInfo'||t==='AnimationClip'||t==='AnimatorControllerParameter'){const own=/** @type {Record<string,string[]>} */({AnimatorClipInfo:['clip','weight'],AnimationClip:['name','length','isLooping'],AnimatorControllerParameter:['name','nameHash','type','defaultFloat','defaultInt','defaultBool']})[t];if(own.includes(name))return r[name];throw Error(t+' n’a pas de membre '+name+'.')}
  if(t==='AnimatorTransitionInfo'){if(['normalizedTime','duration','nameHash','fullPathHash','userNameHash','anyState'].includes(name))return r[name];throw Error('AnimatorTransitionInfo n’a pas de membre '+name+'.')}
  if(t==='AnimatorStateInfo'){if(['normalizedTime','length','loop','speed','speedMultiplier','shortNameHash','fullPathHash','nameHash','tagHash'].includes(name))return r[name]??0;throw Error('AnimatorStateInfo n’a pas de membre '+name+'.')}
  if(t==='Rect'){if(['x','y','width','height'].includes(name))return r[name];if(name==='xMin')return r.x;if(name==='yMin')return r.y;if(name==='xMax')return r.x+r.width;if(name==='yMax')return r.y+r.height;if(name==='center')return v2(r.x+r.width/2,r.y+r.height/2);if(name==='size')return v2(r.width,r.height);throw Error('Rect n’a pas de membre '+name+'.')}
  if(t==='Collision'||t==='Collision2D'||t==='RaycastHit'||t==='RaycastHit2D'||t==='ContactPoint'||t==='ContactPoint2D'||t==='Scene'){
   if(t==='Scene'&&r.key!==undefined){
    // Computed at each read: an instance can be unloaded after the script took the value.
    if(name==='isLoaded')return loadedScenes().some(i=>i.key===r.key);
    if(name==='rootCount'){const list=env.ctx?.entities||[],active=loadedScenes().find(i=>i.active)?.key;return list.filter((/** @type {any} */o)=>o.parentId==null&&(o._sceneKey===r.key||!o._sceneKey&&r.key===active)).length}
   }
   if(Object.hasOwn(r,name))return structuredClone(r[name]);
   if((t==='RaycastHit'||t==='RaycastHit2D')&&!r.otherId&&['gameObject','transform','collider','rigidbody'].includes(name))return null;
   if(name==='gameObject'&&r.otherId){const o=byId(r.otherId);return ref('GameObject',o)}
   if(name==='transform'&&r.otherId)return ref('Transform',byId(r.otherId));
   if(name==='collider'&&r.otherId){const o=byId(r.otherId);return o?component(o,t.endsWith('2D')?'Collider2D':'Collider')||ref(t.endsWith('2D')?'Collider2D':'Collider',o):null}
   if(name==='otherCollider'&&r.selfId){const o=byId(r.selfId);return o?component(o,'Collider2D'):null}
   if(name==='rigidbody'&&r.otherId){const o=byId(r.otherId);return o?component(o,t.endsWith('2D')?'Rigidbody2D':'Rigidbody'):null}
   if(name==='contactCount')return r.point?1:0;
   if(name==='impulse')return v3();
   throw Error(t+' n’a pas de membre '+name+'.');
  }
  if(t==='Coroutine'||t.startsWith('Wait')||t==='IEnumerator'||t==='UnityEvent')throw Error(t+' n’a pas de membre '+name+'.');
  // A RectTransform is a Transform: its other members are the Transform's.
  if(t==='RectTransform'&&!RECT_MEMBERS.has(name)&&!['enabled','gameObject','transform','name','tag'].includes(name))return getNative({...r,$native:'Transform'},name);
  const o=live(r);
  {const v=uiGet(t,o,name,r);if(v!==undefined)return v}
  // Members every component and the GameObject share.
  if(name==='gameObject')return ref('GameObject',o);if(name==='transform')return ref('Transform',o);
  if(name==='id')return o.id;if(name==='name')return String(o.name||'');if(name==='tag')return Array.isArray(o.tags)&&o.tags[0]||'Untagged';
  if(t==='Script')return env.scripts.getField(o.id,r.script,name);
  if(t==='GameObject'){
   if(name==='activeSelf')return o.enabled!==false;if(name==='activeInHierarchy')return activeInHierarchy(o);if(name==='layer')return Number.isInteger(o.layer)?o.layer:0;
  }
  if(t==='Transform'){
   if(name==='position')return worldOf(o);if(name==='eulerAngles')return eulerOf(o);if(name==='rotation')return rotationOf(o);
   if(name==='localPosition'){const p=o.parentId!=null?byId(o.parentId):null;return p?toLocal(p,worldOf(o)):worldOf(o)}
   if(name==='localEulerAngles'){const p=o.parentId!=null?byId(o.parentId):null;return p?sub(eulerOf(o),eulerOf(p)):eulerOf(o)}
   if(name==='localRotation'){const p=o.parentId!=null?byId(o.parentId):null;if(!p)return rotationOf(o);const q=rotationOf(p);return qmul({x:-q.x,y:-q.y,z:-q.z,w:q.w},rotationOf(o))}
   if(name==='localScale'||name==='lossyScale'){if(!unity())return v3(n(o.scaleX,1),n(o.scaleY,1),n(o.scaleZ,1));const mode=three()?'3d':'2d';const base=scaleBase(o,mode);const local=three()||name==='lossyScale'?{w:sizeOf(o,'w')/base.w,h:sizeOf(o,'h')/base.h,depth3d:three()?sizeOf(o,'depth3d')/base.depth3d:1}:inspectorLocalScale(entities(),o,mode);const m=o.worldMatrix3d;const k=three()&&name==='lossyScale'&&Array.isArray(m)?[Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10])]:[1,1,1];return v3(local.w*k[0],local.h*k[1],(three()?local.depth3d:1)*k[2]);}
   if(name==='forward')return dirOf(o,three()?v3(0,0,1):v3(0,0,1));if(name==='right')return dirOf(o,v3(1,0,0));if(name==='up')return dirOf(o,v3(0,1,0));
   if(name==='parent')return o.parentId!=null?ref('Transform',byId(o.parentId)):null;
   if(name==='root'){let p=o;while(p.parentId!=null&&byId(p.parentId))p=byId(p.parentId);return ref('Transform',p)}
   if(name==='childCount')return entities().filter(e=>e.parentId===o.id&&!e._sequenceDestroyed).length;
  }
  if(name==='enabled'){const k=r.key||componentKeys[t]?.(o,three());if(t.includes('Collider')&&!t.endsWith('2D')&&o.collision3d===false)return false;if(t==='Script')return true;if(k==='audioEnabled')return o.audioEnabled!==false;if(k==='lightType')return o.lightEnabled!==false;return k?o[k]?.enabled!==false:true}
  if(t==='Rigidbody'){const rb=rb3(o);
   if(name==='velocity'||name==='linearVelocity')return vel3(o);if(name==='mass')return n(rb.mass,1);if(name==='useGravity')return n(rb.gravity,9.81)!==0;if(name==='isKinematic')return rb.kinematic===true;
   if(name==='drag'||name==='linearDamping')return n(rb.linearDamping);if(name==='angularDrag'||name==='angularDamping')return n(rb.angularDamping,.05);if(name==='position')return worldOf(o);if(name==='rotation')return rotationOf(o);
   if(name==='angularVelocity')return v3(n(rb.wx),n(rb.wy),n(rb.wz));if(name==='freezeRotation')return rb.lockRotations!==false}
  if(t==='Rigidbody2D'){const rb=rb2(o),k=flipY()?-1:1;
   if(name==='velocity'||name==='linearVelocity')return vel2(o);if(name==='angularVelocity')return k*n(rb.angularVelocity);if(name==='mass')return n(rb.mass,1);if(name==='gravityScale')return n(rb.gravityScale,1);
   if(name==='isKinematic')return rb.bodyType==='kinematic';if(name==='bodyType')return {$enum:'RigidbodyType2D',value:rb.bodyType==='kinematic'?'Kinematic':rb.bodyType==='static'?'Static':'Dynamic'};if(name==='freezeRotation')return rb.freezeRotation===true;
   if(name==='drag'||name==='linearDamping')return n(rb.linearDamping);if(name==='angularDrag'||name==='angularDamping')return n(rb.angularDamping,.05);
   if(name==='position'){const p=worldOf(o);return v2(p.x,p.y)}if(name==='rotation')return n(eulerOf(o).z)}
  if(t==='CharacterController'){const c=o.characterController||{},s=o._characterController||{};
   if(name==='isGrounded')return s.isGrounded===true;if(name==='velocity')return v3(n(s.velocity?.x),n(s.velocity?.y),n(s.velocity?.z));if(name==='collisionFlags')return n(s.collisionFlags);
   if(['height','radius','slopeLimit','stepOffset','skinWidth'].includes(name))return n(c[name]);if(name==='center')return v3(n(c.centerX),n(c.centerY),n(c.centerZ))}
  if(t.includes('Collider')){const key=r.key||componentKeys[t]?.(o,three());if(name==='isTrigger')return !!(key&&o[key]?.isTrigger);if(name==='attachedRigidbody')return component(o,t.endsWith('2D')?'Rigidbody2D':'Rigidbody')}
  if(t==='Animator'&&name==='speed')return n(o.animatorGraph?.speed,1);
  if(t==='Animator'&&name==='applyRootMotion')return animatorApi.animatorAppliesRootMotion(o);
  if(t==='Animator'&&['deltaPosition','deltaRotation','velocity','angularVelocity'].includes(name)){const m=/** @type {any} */(animatorApi.animatorRootMotion(o))[name];return name==='deltaRotation'?{...m}:v3(m.x,m.y,m.z)}
  if(t==='Animator'&&name==='updateMode')return {$enum:'AnimatorUpdateMode',value:animatorApi.animatorUpdateMode(o)};
  if(t==='Animator'&&name==='cullingMode')return {$enum:'AnimatorCullingMode',value:animatorApi.animatorCullingMode(o)};
  if(t==='Animator'&&name==='keepAnimatorStateOnDisable')return animatorApi.animatorKeepsStateOnDisable(o);
  if(t==='Animator'&&name==='layerCount')return animatorApi.animatorLayerCount(o);
  if(t==='Animator'&&name==='parameterCount')return animatorApi.animatorParameterCount(o);
  if(t==='Animator'&&name==='parameters')return animatorApi.animatorScriptValue('GetParameters',animatorApi.animatorParameterInfos(o));
  if(t==='Animator'&&(name==='isInitialized'||name==='hasBoundPlayables'))return !!o._animatorFrame;
  if(t==='AudioSource'){if(name==='volume')return n(o.audioGain,1);if(name==='pitch')return n(o.audioPitch,1);if(name==='isPlaying')return o.audioEnabled===true;if(name==='mute')return o.audioMuted===true;if(name==='loop')return o.audioLoop!==false;if(name==='spatialBlend')return audioSpatialBlend(o)}
  if(t==='NavMeshAgent'){const c=o.navMeshAgent,st=agentState(o);
   if(name==='destination')return st.destination?fromAgentPx(o,st.destination):worldOf(o);if(name==='remainingDistance')return remainingDistance(o,agentMode());
   if(name==='isStopped')return st.stopped;if(name==='hasPath')return st.path.length>0;if(name==='pathPending')return false;if(name==='isOnNavMesh')return true;if(name==='nextPosition')return worldOf(o);
   if(name==='velocity'||name==='desiredVelocity')return three()?v3(st.vx/64,0,st.vy/64):v3(st.vx/64,(unity()?-1:1)*st.vy/64,0);
   if(['speed','angularSpeed','acceleration','stoppingDistance','radius','height','baseOffset'].includes(name))return n(c[name],/** @type {any} */(defaultNavMeshAgent())[name]);
   if(name==='autoBraking'||name==='updateRotation')return c[name]!==false;if(name==='updatePosition')return true}
  if(t==='Light'){if(name==='type')return {$enum:'LightType',value:o.lightType==='directional'?'Directional':o.lightType==='spot'?'Spot':'Point'};if(name==='shadows'){const k=lightShadowType(o);return {$enum:'LightShadows',value:k==='hard'?'Hard':k==='soft'?'Soft':'None'}}if(name==='shadowStrength')return lightShadowStrength(o);if(name==='innerSpotAngle')return Number.isFinite(Number(o.lightInnerAngle))&&o.lightInnerAngle!==null?Number(o.lightInnerAngle):n(o.lightAngle,45)*.7;if(name==='intensity')return n(o.lightIntensity,1);if(name==='range')return n(o.lightRange,10);if(name==='color')return hexColor(o.lightColor);if(name==='spotAngle')return n(o.lightAngle,45)}
  if(t==='Camera'){const c=three()?o.sceneCamera3d:o.camera2d;if(name==='orthographicSize')return n(c?.orthographicSize,5);if(name==='fieldOfView')return n(c?.fieldOfView,60);if(name==='orthographic')return !three()||c?.projection==='orthographic'}
  if(t==='SpriteRenderer'){if(name==='flipX'||name==='flipY')return o[name]===true;if(name==='color')return {...hexColor(o.spriteDataUrl||o.assetId||o.type==='character'?spriteTint2d(o):multiplySpriteColor2d(o.color,spriteTint2d(o))),a:n(o.spriteRenderer2d?.opacity,1)};if(name==='sortingOrder')return n(o.spriteRenderer2d?.sortingOrder)}
  if(t==='ParticleSystem'){if(name==='isPlaying')return o.particleSystem?.playing!==false;if(name==='isStopped')return o.particleSystem?.playing===false}
  throw Error(t+' n’a pas de propriété '+name+'.');
 }
 const activeInHierarchy=(/** @type {any} */o)=>{let p=o;while(p){if(p.enabled===false)return false;p=p.parentId!=null?byId(p.parentId):null}return true};
 // Tag groups (Godot groups, Unity FindWithTag): the index of the whole scene is built in ONE
 // pass and shared by every script of the frame — a perception scan no longer walks the scene
 // per scanner. It is rebuilt at most once per frame, and within a frame only when the world
 // version changed (SetActive, Tags, Instantiate, Destroy… bump it, see entity-lookup.js).
 const tagGroups=()=>{
  const list=entities(),frame=Number.isFinite(env.ctx?.time?.frame)?Number(env.ctx.time.frame):-1,version=sceneVersion();
  // The runtime clock advances at every update tick even when ctx.time.frame is a plain
  // snapshot object that nothing increments: keying on it too keeps direct tag writes
  // visible at the next tick, exactly like the old per-call scene walk.
  const tick=Number.isFinite(env.clock?.elapsed)?Number(env.clock.elapsed):-1;
  const cached=tagRegistries.get(list);
  if(cached&&cached.version===version&&(frame<0||cached.frame===frame)&&(tick<0||cached.tick===tick))return cached;
  const byTag=new Map(),firstByTag=new Map();
  for(const e of list){
   if(!e||e._sequenceDestroyed||!Array.isArray(e.tags)||!e.tags.length||!activeInHierarchy(e))continue;
   for(const t of e.tags){if(typeof t!=='string')continue;const arr=byTag.get(t);if(arr){if(arr[arr.length-1]!==e)arr.push(e)}else{byTag.set(t,[e]);firstByTag.set(t,e)}}
  }
  const built={version,frame,tick,byTag,firstByTag};tagRegistries.set(list,built);return built;
 };
 /** @param {any} obj @param {string} name @param {any} value */
 function set(obj,name,value){return acting(obj,()=>writeMember(obj,name,value))}
 /** @param {any} obj @param {string} name @param {any} value */
 function writeMember(obj,name,value){
  if(isVector(obj)||isQuaternion(obj)||isColor(obj)){if(typeof value!=='number')throw Error(name+' : nombre attendu.');if(!(name in obj)&&!(name==='a'&&isColor(obj)))throw Error('Pas de membre '+name+'.');obj[name]=value;return}
  if(!isNative(obj))throw Error('Pas de membre '+name+' sur cette valeur.');
  const r=obj,t=r.$native,o=live(r);
  if(name==='name'){o.name=String(value).slice(0,120);return}
  if(name==='tag'){if(typeof value!=='string')throw Error('Tag : texte attendu.');o.tags=[value,...(Array.isArray(o.tags)?o.tags.slice(1):[])];bumpSceneVersion();return}
  if(t==='Script'){env.scripts.setField(o.id,r.script,name,value);return}
  if(t==='RectTransform'&&!RECT_MEMBERS.has(name)&&name!=='enabled'){set({...r,$native:'Transform'},name,value);return}
  if(uiSet(t,o,name,value))return;
  if(t==='GameObject'&&name==='layer'){o.layer=clamp(Math.trunc(num(value)),0,31);return}
  if(t==='Transform'){
   if(name==='position'){setWorld(o,vec(value));return}
   if(name==='localPosition'){const p=o.parentId!=null?byId(o.parentId):null;setWorld(o,p?toWorld(p,vec(value)):vec(value));return}
   if(name==='eulerAngles'||name==='localEulerAngles'){const p=name==='localEulerAngles'&&o.parentId!=null?byId(o.parentId):null;setEuler(o,p?add(eulerOf(p),vec(value)):vec(value));return}
   if(name==='rotation'||name==='localRotation'){if(!isQuaternion(value))throw Error('Quaternion attendu.');const p=name==='localRotation'&&o.parentId!=null?byId(o.parentId):null;setEuler(o,toEuler(p?qmul(rotationOf(p),value):value));return}
   if(name==='localScale'){const s=vec(value);if(!unity()){o.scaleX=s.x;o.scaleY=s.y;o.scaleZ=n(s.z,1);return}const mode=three()?'3d':'2d';const base=scaleBase(o,mode);if(s.x<=0||s.y<=0||(three()&&s.z<=0))throw Error('Échelle positive requise.');if(three()){/* Unity scales around the pivot: it stays where it was, the children follow (hierarchy). */flushHierarchy();const pivot=worldOf(o);setHierarchySize3d(entities(),o,{w:base.w*s.x,h:base.h*s.y,depth3d:base.depth3d*s.z});setWorld(o,pivot);touchHierarchy3d(entities());flushHierarchy()}else{const before=snapshotPose2d(o),pivot=spritePivotUnit2d(o);const w=sizeForLocalScale(entities(),o,mode,'w',s.x),h=sizeForLocalScale(entities(),o,mode,'h',s.y);Object.assign(o,{w,h,x:before.x-w*pivot.x,y:before.y-h*pivot.y});propagatePose2d(entities(),o,before)}return}
   if(name==='parent'){reparent(o,value===null?null:live(value));return}
   if(name==='forward'){setEuler(o,toEuler(lookRotation(vec(value))));return}
   if(name==='right'&&!three()){const v=vec(value);setEuler(o,v3(0,0,Math.atan2(v.y,v.x)/deg));return}
   if(name==='up'&&!three()){const v=vec(value);setEuler(o,v3(0,0,Math.atan2(-v.x,v.y)/deg));return}
  }
  if(name==='enabled'){if(typeof value!=='boolean')throw Error('enabled : booléen attendu.');const k=r.key||componentKeys[t]?.(o,three());if(k==='audioEnabled'){o.audioEnabled=value;return}if(k==='lightType'){o.lightEnabled=value;return}if(k==='collider3d'&&!o[k]&&implicitCollider3d(o))o[k]={...defaultCollider3d(),shape:colliderGeometry3d(o).shape};if(k&&o[k]&&typeof o[k]==='object'){o[k].enabled=value;if(value&&COLLIDERS_3D.includes(k))o.collision3d=true;return}throw Error(t+'.enabled n’est pas modifiable.')}
  if(t==='Rigidbody'){const rb=rb3(o);
   if(name==='velocity'||name==='linearVelocity'){setVel3(o,vec(value));return}if(name==='mass'){rb.mass=Math.max(.0001,num(value));return}if(name==='useGravity'){rb.gravity=value===true?(rb._gravity??9.81):(rb._gravity=n(rb.gravity,9.81),0);return}
   if(name==='isKinematic'){rb.kinematic=value===true;return}if(name==='drag'||name==='linearDamping'){rb.linearDamping=Math.max(0,num(value));return}if(name==='angularDrag'||name==='angularDamping'){rb.angularDamping=Math.max(0,num(value));return}
   if(name==='position'){setWorld(o,vec(value));return}if(name==='rotation'){setEuler(o,toEuler(value));return}if(name==='freezeRotation'){rb.lockRotations=value===true;return}
   if(name==='angularVelocity'){const w=vec(value);rb.wx=w.x;rb.wy=w.y;rb.wz=n(w.z);return}}
  if(t==='Rigidbody2D'){const rb=rb2(o),k=flipY()?-1:1;
   if(name==='velocity'||name==='linearVelocity'){setVel2(o,vec(value,'Vector2'));return}if(name==='angularVelocity'){rb.angularVelocity=k*num(value);return}if(name==='mass'){rb.mass=Math.max(.0001,num(value));return}
   if(name==='gravityScale'){rb.gravityScale=num(value);return}if(name==='isKinematic'){rb.bodyType=value===true?'kinematic':'dynamic';return}
   if(name==='bodyType'){if(!isEnum(value)||value.$enum!=='RigidbodyType2D')throw Error('RigidbodyType2D attendu.');rb.bodyType=value.value.toLowerCase();return}
   if(name==='freezeRotation'){rb.freezeRotation=value===true;return}if(name==='drag'||name==='linearDamping'){rb.linearDamping=Math.max(0,num(value));return}if(name==='angularDrag'||name==='angularDamping'){rb.angularDamping=Math.max(0,num(value));return}
   if(name==='position'){const v=vec(value,'Vector2');setWorld(o,v3(v.x,v.y,0));return}if(name==='rotation'){setEuler(o,v3(0,0,num(value)));return}}
  if(t==='CharacterController'){const c=o.characterController;if(!c)throw Error('CharacterController absent.');if(['height','radius','slopeLimit','stepOffset','skinWidth'].includes(name)){c[name]=Math.max(0,num(value));return}if(name==='center'){const v=vec(value);c.centerX=v.x;c.centerY=v.y;c.centerZ=n(v.z);return}}
  if(t.includes('Collider')&&name==='isTrigger'){const key=r.key||componentKeys[t]?.(o,three());if(key==='collider3d'&&!o[key]&&implicitCollider3d(o))o[key]={...defaultCollider3d(),shape:colliderGeometry3d(o).shape};if(!key||!o[key])throw Error(t+' absent.');o[key].isTrigger=value===true;return}
  if(t==='Animator'&&name==='speed'){o.animatorGraph.speed=clamp(num(value),0,10);return}
  if(t==='Animator'&&name==='applyRootMotion'){animatorApi.callAnimator(o,'SetApplyRootMotion',[value]);return}
  if(t==='Animator'&&name==='updateMode'){animatorApi.callAnimator(o,'SetUpdateMode',[value]);return}
  if(t==='Animator'&&name==='cullingMode'){animatorApi.callAnimator(o,'SetCullingMode',[value]);return}
  if(t==='Animator'&&name==='keepAnimatorStateOnDisable'){animatorApi.callAnimator(o,'SetKeepStateOnDisable',[value]);return}
  if(t==='AudioSource'){if(name==='volume'){o.audioGain=clamp(num(value),0,1);return}if(name==='pitch'){o.audioPitch=clamp(num(value),-3,3);return}if(name==='mute'){o.audioMuted=value===true;return}if(name==='loop'){o.audioLoop=value===true;return}if(name==='spatialBlend'){o.audioSpatialBlend=clamp(num(value),0,1);o.audioSpatial=o.audioSpatialBlend>0;return}}
  if(t==='NavMeshAgent'){const c=o.navMeshAgent;
   if(name==='destination'){setAgentDestination(entities(),o,toAgentPx(o,vec(value)),agentMode());return}if(name==='isStopped'){agentState(o).stopped=value===true;return}
   if(['speed','angularSpeed','acceleration','stoppingDistance','radius','height','baseOffset'].includes(name)){c[name]=Math.max(0,num(value));return}
   if(name==='autoBraking'||name==='updateRotation'){c[name]=value===true;return}if(name==='updatePosition')return}
  if(t==='Light'){if(name==='type'){if(!isEnum(value)||value.$enum!=='LightType')throw Error('LightType attendu.');o.lightType=value.value.toLowerCase();return}if(name==='shadows'){if(!isEnum(value)||value.$enum!=='LightShadows')throw Error('LightShadows attendu.');o.lightShadows=value.value.toLowerCase();return}if(name==='shadowStrength'){o.lightShadowStrength=clamp(num(value),0,1);return}if(name==='innerSpotAngle'){o.lightInnerAngle=clamp(num(value),0,179);return}if(name==='intensity'){o.lightIntensity=clamp(num(value),0,50);return}if(name==='range'){o.lightRange=clamp(num(value),0,1000);return}if(name==='color'){if(!isColor(value))throw Error('Color attendue.');o.lightColor=toHex(value);return}if(name==='spotAngle'){o.lightAngle=clamp(num(value),1,179);return}}
  if(t==='Camera'){const c=three()?o.sceneCamera3d:o.camera2d;if(!c)throw Error('Camera absente.');if(name==='orthographicSize'){c.orthographicSize=clamp(num(value),.01,100000);if(!three())c.sizeMode='orthographic';return}if(name==='fieldOfView'){c.fieldOfView=clamp(num(value),1,179);return}}
  if(t==='SpriteRenderer'){if(name==='flipX'||name==='flipY'){o[name]=value===true;return}if(name==='color'){if(!isColor(value))throw Error('Color attendue.');o.spriteRenderer2d??={enabled:true};if(o.spriteDataUrl||o.assetId||o.type==='character')o.spriteRenderer2d.tint=toHex(value);else{o.color=toHex(value);o.spriteRenderer2d.tint='#ffffff'}o.spriteRenderer2d.opacity=clamp(n(value.a,1),0,1);return}if(name==='sortingOrder'){o.spriteRenderer2d??={enabled:true};o.spriteRenderer2d.sortingOrder=Math.trunc(num(value));return}}
  throw Error(t+'.'+name+' n’est pas modifiable.');
 }
 /** @param {any} obj @param {string} name @param {any[]} args @param {string} [generic] @param {any[]} [outs] @returns {any} */
 function invoke(obj,name,args,generic,outs){
  flushHierarchy();
  return readOnlyCall.test(name)?callMember(obj,name,args,generic,outs):acting(obj,()=>callMember(obj,name,args,generic,outs));
 }
 /** @param {any} obj @param {string} name @param {any[]} args @param {string} [generic] @param {any[]} [outs] @returns {any} */
 function callMember(obj,name,args,generic,outs){
  if(isVector(obj)){if(name==='ToString')return unityText(obj);if(name==='Normalize'){const r=normalize(obj);obj.x=r.x;obj.y=r.y;if('z' in obj)obj.z=r.z;return null}if(name==='Set'){obj.x=num(args[0]);obj.y=num(args[1]);if('z' in obj)obj.z=n(args[2]);return null}if(name==='Equals')return unityBinary('==',obj,args[0])}
  if(isQuaternion(obj)||isColor(obj)){if(name==='ToString')return unityText(obj)}
  if(isEnum(obj)){if(name==='ToString')return unityText(obj);if(name==='HasFlag'){if(!isEnum(args[0])||args[0].$enum!==obj.$enum)throw Error('HasFlag attend un '+obj.$enum+'.');const f=enumNumber(args[0]);return (enumNumber(obj)&f)===f}if(name==='Equals')return isEnum(args[0])&&args[0].$enum===obj.$enum&&enumNumber(args[0])===enumNumber(obj)}
  if(!isNative(obj))throw Error('Pas de méthode '+name+' sur cette valeur.');
  const r=obj,t=r.$native;
  if(t==='AnimatorTransitionInfo')throw Error('AnimatorTransitionInfo n’a pas de méthode '+name+'.');
  if(t==='AnimatorStateInfo'){if(name==='IsName')return typeof args[0]==='string'&&args[0]!==''&&animatorApi.stateInfoIsName(r,args[0]);if(name==='IsTag')return animatorApi.stateInfoIsTag(r,args[0]);throw Error('AnimatorStateInfo n’a pas de méthode '+name+'.')}
  if(t==='Rect'){if(name==='Contains'){const p=vec(args[0]);return p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height}throw Error('Rect n’a pas de méthode '+name+'.')}
  if(t==='UnityEvent')return uiEvent(r,name,args);
  if(t==='Scene'){
   if(name==='IsValid')return r.key!==undefined&&r.key!==''&&loadedScenes().some(i=>i.key===r.key);
   if(name==='GetRootGameObjects'){const active=loadedScenes().find(i=>i.active)?.key;return {$array:'GameObject',items:entities().filter((/** @type {any} */o)=>o.parentId==null&&!o._sequenceDestroyed&&(o._sceneKey===r.key||!o._sceneKey&&r.key===active)).map((/** @type {any} */o)=>ref('GameObject',o))}}
   throw Error('Scene n’a pas de méthode '+name+'.')}
  if(t==='Collision'||t==='Collision2D'){if(name==='GetContact')return {$native:t==='Collision'?'ContactPoint':'ContactPoint2D',point:r.point,normal:r.normal,separation:0};throw Error(t+' n’a pas de méthode '+name+'.')}
  const o=live(r);
  // Shared by components and GameObject.
  if(name==='GetComponent')return getComponent(o,/** @type {string} */(generic||(typeof args[0]==='string'?args[0]:'')));
  if(name==='TryGetComponent'){const c=getComponent(o,/** @type {string} */(generic));if(outs?.[0])outs[0].value=c;return !!c}
  if(name==='GetComponentInChildren'){for(const e of [o,...descendants(o)]){const c=component(e,/** @type {string} */(generic));if(c)return c}return null}
  if(name==='GetComponentInParent'){let p=o;while(p){const c=component(p,/** @type {string} */(generic));if(c)return c;p=p.parentId!=null?byId(p.parentId):null}return null}
  // GetComponents<T>(), GetComponentsInChildren<T>(), GetComponentsInParent<T>(): arrays (scripts: one entry per script).
  if(name==='GetComponents'||name==='GetComponentsInChildren'||name==='GetComponentsInParent'){
   const type=/** @type {string} */(generic||(typeof args[0]==='string'?args[0]:''));if(!type)throw Error(name+'<T>() : précise le type entre < >.');
   const chain=name==='GetComponents'?[o]:name==='GetComponentsInChildren'?[o,...descendants(o)]:(()=>{const up=[];let p=o;while(p&&up.length<64){up.push(p);p=p.parentId!=null?byId(p.parentId):null}return up})();
   return {$array:type,items:chain.filter(e=>!e._sequenceDestroyed).flatMap(e=>allComponents(e,type))}}
  if(name==='CompareTag')return Array.isArray(o.tags)&&o.tags.includes(String(args[0]))||String(args[0])==='Untagged'&&!(o.tags?.length);
  if(name==='SendMessage'||name==='BroadcastMessage'){for(const e of name==='SendMessage'?[o]:[o,...descendants(o)])env.scripts?.send?.(e.id,String(args[0]),args.slice(1));return null}
  if(t==='Script')return env.scripts.call(o.id,r.script,name,args);
  if(t==='RectTransform'&&!['SetSizeWithCurrentAnchors'].includes(name))return invoke({...r,$native:'Transform'},name,args,generic,outs);
  {const v=uiInvoke(t,o,name,args);if(v!==undefined)return v}
  if(t==='GameObject'){
   if(name==='SetActive'){if(typeof args[0]!=='boolean')throw Error('SetActive attend un booléen.');setActiveSelf(o,args[0]);return null}
   if(name==='AddComponent'){const add=addable[/** @type {string} */(generic)];if(!add)throw Error('AddComponent<'+generic+'>() : '+['Rigidbody','Rigidbody2D','BoxCollider','SphereCollider','BoxCollider2D','CircleCollider2D'].join(', ')+' seulement.');add(o);return component(o,/** @type {string} */(generic))}
  }
  if(t==='Transform'){
   if(name==='Translate'){
    const space=args.find(isEnum),v=args.length>=3&&typeof args[0]==='number'?v3(num(args[0]),num(args[1]),num(args[2])):vec(args[0]);
    // Space.Self (default) moves along the object's own axes, like Unity.
    const d=space&&space.value==='World'?v:three()?rotateVec(rotationOf(o),v):dirOf(o,v);setWorld(o,add(worldOf(o),d));return null}
   if(name==='Rotate'){
    if(args.length>=2&&isVector(args[0])&&typeof args[1]==='number'){const q=axisAngle(vec(args[0]),args[1]);setEuler(o,toEuler(qmul(q,rotationOf(o))));return null}
    const space=args.find(isEnum),e=args.length>=3&&typeof args[0]==='number'?v3(num(args[0]),num(args[1]),num(args[2])):vec(args[0]);
    if(!three()){setEuler(o,v3(0,0,n(eulerOf(o).z)+n(e.z)));return null}
    const q=euler(e.x,e.y,n(e.z));setEuler(o,toEuler(space&&space.value==='World'?qmul(q,rotationOf(o)):qmul(rotationOf(o),q)));return null}
   if(name==='RotateAround'){const p=vec(args[0]),ax=vec(args[1]),a=num(args[2]),q=three()?axisAngle(ax,a):axisAngle(v3(0,0,1),a);setWorld(o,add(p,rotateVec(q,sub(worldOf(o),p))));if(three())setEuler(o,toEuler(qmul(q,rotationOf(o))));else setEuler(o,v3(0,0,n(eulerOf(o).z)+a));return null}
   if(name==='LookAt'){const target=isNative(args[0])?worldOf(live(args[0])):vec(args[0]),d=sub(target,worldOf(o));if(three())setEuler(o,toEuler(lookRotation(d,args[1]?vec(args[1]):v3(0,1,0))));else setEuler(o,v3(0,0,Math.atan2(d.y,d.x)/deg));return null}
   if(name==='TransformPoint')return toWorld(o,vec(args[0]));
   if(name==='TransformVector')return toWorld(o,vec(args[0]),false);
   if(name==='InverseTransformVector')return toLocal(o,vec(args[0]),false);
   if(name==='GetSiblingIndex')return siblingsOf(o).indexOf(o);
   if(name==='SetSiblingIndex'){setSibling(o,num(args[0]));env.scripts?.send?.(o.parentId??-1,'OnTransformChildrenChanged',[]);return null}
   if(name==='SetAsFirstSibling'){setSibling(o,0);return null}
   if(name==='SetAsLastSibling'){setSibling(o,Infinity);return null}
   if(name==='InverseTransformPoint')return toLocal(o,vec(args[0]));
   if(name==='TransformDirection')return three()?rotateVec(rotationOf(o),vec(args[0])):dirOf(o,vec(args[0]));
   if(name==='InverseTransformDirection'){const q=rotationOf(o);return rotateVec({x:-q.x,y:-q.y,z:-q.z,w:q.w},vec(args[0]))}
   if(name==='GetChild'){const kids=entities().filter(e=>e.parentId===o.id&&!e._sequenceDestroyed),i=Math.trunc(num(args[0]));if(i<0||i>=kids.length)throw Error('GetChild : index '+i+' hors limites ('+kids.length+' enfants).');return ref('Transform',kids[i])}
   if(name==='Find'){
    // Unity: a direct child by name, or a path « A/B/C » from child to child. A plain name not among the direct
    // children is still looked for deeper, as WarLike always did (existing scripts).
    const path=String(args[0]),alive=(/** @type {any} */e)=>!e._sequenceDestroyed,childrenOf=(/** @type {any} */x)=>entities().filter(e=>e.parentId===x.id&&alive(e));
    let at=o;for(const part of path.split('/').filter(Boolean)){at=childrenOf(at).find(e=>e.name===part);if(!at)break}
    if(!at&&!path.includes('/'))at=descendants(o).find(e=>e.name===path&&alive(e));
    return at&&at!==o?ref('Transform',at):null}
   if(name==='SetParent'){
    // SetParent(parent, worldPositionStays = true). false: the local position, rotation and scale are kept.
    if(args[1]===false){const lp=get(r,'localPosition'),lr=get(r,'localEulerAngles'),ls=get(r,'localScale');reparent(o,args[0]===null?null:live(args[0]));flushHierarchy();set(r,'localPosition',lp);set(r,'localEulerAngles',lr);set(r,'localScale',ls);return null}
    reparent(o,args[0]===null?null:live(args[0]));return null}
   if(name==='IsChildOf'){const p=live(args[0]);let c=o;while(c){if(c===p)return true;c=c.parentId!=null?byId(c.parentId):null}return false}
   if(name==='DetachChildren'){for(const e of entities().filter(e=>e.parentId===o.id))reparent(e,null);return null}
   if(name==='SetPositionAndRotation'){setWorld(o,vec(args[0]));setEuler(o,toEuler(args[1]));return null}
  }
  if(t==='Rigidbody'){
   if(name==='AddForce'||name==='AddRelativeForce'){const f=args.length>=3&&typeof args[0]==='number'?v3(num(args[0]),num(args[1]),num(args[2])):vec(args[0]),mode=args.find(isEnum),dir=name==='AddRelativeForce'?rotateVec(rotationOf(o),f):f;setVel3(o,add(vel3(o),deltaV(dir,mode,massOf(o))));return null}
   if(name==='MovePosition'){setWorld(o,vec(args[0]));return null}if(name==='MoveRotation'){setEuler(o,toEuler(args[0]));return null}
   if(name==='AddTorque'){const tq=vec(args[0]),rb=rb3(o),dv=deltaV(tq,args[1],massOf(o));rb.lockRotations=false;rb.wx=n(rb.wx)+dv.x;rb.wy=n(rb.wy)+dv.y;rb.wz=n(rb.wz)+n(dv.z);return null}
   if(name==='AddExplosionForce'){const force=num(args[0]),c=vec(args[1]),radius=num(args[2]),d=sub(worldOf(o),c),dist=len(d);if(dist>radius)return null;const k=force*(1-dist/Math.max(1e-6,radius));setVel3(o,add(vel3(o),scale(normalize(d),k/massOf(o))));return null}
   if(name==='Sleep'||name==='WakeUp')return null;if(name==='IsSleeping')return len(vel3(o))<1e-3;
  }
  if(t==='Rigidbody2D'){
   if(name==='AddForce'||name==='AddRelativeForce'){const f=vec(args[0],'Vector2'),mode=args.find(isEnum),dir=name==='AddRelativeForce'?dirOf(o,f):f,dv=deltaV(v3(dir.x,dir.y,0),mode,massOf(o));const v=vel2(o);setVel2(o,v2(v.x+dv.x,v.y+dv.y));return null}
   if(name==='AddTorque'){const tq=num(args[0]),rb=rb2(o),m=massOf(o),w=n(o.w,32)/64,h=n(o.h,32)/64,inertia=Math.max(1e-4,m*(w*w+h*h)/12),mode=isEnum(args[1])?args[1].value:'Force',dw=(mode==='Impulse'?tq/inertia:tq/inertia*fixedDt)/deg;rb.angularVelocity=n(rb.angularVelocity)+(flipY()?-dw:dw);return null}
   if(name==='MovePosition'){const v=vec(args[0],'Vector2');setWorld(o,v3(v.x,v.y,0));return null}if(name==='MoveRotation'){setEuler(o,v3(0,0,isQuaternion(args[0])?n(toEuler(args[0]).z):num(args[0])));return null}
   if(name==='Sleep'||name==='WakeUp')return null;
   if(name==='IsTouching'){const other=live(args[0]),a=box2(o),b=box2(other);return a.min.x<=b.max.x+.01&&a.max.x>=b.min.x-.01&&a.min.y<=b.max.y+.01&&a.max.y>=b.min.y-.01}
  }
  if(t==='CharacterController'){
   if(name==='Move'||name==='SimpleMove'){if(!env.scripts?.characterMove)throw Error('CharacterController indisponible ici.');return env.scripts.characterMove(o,name,vec(args[0]))}
  }
  if(t.includes('Collider')&&name==='ClosestPoint'){const p=vec(args[0]),b=t.endsWith('2D')?box2(o):box3(o);return same2(args[0],v3(clamp(p.x,b.min.x,b.max.x),clamp(p.y,b.min.y,b.max.y),t.endsWith('2D')?0:clamp(n(p.z),b.min.z,b.max.z)))}
  if(t==='Collider2D'||t.endsWith('Collider2D')){if(name==='IsTouching'){const a=box2(o),b=box2(live(args[0]));return a.min.x<=b.max.x+.01&&a.max.x>=b.min.x-.01&&a.min.y<=b.max.y+.01&&a.max.y>=b.min.y-.01}}
  if(t==='NavMeshAgent'){
   if(name==='CanReach'||name==='GetPathLength'){const result=calculateAgentPath(entities(),o,toAgentPx(o,vec(args[0])),agentMode());return name==='CanReach'?result.success:result.success?result.length:-1}
   if(name==='SetDestination')return setAgentDestination(entities(),o,toAgentPx(o,vec(args[0])),agentMode());
   if(name==='ResetPath'){resetAgentPath(o);return null}if(name==='Warp')return warpAgent(o,toAgentPx(o,vec(args[0])),agentMode());
   if(name==='Move'){const d=vec(args[0]);if(three()){o.x=n(o.x)+d.x*64;o.y=n(o.y)+n(d.z)*64}else{o.x=n(o.x)+d.x*64;o.y=n(o.y)+(unity()?-1:1)*d.y*64}return null}
   if(name==='Stop'||name==='Resume'){agentState(o).stopped=name==='Stop';return null}
  }
  if(t==='Animator'&&['SetGripEnabled','SetGripOffset','SetGripRotation','SetGripWeight','SetGripRotationWeight'].includes(name)){
   if(args.length!==1)throw Error('Une valeur de prise requise.');
   const value=args[0];applyGripCommand(o,name,name==='SetGripOffset'||name==='SetGripRotation'?[value?.x,value?.y,value?.z]:value);return null;
  }
  if(t==='Animator'){const r=animatorCall(o,name,args);if(r!==NOT_HANDLED)return r}
  if(t==='Animator'||t==='AudioSource'||t==='ParticleSystem'){if(!env.scripts?.legacy)throw Error(t+' indisponible ici.');
   const legacyName=(t==='Animator'?'Animator.':t==='AudioSource'?'Audio.':'Particles.')+(t==='AudioSource'&&name==='Pause'?'Stop':t==='AudioSource'&&name==='UnPause'?'Play':name);
   return env.scripts.legacy(o,legacyName,args)}
  if(t==='Camera'){
   if(name==='ScreenPointToRay'){
    const p=vec(args[0]);
    const ray=env.ctx?.screenPointToRay3d?.(o.id,p.x,p.y);
    if(!three()||!ray)throw Error('ScreenPointToRay : caméra de jeu 3D active et image rendue requises.');
    return {$native:'Ray',origin:v3(.../** @type {[number,number,number]} */(ray.origin)),direction:v3(.../** @type {[number,number,number]} */(ray.direction))};
   }
   if(name==='ScreenToWorldPoint'){const p=vec(args[0]),cam=env.ctx?.camera2d;if(three()||!cam)throw Error('ScreenToWorldPoint : caméra 2D seulement.');const x=(p.x-cam.x)/cam.zoom,y=(cam.height-p.y-cam.y)/cam.zoom;return unity()?v3(x/64,-y/64,0):v3(x/64,y/64,0)}
   // 3D: the live game camera's image (Unity bottom-left pixels, z = depth along the view; z < 0 behind the camera).
   if(name==='WorldToScreenPoint'&&three()){const p=vec(args[0]),r=env.ctx?.worldToScreenPoint3d?.(o.id,{x:n(p.x),y:n(p.y),z:n(p.z)});if(!r)throw Error('WorldToScreenPoint : caméra de jeu 3D active et image rendue requises.');return v3(r.x,r.y,r.z)}
   if(name==='WorldToScreenPoint'){const p=vec(args[0]),cam=env.ctx?.camera2d;if(three()||!cam)throw Error('WorldToScreenPoint : caméra 2D seulement.');const x=p.x*64,y=(unity()?-p.y:p.y)*64;return v3(x*cam.zoom+cam.x,cam.height-(y*cam.zoom+cam.y),0)}
  }
  throw Error(t+' n’a pas de méthode '+name+'.');
 }

 // ---- Static classes, enums, MonoBehaviour members
 /** @param {string} name */
 function read(name){
  const sep=name.indexOf('.'),cls=sep<0?name:name.slice(0,sep),member=sep<0?'':name.slice(sep+1);
  if(!member){if(name==='gameObject')return ref('GameObject',self());if(name==='transform')return ref('Transform',self());if(name==='name')return String(self().name||'');if(name==='tag')return Array.isArray(self().tags)&&self().tags[0]||'Untagged';throw Error('Inconnu : '+name)}
  if(Object.hasOwn(UNITY_ENUMS,cls)){if(!UNITY_ENUMS[/** @type {keyof typeof UNITY_ENUMS} */(cls)].includes(member))throw Error(cls+'.'+member+' n’existe pas.');return {$enum:cls,value:member}}
  switch(cls){
   case 'Vector3':return ({zero:v3(),one:v3(1,1,1),up:v3(0,1,0),down:v3(0,-1,0),left:v3(-1,0,0),right:v3(1,0,0),forward:v3(0,0,1),back:v3(0,0,-1)})[member]??fail(name);
   case 'Vector2':return ({zero:v2(),one:v2(1,1),up:v2(0,1),down:v2(0,-1),left:v2(-1,0),right:v2(1,0)})[member]??fail(name);
   case 'Quaternion':if(member==='identity')return {x:0,y:0,z:0,w:1};break;
   case 'Color':{const c=/** @type {Record<string,any>} */({white:color(1,1,1),black:color(0,0,0),red:color(1,0,0),green:color(0,1,0),blue:color(0,0,1),yellow:color(1,.92,.016),cyan:color(0,1,1),magenta:color(1,0,1),gray:color(.5,.5,.5),grey:color(.5,.5,.5),clear:color(0,0,0,0)})[member];if(c)return c;break}
   case 'Mathf':{const c=/** @type {Record<string,number>} */({PI:Math.PI,Infinity:Number.MAX_VALUE,NegativeInfinity:-Number.MAX_VALUE,Epsilon:1.401298e-45,Deg2Rad:deg,Rad2Deg:1/deg})[member];if(c!==undefined)return c;break}
   case 'Random':{if(member==='value')return Math.random();if(member==='insideUnitCircle'){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random());return v2(Math.cos(a)*r,Math.sin(a)*r)}if(member==='onUnitSphere'||member==='insideUnitSphere'){const u=Math.random()*2-1,a=Math.random()*Math.PI*2,s=Math.sqrt(1-u*u),r=member==='onUnitSphere'?1:Math.cbrt(Math.random());return v3(s*Math.cos(a)*r,s*Math.sin(a)*r,u*r)}if(member==='rotation')return qnorm({x:Math.random()-.5,y:Math.random()-.5,z:Math.random()-.5,w:Math.random()-.5});break}
   case 'Time':{const scale=n(env.ctx?.time?.scale,1);if(member==='deltaTime')return env.clock.delta;if(member==='fixedDeltaTime')return fixedDt;if(member==='time'||member==='timeSinceLevelLoad')return env.clock.elapsed;if(member==='unscaledDeltaTime')return Number.isFinite(env.ctx?.time?.unscaledDelta)?env.ctx.time.unscaledDelta:scale>0?env.clock.delta/scale:0;if(member==='unscaledTime')return Number.isFinite(env.ctx?.time?.unscaledTime)?env.ctx.time.unscaledTime:env.clock.elapsed;if(member==='timeScale')return scale;if(member==='realtimeSinceStartup')return (globalThis.performance?.now?.()??Date.now())/1000;if(member==='fixedTime'||member==='fixedUnscaledTime')return env.clock.elapsed;if(member==='frameCount')return n(env.ctx?.time?.frame);break}
   case 'Cursor':if(member==='visible')return gameCursor.visible;break;
   case 'Input':{if(member==='mouseScrollDelta')return v2(0,n(pointerState().scroll));if(member==='mousePosition'){const p=pointerState();return v3(n(p.screenX),n(p.screenHeight)-n(p.screenY),0)}if(member==='anyKey')return (env.ctx?.keys?.size||0)>0||pointerState().down===true;if(member==='anyKeyDown')return (env.ctx?.pressedKeys?.size||0)>0;break}
   case 'Physics':if(member==='gravity')return v3(0,-n(env.ctx?.physics?.gravity3d,9.81),0);break;
   case 'Physics2D':if(member==='gravity')return v2(0,(unity()?-1:1)*n(env.ctx?.physics?.gravity2d,980)/64);break;
   case 'Application':{if(member==='isPlaying')return true;if(member==='platform')return 'WebGLPlayer';if(member==='targetFrameRate')return n(env.ctx?.time?.targetFrameRate,-1);if(member==='productName')return String(env.ctx?.project?.title||'');if(member==='builtInPause')return scriptHost.builtInPause;break}
   case 'Screen':{const c=env.ctx?.camera2d;if(member==='width')return Math.round(n(c?.width,globalThis.innerWidth||1280));if(member==='height')return Math.round(n(c?.height,globalThis.innerHeight||720));break}
   case 'Camera':if(member==='main'){const cam=(three()&&env.ctx?.activeCamera3dId!==undefined?byId(env.ctx.activeCamera3dId):entities().find(o=>three()?o.sceneCamera3d:o.camera2d))||null;return cam?{$native:'Camera',id:cam.id,name:String(cam.name||'')}:null}break;
   case 'SceneManager':if(member==='sceneCount'||member==='loadedSceneCount')return loadedScenes().length||1;if(member==='sceneCountInBuildSettings')return (env.ctx?.project?.scenes||[]).length;break;
  }
  return fail(name);
 }
 const fail=(/** @type {string} */name)=>{throw Error(name+' n’existe pas.')};
 /** @param {string} name @param {any} value */
 function write(name,value){
  if(name==='name'){self().name=String(value).slice(0,120);return}
  if(name==='tag'){set(ref('GameObject',self()),'tag',value);return}
  if(name==='Cursor.visible'){if(typeof value!=='boolean')throw Error('Cursor.visible : booléen attendu.');gameCursor.visible=value;return}
  if(name==='Time.timeScale'){if(!env.ctx?.time)throw Error('Time.timeScale indisponible ici.');env.ctx.time.scale=clamp(num(value),0,100);return}
  if(name==='Application.builtInPause'){if(typeof value!=='boolean')throw Error('Application.builtInPause : booléen attendu.');scriptHost.builtInPause=value;return}
  if(name==='Application.targetFrameRate'){if(env.ctx?.time)env.ctx.time.targetFrameRate=Math.trunc(num(value));return}
  if(name==='Physics.gravity'||name==='Physics2D.gravity')throw Error(name+' se règle dans les réglages du projet (Rigidbody : Gravity).');
  throw Error(name+' n’est pas modifiable.');
 }
 /** Constructors: new Vector3(…), new Quaternion(…), new Color(…), new WaitForSeconds(…). @param {string} type @param {any[]} args */
 function construct(type,args){
  if(type==='Vector3')return args.length===0?v3():args.length===2?v3(num(args[0]),num(args[1]),0):v3(num(args[0]),num(args[1]),num(args[2]));
  if(type==='Vector2')return args.length===0?v2():v2(num(args[0]),num(args[1]));
  if(type==='Quaternion')return args.length===0?{x:0,y:0,z:0,w:1}:{x:num(args[0]),y:num(args[1]),z:num(args[2]),w:num(args[3])};
  if(type==='Color')return args.length===3?color(num(args[0]),num(args[1]),num(args[2])):color(num(args[0]),num(args[1]),num(args[2]),num(args[3]));
  if(type==='WaitForSeconds'||type==='WaitForSecondsRealtime')return {$native:type,seconds:Math.max(0,num(args[0]))};
  if(type==='WaitForFixedUpdate'||type==='WaitForEndOfFrame')return {$native:type};
  if(type==='Ray')return {$native:'Ray',origin:vec(args[0]),direction:normalize(vec(args[1]))};
  throw Error('new '+type+'(…) n’est pas pris en charge.');
 }
 /** Static methods and MonoBehaviour functions. @param {string} name @param {any[]} args @param {string} [generic] @param {any[]} [outs] */
 function call(name,args,generic,outs){
  const sep=name.indexOf('.'),cls=sep<0?'':name.slice(0,sep),m=sep<0?name:name.slice(sep+1);
  if(!cls){
   if(['GetComponent','TryGetComponent','GetComponentInChildren','GetComponentInParent','GetComponents','GetComponentsInChildren','GetComponentsInParent','CompareTag','SendMessage','BroadcastMessage','AddComponent'].includes(m))return invoke(ref(m==='AddComponent'?'GameObject':'Transform',self()),m,args,generic,outs);
   if(m==='print')return log(args[0]);
   if(m==='Instantiate')return instantiate(args);
   if(m==='Destroy'||m==='DestroyImmediate')return destroy(args);
   if(m==='DontDestroyOnLoad')return null;
   if(m==='FindObjectOfType'||m==='FindObjectsOfType'){const found=entities().filter(o=>!o._sequenceDestroyed&&o.enabled!==false).map(o=>component(o,/** @type {string} */(generic))).filter(Boolean);return m==='FindObjectOfType'?found[0]||null:{$array:/** @type {string} */(generic),items:found}}
   throw Error(name+' n’existe pas.');
  }
  const a=args;
  switch(cls){
   case 'Object':return call(m,args,generic,outs);
   case 'Mathf':return mathf(m,a);
   case 'Cursor':if(m==='SetCursor'){if(a.length!==2||!isVector(a[1]))throw Error('Cursor.SetCursor attend un ID asset et un Vector2.');setGameCursor(a[0],{x:num(a[1].x),y:num(a[1].y)});return null}break;
   case 'Sky':case 'Weather':{
    // Names are the parameters of environment-controls.js (« rayIntensity », « hazeDensity », « windStrength »…).
    const list=entities(),opts={playing:true};
    if(m==='Get')return getEnvironment(list,String(a[0]),opts);
    if(m==='Set'){setEnvironment(list,String(a[0]),num(a[1]),opts);return null}
    if(m==='SetEnabled'){setEnvironmentSwitch(list,String(a[0]),!!a[1]);return null}
    if(m==='IsEnabled')return getEnvironment(list,String(a[0]),opts)===1;
    if(m==='GetHour')return getEnvironment(list,'hour',opts);
    if(m==='SetHour'){setEnvironment(list,'hour',num(a[0]),opts);return null}
    if(m==='SetHazeColor'){const c=a[0],hex=typeof c==='string'?c:'#'+['r','g','b'].map(k=>Math.round(Math.min(1,Math.max(0,num(c?.[k])))*255).toString(16).padStart(2,'0')).join('');setHazeColor(list,hex);return null}
    if(m==='GetType')return getWeatherType(list);
    if(m==='SetType'){setWeatherType(list,String(a[0]),a[1]===undefined?-1:num(a[1]),a[2]===undefined?-1:num(a[2]));return null}
    if(m==='Temperature')return getEnvironment(list,'currentTemperature',opts);
    break}
   case 'Navigation':{
    if(m==='SetGroupDestination'){
     if(!unity())throw Error('Navigation.SetGroupDestination requiert les axes Unity.');
     if(!a[0]||!Array.isArray(a[0].items)||a[0].$list!=='GameObject')throw Error('Navigation : GameObject[] requis.');
     const p=vec(a[1]),shape=String(a[2]??'grid'),spacing=num(a[3]??1.5);
     if(!['grid','line','column','wedge'].includes(shape)||!Number.isFinite(spacing)||spacing<=0||spacing>100)throw Error('Navigation : formation ou espacement invalide.');
     const members=a[0].items.filter((/** @type {any} */r)=>isNative(r)&&r.$native==='GameObject').map((/** @type {any} */r)=>byId(r.id)).filter((/** @type {any} */o)=>o&&activeInHierarchy(o));
     return setGroupDestination(entities(),members,toAgentPx(self(),p),agentMode(),{shape,spacing:spacing*64}).filter(r=>r.accepted).length;
    }
    // FP.04 Destination Ghost Preview: PreviewGroupDestination(group, center, shape, spacing[, forward]) shows where
    // each would go (ghosts green / red, rings, lines, facing arrow) and gives no order — call it again while the
    // player drags; ConfirmGroupDestination() gives exactly the plan shown (arrival facing included);
    // CancelGroupDestination() removes it. One preview per script object. forward: Vector3.zero = from the group.
    if(m==='PreviewGroupDestination'){
     if(!unity())throw Error('Navigation.PreviewGroupDestination requiert les axes Unity.');
     if(!a[0]||!Array.isArray(a[0].items)||a[0].$list!=='GameObject')throw Error('Navigation : GameObject[] requis.');
     const p=vec(a[1]),shape=String(a[2]??'grid'),spacing=num(a[3]??1.5),f=a[4]!=null?vec(a[4]):v3();
     if(!['grid','line','column','wedge'].includes(shape)||!Number.isFinite(spacing)||spacing<=0||spacing>100)throw Error('Navigation : formation ou espacement invalide.');
     const members=a[0].items.filter((/** @type {any} */r)=>isNative(r)&&r.$native==='GameObject').map((/** @type {any} */r)=>byId(r.id)).filter((/** @type {any} */o)=>o&&activeInHierarchy(o));
     const forward=three()?{x:n(f.x),y:n(f.z)}:{x:n(f.x),y:-n(f.y)};
     const plan=previewGroupDestination('nav-preview:'+self().id,entities(),members,toAgentPx(self(),p),agentMode(),{shape,spacing:spacing*64,forward:Math.hypot(forward.x,forward.y)>1e-6?forward:null});
     return plan?plan.members.filter(r=>r.accepted).length:0;
    }
    if(m==='ConfirmGroupDestination')return confirmGroupDestination('nav-preview:'+self().id,entities()).filter(r=>r.accepted).length;
    if(m==='CancelGroupDestination'){cancelGroupDestination('nav-preview:'+self().id);return}
    // GroundHeight(x, z) / GroundSlope(x, z) / WaterDepth(x, z): real Gaia ground at a world point
    // (metres, degrees, metres of water over the ground). GroundHeight is -1000 where the scene has
    // no heightfield (flat scene: the caller picks its own ground plane); slope and depth are 0 there.
    if(m==='GroundHeight'||m==='GroundSlope'||m==='WaterDepth'){
     if(!three())return m==='GroundHeight'?-1000:0;
     const x=num(a[0]),z=num(a[1]);
     if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Navigation.'+m+' attend x et z en mètres.');
     const sample=environmentQuery(entities()).sample({x,z});
     if(m==='GroundHeight')return sample.height===null?-1000:sample.height;
     if(m==='GroundSlope')return sample.slopeDegrees===null?0:sample.slopeDegrees;
     return sample.waterDepth===null?0:sample.waterDepth;
    }
    if(m==='GetPreviewDestination'){
     const o=a[0]&&isNative(a[0])?byId(a[0].id):null,plan=destinationPreview('nav-preview:'+self().id),entry=o&&plan?.members.find(r=>r.id===o.id);
     if(!entry?.slot)return v3();
     return three()?v3(entry.slot.x/64,n(o.elevation3d),entry.slot.y/64):v3(entry.slot.x/64,-entry.slot.y/64,0);
    }
    break}
   case 'Markers':{
    // FP.03 ground markers for scripts: Rings(targets, "#rrggbb") puts a ring under each object, following it (a
    // selection); Clear() removes them. One set per script object.
    const key='markers:'+self().id;
    if(m==='Rings'){
     const items=Array.isArray(a[0]?.items)?a[0].items:[],color=typeof a[1]==='string'?a[1]:'#f2e3a0';
     const targets=items.filter((/** @type {any} */r)=>isNative(r)&&r.$native==='GameObject').map((/** @type {any} */r)=>byId(r.id)).filter(Boolean);
     return showMarkers(key,targets.map((/** @type {any} */o)=>({type:'ring',at:o.id,radius:Math.max(12,Math.max(n(o.w,32),n(o.depth3d??o.h,32))*.45),color})));
    }
    if(m==='Clear'){clearMarkers(key);return}
    break}
   case 'Hud':{
    // HUD alerts for project scripts: Alert(text) feeds the wired alert
    // queue (bounded, deduplicated, expiring); ClearAlerts() empties it.
    // The HUD itself lives in the scene (visible and editable before
    // Play); scripts only refresh it — they write the selectedId/ammo
    // variables and listen to the hud:order:* signals.
    if(m==='Alert')return pushHudAlert(String(a[0]??''));
    if(m==='ClearAlerts'){clearHudAlerts();return}
    break}
   case 'Placement':{
    // The rules of the editor's object brush, for games that place things while they run (building, decor…):
    // Snap(position, grid) — on the grid (3D: X and Z; 2D: on the centre of the isometric diamond under it when
    // there is one); CanPlace / BlockedBy(source, position[, rotationY]) — would a copy of `source` there overlap
    // an object (ground, cameras, lights, UI and hidden objects never block)? The copy itself is made with Instantiate.
    const list=entities();
    if(m==='Snap'){
     const p=vec(a[0]),grid=Math.max(0,num(a[1]??0)),round=(/** @type {number} */v)=>grid>0?Math.round(v/grid)*grid:v;
     if(three())return v3(round(p.x),p.y,round(n(p.z)));
     const px={x:p.x*64,y:(unity()?-1:1)*p.y*64},hit=isoCellAt2d(list,px.x,px.y);
     if(hit)return v2(hit.center.x/64,(unity()?-1:1)*hit.center.y/64);
     return v2(round(p.x),round(p.y));
    }
    if(m==='ObjectsInRadius'){
     const p=vec(a[0]),radius=num(a[1]);
     if(!Number.isFinite(radius)||radius<0)throw Error('Placement.ObjectsInRadius : rayon positif ou nul requis.');
     const point=three()?{x:p.x,y:p.y,z:n(p.z)}:{x:p.x*64,y:(unity()?-1:1)*p.y*64};
     const found=objectsInRadius(list,point,three()?radius:radius*64,three()?'3d':'2d',o=>activeInHierarchy(o));
     return {$array:'GameObject',items:found.map(o=>ref('GameObject',o))};
    }
    if(m==='CanPlace'||m==='BlockedBy'){
     if(!isNative(a[0]))throw Error('Placement.'+m+' attend un GameObject (le modèle à placer).');
     const source=live(a[0]),probe={...source,id:-1,parentId:null};
     setWorld(probe,vec(a[1]));if(a[2]!==undefined){probe.rotation=unity()?-num(a[2]):num(a[2])}
     const blocker=placementBlockedBy(list.filter(o=>!o._sequenceDestroyed),probe,{mode:three()?'3d':'2d',ignore:[source.id]});
     return m==='CanPlace'?!blocker:ref('GameObject',blocker);
    }
    // FP.06 Placement Ghost Preview: Preview(source, position[, rotationY[, grid[, allowed]]]) shows a ghost of
    // rotationY is a Unity euler Y in the Unity frame: the stored rotation is its negation (the renderer
    // turns yaw clockwise), exactly as eulerAngles.y reads it back — Preview(45) then eulerAngles.y is 45.
    // `source` standing on `position` (3D: its base on the point) (snapped on the grid / isometric diamond), green if it fits, red if blocked or not allowed by the
    // game; nothing is created — call it again as the pointer moves. Confirm() creates the copy exactly there after
    // checking the place again (null if blocked meanwhile, or shown red); Cancel() removes the preview.
    if(m==='Preview'){
     if(!isNative(a[0]))throw Error('Placement.Preview attend un GameObject (le modèle à placer).');
     const source=live(a[0]),grid=Math.max(0,num(a[3]??0)),probe={...source,id:-1,parentId:null};
     // The object stands on the point (its base on it, as the editor brush puts it on a surface): the point is where
     // the player aims — the ground under the mouse. 2D: its foot (middle of the bottom edge) on the point, as the
     // brush places a sprite and as the overlap test reads its isometric diamond.
     const snapped=call('Placement.Snap',[a[1],grid]),sp=vec(snapped);
     if(three()){setWorld(probe,sp);probe.elevation3d=n(sp.y)}else{probe.x=sp.x*64-n(source.w,32)/2;probe.y=(unity()?-1:1)*sp.y*64-n(source.h,32)}
     if(a[2]!==undefined&&a[2]!==null){probe.rotation=unity()?-num(a[2]):num(a[2])}
     const plan=previewPlacement('placement:'+self().id,list,source,probe,three()?'3d':'2d',{allowed:a[4]!==false,meta:{position:vec(snapped)}});
     return !!plan?.valid;
    }
    if(m==='GetPreviewPosition'){const p=placementPreview('placement:'+self().id);return p?.meta?.position?v3(n(p.meta.position.x),n(p.meta.position.y),n(p.meta.position.z)):v3()}
    if(m==='Cancel'){cancelPlacement('placement:'+self().id);return}
    if(m==='Confirm'){
     if(!env.scripts?.instantiate)throw Error('Placement.Confirm : Instantiate indisponible ici.');
     // As Instantiate(source, position, rotation): the same copy (children, scripts), at the place shown.
     const r=confirmPlacement('placement:'+self().id,list,(/** @type {any} */src,/** @type {any} */plan)=>{const copy=env.scripts?.instantiate?.(src);if(!copy)return null;if(three()){setWorld(copy,vec(plan.meta.position));copy.elevation3d=plan.probe.elevation3d}else{copy.x=plan.probe.x;copy.y=plan.probe.y}copy.rotation=plan.probe.rotation;return copy});
     return r.copy?ref('GameObject',r.copy):null;
    }
    break}
   case 'Procedural':{
    // An object made from a procedural recipe (Project › Créer un asset › Modèle procédural 3D): Set rebuilds its
    // model with a new parameter value (same spot, real size); Get reads it. Undone at Stop like any change.
    if(!isNative(a[0]))throw Error('Procedural.'+m+' attend un GameObject.');
    const o=live(a[0]);
    if(m==='Set')return setProceduralValue(o,String(a[1]),num(a[2]));
    if(m==='Get')return getProceduralValue(o,String(a[1]));
    break}
   case 'IsoGrid':{
    // Script axes ↔ scene pixels (Unity axes: y up; WarLike axes: y down), 64 px per unit.
    const toPx=(/** @type {{x:number,y:number}} */p)=>({x:num(p.x)*64,y:(unity()?-1:1)*num(p.y)*64}),fromPx=(/** @type {{x:number,y:number}} */p)=>v2(p.x/64,(unity()?-1:1)*p.y/64);
    const list=entities(),solid=(/** @type {any} */map)=>(/** @type {string} */k)=>tileSolid2d(map,k);
    if(m==='Direction'||m==='DirectionIndex'||m==='Move'){
     const input=vec(a[0]),d=isoDirection2d({x:input.x,y:input.y},num(a[1]??8)===4?4:8);
     if(m==='Direction')return d?d.name:'';if(m==='DirectionIndex')return d?d.index:-1;
     return d?v2(d.vector.x,(unity()?-1:1)*d.vector.y):v2();
    }
    if(m==='WorldToCell'){const p=toPx(vec(a[0])),hit=isoCellAt2d(list,p.x,p.y);return hit?v2(hit.col,hit.row):v2(-1,-1)}
    if(m==='CellToWorld'){const map=isoTilemaps2d(list)[0];if(!map)throw Error('IsoGrid : aucun Tilemap isométrique dans la scène.');const c=vec(a[0]);return fromPx(cellCenter2d(map.tilemap2d,n(map.x),n(map.y),Math.trunc(c.x),Math.trunc(c.y)))}
    // ISO.09: height (levels, fractional on a stair) of the ground under a point; can a walker step from a cell to the next one?
    if(m==='HeightAt'){const p=toPx(vec(a[0]));return isoHeightAt2d(list,p.x,p.y)}
    if(m==='CanStep'){const p=toPx(vec(a[0])),q=toPx(vec(a[1])),h=isoCellAt2d(list,p.x,p.y),k=isoCellAt2d(list,q.x,q.y);if(!h||!k||h.tilemap!==k.tilemap)return false;const dc=k.col-h.col,dr=k.row-h.row;if(Math.abs(dc)>1||Math.abs(dr)>1)return false;const ok=(/** @type {number} */c,/** @type {number} */r)=>isoWalkable2d(k.tilemap,c,r,solid(k.tilemap.tilemap2d));return ok(k.col,k.row)&&(!dc||!dr||ok(h.col+dc,h.row)&&ok(h.col,h.row+dr))&&isoStepAllowed2d(k.tilemap.tilemap2d,h.col,h.row,dc,dr)}
    if(m==='IsWalkable'){const p=toPx(vec(a[0])),hit=isoCellAt2d(list,p.x,p.y);return !!hit&&isoWalkable2d(hit.tilemap,hit.col,hit.row,solid(hit.tilemap.tilemap2d))}
    if(m==='FindPath'){const from=toPx(vec(a[0])),to=toPx(vec(a[1])),hit=isoCellAt2d(list,from.x,from.y);if(!hit)return {$array:'Vector2',items:[]};
     const path=isoFindPath2d(hit.tilemap,from,to,{diagonal:a[2]===undefined?true:!!a[2],solid:solid(hit.tilemap.tilemap2d)})||[];return {$array:'Vector2',items:path.map(fromPx)}}
    break}
   case 'Vector3':case 'Vector2':return vectorStatic(cls,m,a);
   case 'Quaternion':{
    if(m==='Euler')return a.length===1?(({x,y,z})=>euler(x,y,n(z)))(vec(a[0])):euler(num(a[0]),num(a[1]),num(a[2]));
    if(m==='AngleAxis')return axisAngle(vec(a[1]),num(a[0]));if(m==='LookRotation')return lookRotation(vec(a[0]),a[1]?vec(a[1]):v3(0,1,0));
    if(m==='Slerp'||m==='Lerp')return slerp(a[0],a[1],clamp(num(a[2]),0,1));if(m==='Angle')return qangle(a[0],a[1]);if(m==='Inverse')return {x:-a[0].x,y:-a[0].y,z:-a[0].z,w:a[0].w};if(m==='Dot')return a[0].x*a[1].x+a[0].y*a[1].y+a[0].z*a[1].z+a[0].w*a[1].w;
    if(m==='FromToRotation'){const f=normalize(vec(a[0])),t=normalize(vec(a[1])),c=cross(f,t),d=dot(f,t);if(d<-.99999){const axis=Math.abs(f.x)<.9?cross(v3(1,0,0),f):cross(v3(0,1,0),f);return axisAngle(axis,180)}return qnorm({x:c.x,y:c.y,z:n(c.z),w:1+d})}
    if(m==='RotateTowards'){const ang=qangle(a[0],a[1]);return ang<1e-6?a[1]:slerp(a[0],a[1],Math.min(1,num(a[2])/ang))}
    break}
   case 'Color':if(m==='Lerp'){const t=clamp(num(a[2]),0,1);const [r,g,b,al]=['r','g','b','a'].map(k=>n(a[0][k],1)+(n(a[1][k],1)-n(a[0][k],1))*t);return color(r,g,b,al)}break;
   case 'Random':{
    if(m==='Range'){const lo=num(a[0]),hi=num(a[1]);
     // Integers: max excluded, as Unity's Random.Range(int, int).
     if(Number.isInteger(lo)&&Number.isInteger(hi)&&!/** @type {any} */(a).floats)return hi<=lo?lo:lo+Math.floor(Math.random()*(hi-lo));return lo+Math.random()*(hi-lo)}
    if(m==='InitState')return null;break}
   case 'Debug':if(m==='Log')return log(a[0]);if(m==='LogWarning')return log(a[0],'warning');if(m==='LogError')return log(a[0],'error');if(['DrawLine','DrawRay','Break'].includes(m))return null;break;
   case 'Input':{
    if(m==='GetKey')return keyHeld(a[0]);if(m==='GetKeyDown')return keyDown(a[0]);if(m==='GetKeyUp')return keyUp(a[0]);
    if(m==='GetAction'||m==='GetActionDown'||m==='GetActionUp'){
     if(a.length!==1||typeof a[0]!=='string')throw Error('Input action attend un nom entre guillemets.');
     const held=inputActionPressed(env.entity,a[0],env.ctx?.keys),before=inputActionPressed(env.entity,a[0],env.ctx?.previousKeys),edge=inputActionPressed(env.entity,a[0],env.ctx?.pressedKeys);
     return m==='GetAction'?held:m==='GetActionDown'?!before&&(held||edge):!held&&(before||edge);
    }
    if(m==='GetAxis'||m==='GetAxisRaw')return axis(String(a[0]));
    if(m==='GetButton')return button(String(a[0]),'held');if(m==='GetButtonDown')return button(String(a[0]),'down');if(m==='GetButtonUp')return button(String(a[0]),'up');
    // Where a mouse button was last pressed (Unity screen pixels, bottom-left origin): with Input.mousePosition, a drag
    // (drag to orient, rectangle selection…). Vector3.zero before any press.
    if(m==='GetMouseButtonDownPosition'){const p=pointerState(),at=p.pressedAt?.get?.(Math.trunc(num(a[0])));return at?v3(n(at.x),n(p.screenHeight)-n(at.y),0):v3()}
    if(m.startsWith('GetMouseButton')){const k={$enum:'KeyCode',value:'Mouse'+Math.trunc(num(a[0]))};return m==='GetMouseButton'?keyHeld(k):m==='GetMouseButtonDown'?keyDown(k):keyUp(k)}
    break}
   case 'Physics':case 'Physics2D':{
    const two=cls==='Physics2D';
    if(m==='HasLineOfSight'||m==='IsInViewCone'){
     const plane=(/** @type {Vec} */v)=>two?v3(v.x,v.y,0):v;
     const origin=plane(vec(a[0])),target=plane(vec(a[1])),direction=sub(target,origin),distance=len(direction);
     if(m==='HasLineOfSight'){
      const mask=typeof a[2]==='number'?a[2]:-1;
      if(distance<1e-9)return true;
      const hit=raycast(origin,direction,distance,two,mask);
      return !hit||hit.distance>=distance-1e-6;
     }
     const forward=plane(vec(a[2])),angle=clamp(num(a[3]),0,360),range=a[4]===undefined?Infinity:Math.max(0,num(a[4]));
     if(distance>range||len(forward)<1e-9)return false;
     return distance<1e-9||dot(normalize(forward),normalize(direction))>=Math.cos(angle*deg/2)-1e-9;
    }
    // Unified Raycast overload parsing (Ray or origin/direction, optional out hit).
    if(m==='Raycast'||m==='Linecast'||m==='RaycastAll'){
     let origin,dir,max,mask,policy,outIndex=-1,i;
     if(isNative(a[0])&&a[0].$native==='Ray'){
      if(two||m==='Linecast')throw Error('Ray : surcharge 3D Raycast ou RaycastAll attendue.');
      origin=vec(a[0].origin);dir=vec(a[0].direction);i=1;
     }else{origin=vec(a[0]);dir=m==='Linecast'?sub(vec(a[1]),origin):vec(a[1]);i=2}
     if(m!=='RaycastAll'&&a[i]?.$out){outIndex=i;i++}
     if(two){origin=v3(origin.x,origin.y,0);dir=v3(dir.x,dir.y,0)}
     if(m==='Linecast'){
      max=len(dir);
      // Unity: the mask immediately follows the endpoints and optional out hit.
      // Keep the historical extra-distance slot when both numbers are supplied.
      const legacy=typeof a[i+1]==='number';mask=legacy?a[i+1]:a[i];policy=a[i+(legacy?2:1)];
     }else{max=a[i]===undefined||a[i]===Infinity?Infinity:num(a[i]);mask=a[i+1];policy=a[i+2]}
     const limit=Math.min(max,1e6),layerMask=typeof mask==='number'?mask:-1,triggers=queryTriggers(policy,two);
     const native=(/** @type {any} */hit)=>two?{$native:'RaycastHit2D',hit:true,point:v2(hit.point.x,hit.point.y),normal:v2(hit.normal.x,hit.normal.y),distance:hit.distance,fraction:Number.isFinite(max)&&max>0?hit.distance/max:0,otherId:hit.o.id}:{$native:'RaycastHit',point:hit.point,normal:hit.normal,distance:hit.distance,otherId:hit.o.id};
     if(m==='RaycastAll'){
      const all=/** @type {any[]} */([]);
      rayBoxes(origin,dir,limit,two,layerMask,{all,triggers});
      return {$array:two?'RaycastHit2D':'RaycastHit',items:all.map(native)};
     }
     const hit=raycast(origin,dir,limit,two,layerMask,triggers);
     const result=hit?native(hit):two?{$native:'RaycastHit2D',hit:false,point:v2(),normal:v2(),distance:0,fraction:0,otherId:0}:{$native:'RaycastHit',point:v3(),normal:v3(),distance:0,otherId:0};
     if(outIndex>=0&&outs?.[outIndex])outs[outIndex].value=result;
     return two?result:!!hit;
    }
    // SphereCast / CircleCast: the ray against the colliders grown by the radius (box approximation).
    if(m==='SphereCast'||m==='CircleCast'){
     let origin,radius,dir,outIndex=-1,i;
     if(isNative(a[0])&&a[0].$native==='Ray'){origin=a[0].origin;dir=a[0].direction;radius=num(a[1]);i=2}else{origin=vec(a[0]);radius=num(a[1]);dir=vec(a[2]);i=3}
     if(a[i]?.$out){outIndex=i;i++}const max=a[i]===undefined?Infinity:num(a[i]),mask=typeof a[i+1]==='number'?a[i+1]:-1;
     const hit=rayBoxes(two?v3(origin.x,origin.y,0):origin,two?v3(dir.x,dir.y,0):dir,Math.min(max,1e6),two,mask,{inflate:Math.max(0,radius),triggers:queryTriggers(a[i+2],two)});
     if(two){const r=hit?{$native:'RaycastHit2D',hit:true,point:v2(hit.point.x-hit.normal.x*radius,hit.point.y-hit.normal.y*radius),normal:v2(hit.normal.x,hit.normal.y),distance:hit.distance,fraction:Number.isFinite(max)?hit.distance/max:0,otherId:hit.o.id}:{$native:'RaycastHit2D',hit:false,point:v2(),normal:v2(),distance:0,fraction:0};if(outIndex>=0&&outs?.[outIndex])outs[outIndex].value=r;return r}
     if(outIndex>=0&&outs?.[outIndex])outs[outIndex].value=hit?{$native:'RaycastHit',point:sub(hit.point,scale(hit.normal,radius)),normal:hit.normal,distance:hit.distance,otherId:hit.o.id}:{$native:'RaycastHit',point:v3(),normal:v3(),distance:0,otherId:0};
     return !!hit}
    // Swept volumes on the real collider shapes (physics-queries.js), Unity signatures:
    //   Physics.CapsuleCast(p1, p2, radius, direction, out hit, maxDistance, layerMask)   (and …All without out)
    //   Physics.SphereCastAll(origin, radius, direction, maxDistance, layerMask)
    //   Physics.BoxCast(center, halfExtents, direction, out hit, orientation, maxDistance, layerMask)
    //   Physics2D.CircleCastAll(origin, radius, direction, distance, layerMask)
    //   Physics2D.BoxCast(origin, size, angle, direction, distance, layerMask)
    //   Physics2D.CapsuleCast(origin, size, capsuleDirection, angle, direction, distance, layerMask)
    // The hit point is on the collider, the normal is its surface normal (ground, wall, ledge, slope).
    if(m==='CapsuleCast'||m==='CapsuleCastAll'||m==='SphereCastAll'||m==='CircleCastAll'||m==='BoxCast'||(two&&m==='CapsuleCast')){
     let /** @type {any[]} */centres=[],radius=0,dir,i,outIndex=-1,/** @type {any} */boxShape=null;
     if(m==='SphereCastAll'||m==='CircleCastAll'){const o=vec(a[0]);radius=Math.max(0,num(a[1]));dir=vec(a[2]);centres=[two?v3(o.x,o.y,0):o];i=3}
     else if(m==='BoxCast'&&two){const o=vec(a[0]),s=vec(a[1]);dir=vec(a[3]);boxShape={centre:v3(o.x,o.y,0),half:v3(Math.abs(s.x)/2,Math.abs(s.y)/2,0),q:{x:0,y:0,z:Math.sin(num(a[2])*deg/2),w:Math.cos(num(a[2])*deg/2)}};centres=[];radius=0;i=4}
     else if(m==='BoxCast'){const c=vec(a[0]),h=vec(a[1]);dir=vec(a[2]);i=3;if(a[i]?.$out){outIndex=i;i++}const rot=a[i]&&typeof a[i]==='object'&&'w' in a[i]?a[i]:null;if(rot||a[i]===null)i++;boxShape={centre:c,half:v3(Math.abs(h.x),Math.abs(h.y),Math.abs(h.z)),q:rot?{x:n(rot.x),y:n(rot.y),z:n(rot.z),w:n(rot.w,1)}:undefined};centres=[];radius=0}
     else if(two){const o=vec(a[0]),s=vec(a[1]),horizontal=isEnum(a[2])?String(a[2].value)==='Horizontal':String(a[2])==='Horizontal';dir=vec(a[4]);radius=(horizontal?s.y:s.x)/2;const half=Math.max(0,(horizontal?s.x:s.y)/2-radius);
      // The capsule's axis, turned by the angle argument (degrees) around its origin.
      const angle=num(a[3])*deg,ax=horizontal?Math.cos(angle):-Math.sin(angle),ay=horizontal?Math.sin(angle):Math.cos(angle);
      centres=capsuleSpheres(v3(o.x-ax*half,o.y-ay*half,0),v3(o.x+ax*half,o.y+ay*half,0),radius);i=5}
     else{centres=capsuleSpheres(vec(a[0]),vec(a[1]),Math.max(1e-3,num(a[2])));radius=Math.max(0,num(a[2]));dir=vec(a[3]);i=4}
     if(m==='CapsuleCast'&&!two&&a[i]?.$out){outIndex=i;i++}
     const max=a[i]===undefined?Infinity:num(a[i]),mask=typeof a[i+1]==='number'?a[i+1]:-1,d=normalize(two?v3(dir.x,dir.y,0):dir);
     const hits=[],triggers=queryTriggers(a[i+2],two);
     for(const o of entities()){
      if(o===self()||!queryColliderAllowed(o,two,triggers)||!layerAllowed(o,mask))continue;
      const targets=two?[roundedBox2d(o,unity())]:queryRoundedBoxes3d(o,triggers),limit=Math.min(max,1e6);
      const hit=targets.reduce((best,target)=>{const candidate=boxShape?castBox(boxShape.centre,boxShape.half,boxShape.q,d,limit,target):castSpheres(centres,radius,d,limit,target);return candidate&&(!best||candidate.distance<best.distance)?candidate:best},/** @type {ReturnType<typeof castRoundedBox>} */(null));
      if(hit)hits.push({o,distance:hit.distance,point:two?v2(hit.point.x,hit.point.y):v3(hit.point.x,hit.point.y,hit.point.z),normal:two?v2(hit.normal.x,hit.normal.y):v3(hit.normal.x,hit.normal.y,hit.normal.z)});
     }
     hits.sort((p,q)=>p.distance-q.distance);
     const native=(/** @type {any} */h)=>two?{$native:'RaycastHit2D',hit:true,point:h.point,normal:h.normal,distance:h.distance,fraction:Number.isFinite(max)?h.distance/max:0,otherId:h.o.id}:{$native:'RaycastHit',point:h.point,normal:h.normal,distance:h.distance,otherId:h.o.id};
     if(m.endsWith('All'))return {$array:two?'RaycastHit2D':'RaycastHit',items:hits.map(native)};
     const first=hits[0];
     if(two)return first?native(first):{$native:'RaycastHit2D',hit:false,point:v2(),normal:v2(),distance:0,fraction:0,otherId:0};
     if(outIndex>=0&&outs?.[outIndex])outs[outIndex].value=first?native(first):{$native:'RaycastHit',point:v3(),normal:v3(),distance:0,otherId:0};
     return !!first}
    if(m==='OverlapCapsule'||m==='CheckCapsule'){
     const p1=vec(a[0]),p2=vec(a[1]),r=Math.max(0,num(a[2])),mask=typeof a[3]==='number'?a[3]:undefined,samples=capsuleSpheres(p1,p2,Math.max(1e-3,r));
     const found=entities().filter(o=>queryable(o,false)&&layerAllowed(o,/** @type {number} */(mask))&&queryRoundedBoxes3d(o,true).some(shape=>samples.some(c=>distanceToRoundedBox(c,shape)<=r+1e-9)))
      .map(o=>component(o,'Collider')||{$native:'Collider',id:o.id,name:String(o.name||'')});
     if(m==='CheckCapsule')return found.length>0;return {$array:'Collider',items:found}}
    // Boxes (Physics.OverlapBox / CheckBox, Physics2D.OverlapBoxAll): centre and half extents (3D) or size (2D).
    if((m==='OverlapBox'&&!two)||m==='CheckBox'||m==='OverlapBoxAll'){
     const c=vec(a[0]),e=vec(a[1]),half=two?v3(e.x/2,e.y/2,0):e,mask=typeof a[two?3:3]==='number'?a[3]:undefined;
     const found=entities().filter(o=>queryable(o,two)&&layerAllowed(o,/** @type {number} */(mask))&&(()=>{const b=two?box2(o):box3(o);return b.min.x<=c.x+half.x&&b.max.x>=c.x-half.x&&b.min.y<=c.y+half.y&&b.max.y>=c.y-half.y&&(two||n(b.min.z)<=n(c.z)+n(half.z)&&n(b.max.z)>=n(c.z)-n(half.z))})())
      .map(o=>component(o,two?'Collider2D':'Collider')||{$native:two?'Collider2D':'Collider',id:o.id,name:String(o.name||'')});
     if(m==='CheckBox')return found.length>0;return {$array:two?'Collider2D':'Collider',items:found}}
    if(m==='OverlapSphere'||m==='OverlapCircleAll'||m==='OverlapCircle'||m==='CheckSphere'||m==='OverlapPoint'||m==='OverlapBox'){
     const c=vec(a[0]),r=m==='OverlapPoint'?0:m==='OverlapBox'?len(vec(a[1]))/2:num(a[1]),mask=typeof a[m==='OverlapPoint'?1:2]==='number'?a[m==='OverlapPoint'?1:2]:undefined;
     const found=overlap(c,r,two,mask).map(o=>component(o,two?'Collider2D':'Collider')||{$native:two?'Collider2D':'Collider',id:o.id,name:String(o.name||'')});
     if(m==='CheckSphere')return found.length>0;if(m==='OverlapCircle'||m==='OverlapPoint'||m==='OverlapBox')return found[0]||null;return {$array:two?'Collider2D':'Collider',items:found}}
    break}
   case 'Animator':if(m==='StringToHash')return animatorApi.stringToHash(String(a[0]??''));break;
   case 'LayerMask':{
    if(m==='NameToLayer')return nameToLayer(String(a[0]));
    if(m==='LayerToName'){const i=Math.trunc(num(a[0]));return layerNames()[i]||''}
    if(m==='GetMask'){let bits=0;for(const name of a.flatMap(v=>v&&v.$array?v.items:[v])){const i=nameToLayer(String(name));if(i>=0)bits|=1<<i}return bits>>>0}
    break}
   case 'GameObject':{
    if(m==='Find'){const o=entities().find(e=>e.name===String(a[0])&&!e._sequenceDestroyed&&activeInHierarchy(e));return ref('GameObject',o)}
    if(m==='FindWithTag'||m==='FindGameObjectWithTag')return ref('GameObject',tagGroups().firstByTag.get(String(a[0])));
    if(m==='FindGameObjectsWithTag')return {$array:'GameObject',items:(tagGroups().byTag.get(String(a[0]))||[]).map((/** @type {any} */ e)=>ref('GameObject',e))};
    if(m==='CreatePrimitive'){if(!env.scripts?.createPrimitive)throw Error('CreatePrimitive indisponible ici.');return ref('GameObject',env.scripts.createPrimitive(a[0]))}
    break}
   case 'SceneManager':{
    if(m==='GetActiveScene')return sceneOf();
    if(m==='LoadScene'){
     if(a.length<1||a.length>2)throw Error('SceneManager.LoadScene(scène, mode) : 1 ou 2 arguments.');
     const p=env.ctx?.project,arg=a[0],scenes=p?.scenes||[],target=typeof arg==='number'?scenes[Math.trunc(arg)]:scenes.find((/** @type {any} */s)=>s.name===arg||s.id===arg);if(!target)throw Error('Scène introuvable : '+arg);
     // LoadSceneMode.Single (default) replaces everything; Additive adds the scene to the ones already loaded.
     if(a.length===2&&!(isEnum(a[1])&&a[1].$enum==='LoadSceneMode'))throw Error('LoadSceneMode attendu (Single ou Additive).');
     const additive=a.length===2&&a[1].value==='Additive';
     if(!env.ctx?.requestScene)throw Error('Changement de scène indisponible ici.');env.ctx.requestScene(target.id,additive?{mode:'additive'}:undefined);return null}
    if(m==='GetSceneByName'){const name=String(a[0]),hit=loadedScenes().find(i=>{const sc=sceneValue(i);return sc.name===name||i.sceneId===name});return hit?sceneValue(hit):noScene()}
    if(m==='GetSceneByBuildIndex'){const hit=loadedScenes().find(i=>sceneValue(i).buildIndex===Math.trunc(n(a[0])));return hit?sceneValue(hit):noScene()}
    if(m==='GetSceneAt'){const list=loadedScenes(),i=Math.trunc(n(a[0]));if(!list.length&&i===0)return sceneOf();if(i<0||i>=list.length)throw Error('SceneManager.GetSceneAt : index hors limites (0 à '+Math.max(0,list.length-1)+').');return sceneValue(list[i])}
    if(m==='UnloadSceneAsync'){
     // By Scene, name or build index; effective at the next frame boundary, like LoadScene. The last scene cannot be unloaded.
     const arg=a[0];let hit;
     if(arg&&arg.$native==='Scene')hit=loadedScenes().find(i=>i.key===arg.key);
     else if(typeof arg==='number')hit=loadedScenes().find(i=>sceneValue(i).buildIndex===Math.trunc(arg));
     else hit=loadedScenes().slice().reverse().find(i=>sceneValue(i).name===String(arg)||i.sceneId===String(arg));
     if(!hit)throw Error('SceneManager.UnloadSceneAsync : scène non chargée.');
     if(!env.ctx?.unloadScene)throw Error('Déchargement de scène indisponible ici.');env.ctx.unloadScene(hit.key);return null}
    if(m==='MoveGameObjectToScene'){
     const go=a[0],sc=a[1];if(!go||go.$native!=='GameObject')throw Error('GameObject attendu.');if(!sc||sc.$native!=='Scene')throw Error('Scene attendue.');
     const dest=loadedScenes().find(i=>i.key===sc.key);if(!dest)throw Error('MoveGameObjectToScene : la scène de destination n’est pas chargée.');
     const list=entities(),root=list.find((/** @type {any} */o)=>o.id===go.id);if(!root)throw Error('GameObject introuvable.');
     // The whole hierarchy moves with its root; a child cannot leave its parent's scene.
     if(root.parentId!=null)throw Error('MoveGameObjectToScene : seul un objet racine peut changer de scène.');
     const ids=new Set([root.id]);for(let grew=true;grew;){grew=false;for(const o of list)if(o.parentId!=null&&ids.has(o.parentId)&&!ids.has(o.id)){ids.add(o.id);grew=true}}
     for(const o of list)if(ids.has(o.id))o._sceneKey=dest.key;return null}
    if(m==='SetActiveScene'){const sc=a[0];if(!sc||sc.$native!=='Scene')throw Error('Scene attendue.');const hit=loadedScenes().find(i=>i.key===sc.key);if(!hit)return false;if(hit.active)return true;if(!env.ctx?.setActiveScene)throw Error('Changement de scène active indisponible ici.');return env.ctx.setActiveScene(hit.key)===true}
    break}
   case 'PlayerPrefs':{
    const map=/** @type {Record<string,string>} */({SetInt:'Save.SetInt',GetInt:'Save.GetInt',SetFloat:'Save.SetFloat',GetFloat:'Save.GetFloat',SetString:'Save.SetString',GetString:'Save.GetString',HasKey:'Save.HasKey',DeleteKey:'Save.DeleteKey',DeleteAll:'Save.DeleteAll'});
    if(m==='Save')return null;if(map[m]){const value=prefs(map[m],m.startsWith('Get')&&a.length===1?[a[0],m==='GetString'?'':0]:a);return m==='GetInt'?Math.trunc(n(value)):value}
    break}
   case 'Application':if(m==='Quit'){(env.ctx?.quit||scriptHost.quit)?.();return null}if(m==='OpenURL')throw Error('Application.OpenURL : utilise une offre de lien (composant Link Offer).');break;
  }
  throw Error(name+' n’existe pas.');
 }
 /** Unity's SmoothDamp on one value (critically damped spring). Returns [value, velocity]. */
 function damp(/** @type {number} */current,/** @type {number} */target,/** @type {number} */velocity,/** @type {number} */smoothTime,/** @type {number} */maxSpeed,/** @type {number} */dt){
  const st=Math.max(1e-4,smoothTime),omega=2/st,x=omega*dt,exp=1/(1+x+.48*x*x+.235*x*x*x),maxChange=maxSpeed*st;
  let change=clamp(current-target,-maxChange,maxChange);const goal=current-change,temp=(velocity+omega*change)*dt;
  let v=(velocity-omega*temp)*exp,out=goal+(change+temp)*exp;
  if((target-current>0)===(out>target)){out=target;v=dt>0?(out-target)/dt:0}
  return [out,v];
 }
 const refSlot=(/** @type {any} */slot,/** @type {string} */what)=>{if(!slot||!slot.$out)throw Error(what+' : la vitesse se passe avec ref (ref velocity).');return slot};
 function mathf(/** @type {string} */m,/** @type {any[]} */a){
  const x=()=>num(a[0]),y=()=>num(a[1]),t=()=>num(a[2]);
  switch(m){
   case 'SmoothDamp':case 'SmoothDampAngle':{const slot=refSlot(a[2],'Mathf.'+m),from=x();let to=y();if(m==='SmoothDampAngle'){let d=(to-from)%360;if(d>180)d-=360;if(d<-180)d+=360;to=from+d}
    const [v,vel]=damp(from,to,n(slot.value),num(a[3]),a[4]===undefined?Infinity:num(a[4]),a[5]===undefined?env.clock.delta:num(a[5]));slot.value=vel;return v}
   case 'Sin':return Math.sin(x());case 'Cos':return Math.cos(x());case 'Tan':return Math.tan(x());case 'Asin':return Math.asin(clamp(x(),-1,1));case 'Acos':return Math.acos(clamp(x(),-1,1));case 'Atan':return Math.atan(x());case 'Atan2':return Math.atan2(x(),y());
   case 'Sqrt':return Math.sqrt(Math.max(0,x()));case 'Pow':return Math.pow(x(),y());case 'Exp':return Math.exp(x());case 'Log':return a.length>1?Math.log(x())/Math.log(y()):Math.log(x());case 'Log10':return Math.log10(x());
   case 'Abs':return Math.abs(x());case 'Min':return Math.min(...a.map(v=>num(v)));case 'Max':return Math.max(...a.map(v=>num(v)));case 'Clamp':return clamp(x(),y(),t());case 'Clamp01':return clamp(x(),0,1);
   case 'Lerp':return x()+(y()-x())*clamp(t(),0,1);case 'LerpUnclamped':return x()+(y()-x())*t();case 'InverseLerp':return x()===y()?0:clamp((t()-x())/(y()-x()),0,1);
   case 'MoveTowards':return Math.abs(y()-x())<=t()?y():x()+Math.sign(y()-x())*t();
   case 'DeltaAngle':{let d=(y()-x())%360;if(d>180)d-=360;if(d<-180)d+=360;return d}
   case 'LerpAngle':{let d=(y()-x())%360;if(d>180)d-=360;if(d<-180)d+=360;return x()+d*clamp(t(),0,1)}
   case 'MoveTowardsAngle':{let d=(y()-x())%360;if(d>180)d-=360;if(d<-180)d+=360;return Math.abs(d)<=t()?x()+d:x()+Math.sign(d)*t()}
   case 'Round':{const v=x(),f=Math.floor(v),r=v-f;return r===.5?(f%2===0?f:f+1):Math.round(v)}case 'Floor':return Math.floor(x());case 'Ceil':return Math.ceil(x());
   case 'RoundToInt':return mathf('Round',a);case 'FloorToInt':return Math.floor(x());case 'CeilToInt':return Math.ceil(x());
   case 'Sign':return x()>=0?1:-1;case 'Repeat':return x()-Math.floor(x()/y())*y();case 'PingPong':{const l=y(),r=x()-Math.floor(x()/(l*2))*l*2;return l-Math.abs(r-l)}
   case 'Approximately':return Math.abs(y()-x())<Math.max(1e-6*Math.max(Math.abs(x()),Math.abs(y())),1.12e-44);
   case 'SmoothStep':{const k=clamp((t()-0)/1,0,1),s=k*k*(3-2*k);return x()+(y()-x())*s}
   case 'PerlinNoise':{const hash=(/** @type {number} */i,/** @type {number} */j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)},fx=Math.floor(x()),fy=Math.floor(y()),u=x()-fx,v=y()-fy,sm=(/** @type {number} */k)=>k*k*(3-2*k);
    const a00=hash(fx,fy),a10=hash(fx+1,fy),a01=hash(fx,fy+1),a11=hash(fx+1,fy+1);return (a00+(a10-a00)*sm(u))+((a01+(a11-a01)*sm(u))-(a00+(a10-a00)*sm(u)))*sm(v)}
  }
  throw Error('Mathf.'+m+' n’existe pas.');
 }
 /** @returns {any} */
 function vectorStatic(/** @type {string} */cls,/** @type {string} */m,/** @type {any[]} */a){
  const two=cls==='Vector2',out=(/** @type {Vec} */r)=>two?v2(r.x,r.y):r,A=()=>vec(a[0]),B=()=>vec(a[1]);
  switch(m){
   case 'SmoothDamp':{const slot=refSlot(a[2],cls+'.SmoothDamp'),from=A(),to=B(),vel=slot.value&&isVector(slot.value)?vec(slot.value):v3(0,0,0),st=num(a[3]),maxSpeed=a[4]===undefined?Infinity:num(a[4]),dt=a[5]===undefined?env.clock.delta:num(a[5]);
    // Max Speed limits the length of the change, as Unity's vector version does.
    let goal=to;const change=sub(from,to),maxChange=maxSpeed*Math.max(1e-4,st);if(len(change)>maxChange)goal=sub(from,scale(normalize(change),maxChange));
    const r=/** @type {Record<string,number>} */({}),v=/** @type {Record<string,number>} */({});for(const k of two?['x','y']:['x','y','z']){const [value,velocity]=damp(n(/** @type {any} */(from)[k]),n(/** @type {any} */(goal)[k]),n(/** @type {any} */(vel)[k]),st,Infinity,dt);r[k]=value;v[k]=velocity}
    slot.value=two?v2(v.x,v.y):v3(v.x,v.y,v.z);return two?v2(r.x,r.y):v3(r.x,r.y,r.z)}
   case 'Distance':return len(sub(A(),B()));case 'Dot':return dot(A(),B());case 'Cross':return cross(A(),B());case 'Normalize':return out(normalize(A()));
   case 'Magnitude':return len(A());case 'SqrMagnitude':return dot(A(),A());
   case 'Lerp':return out(add(A(),scale(sub(B(),A()),clamp(num(a[2]),0,1))));case 'LerpUnclamped':return out(add(A(),scale(sub(B(),A()),num(a[2]))));
   case 'Slerp':return out(add(A(),scale(sub(B(),A()),clamp(num(a[2]),0,1))));
   case 'MoveTowards':{const d=sub(B(),A()),l=len(d),s=num(a[2]);return out(l<=s||l<1e-9?B():add(A(),scale(d,s/l)))}
   case 'Angle':{const d=len(A())*len(B());return d<1e-9?0:Math.acos(clamp(dot(A(),B())/d,-1,1))/deg}
   case 'SignedAngle':{const angle=/** @type {number} */(vectorStatic(cls,'Angle',a));if(two)return A().x*B().y-A().y*B().x<0?-angle:angle;return dot(cross(A(),B()),vec(a[2]))<0?-angle:angle}
   case 'ClampMagnitude':{const v=A(),l=len(v),max=num(a[1]);return out(l>max?scale(v,max/l):v)}
   case 'Scale':{const p=A(),q=B();return out(v3(p.x*q.x,p.y*q.y,n(p.z)*n(q.z)))}
   case 'Project':{const v=A(),on=B(),d=dot(on,on);return d<1e-9?v3():scale(on,dot(v,on)/d)}
   case 'ProjectOnPlane':{const v=A(),nn=B(),d=dot(nn,nn);return d<1e-9?v:sub(v,scale(nn,dot(v,nn)/d))}
   case 'Reflect':{const v=A(),nn=normalize(B());return out(sub(v,scale(nn,2*dot(v,nn))))}
   case 'Perpendicular':{const v=A();return v2(-v.y,v.x)}
   case 'Min':return out(v3(Math.min(A().x,B().x),Math.min(A().y,B().y),Math.min(n(A().z),n(B().z))));case 'Max':return out(v3(Math.max(A().x,B().x),Math.max(A().y,B().y),Math.max(n(A().z),n(B().z))));
   case 'RotateTowards':{const from=A(),to=B(),maxRad=num(a[2]),ang=Math.acos(clamp(dot(normalize(from),normalize(to)),-1,1));if(ang<1e-9)return to;const t=Math.min(1,maxRad/ang);return scale(normalize(add(scale(normalize(from),1-t),scale(normalize(to),t))),len(from)+(len(to)-len(from))*t)}
  }
  throw Error(cls+'.'+m+' n’existe pas.');
 }
 /** Instantiate(original[, position, rotation][, parent]) or Instantiate(original, parent). @param {any[]} a */
 function instantiate(a){
  const original=a[0];if(!isNative(original))throw Error('Instantiate attend un GameObject ou un composant à copier.');
  const source=live(original);
  if(!env.scripts?.instantiate)throw Error('Instantiate indisponible ici.');
  let position,rotation,parent=null;
  if(a.length>=3){position=vec(a[1]);rotation=a[2];if(a[3])parent=live(a[3])}
  else if(a.length===2&&isNative(a[1]))parent=live(a[1]);
  const copy=env.scripts.instantiate(source,parent?parent.id:undefined);
  if(position)setWorld(copy,position);else if(parent){/* keeps its offset */}
  if(rotation)setEuler(copy,toEuler(rotation));
  if(original.$native==='GameObject')return ref('GameObject',copy);
  return component(copy,original.$native==='Script'?original.script:original.$native);
 }
 /** Destroy(gameObject[, t]) or Destroy(component[, t]). @param {any[]} a */
 function destroy(a){
  const target=a[0];if(target===null||target===undefined)throw Error('Destroy : référence null.');if(!isNative(target))throw Error('Destroy attend un GameObject ou un composant.');
  const o=byId(target.id);if(!o||o._sequenceDestroyed)return null;
  const delay=a.length>1?num(a[1]):0;
  if(target.$native==='GameObject'){env.scripts?.destroy?.(o,delay);return null}
  if(target.$native==='Script'){env.scripts?.destroyScript?.(o,target.script);return null}
  const key=target.key||componentKeys[target.$native]?.(o,three());
  if(target.$native==='Transform')throw Error('Un Transform ne se détruit pas : détruis son gameObject.');
  if(key&&COLLIDERS_3D.includes(key)){delete o[key];if(!COLLIDERS_3D.some(k=>o[k]))o.collision3d=false;}else if(key&&key!=='audioEnabled'&&key!=='lightType')delete o[key];else if(key==='audioEnabled')delete o.audioEnabled;else if(key==='lightType')o.lightType='none';
  return null;
 }
 return {read,write,get,set,invoke,call,construct,
  /** Unity's implicit bool (destroyed objects are false). @param {any} v */
  truthy:v=>unityTruthy(v,entities()),
  /** A Collision / Collider snapshot for OnCollision… / OnTrigger…. @param {{kind:string,otherId:number,dimension?:string}} event */
  contactArgument(event){
   const other=byId(event.otherId),two=event.dimension!=='3d';
   if(event.kind==='trigger')return other?(component(other,two?'Collider2D':'Collider')||{$native:two?'Collider2D':'Collider',id:other.id,name:String(other.name||'')}):null;
   const mine=self(),relative=(()=>{try{if(two){const a=other?.rigidbody2d?vel2(other):v2(),b=mine.rigidbody2d?vel2(mine):v2();return v2(a.x-b.x,a.y-b.y)}const a=other?.rigidbody3d?vel3(other):v3(),b=mine.rigidbody3d?vel3(mine):v3();return sub(a,b)}catch{return two?v2():v3()}})();
   const pa=worldOf(mine),pb=other?worldOf(other):pa,mid=scale(add(pa,pb),.5),normal=normalize(sub(pa,pb));
   return {$native:two?'Collision2D':'Collision',otherId:event.otherId,selfId:mine.id,relativeVelocity:relative,point:two?v2(mid.x,mid.y):mid,normal:two?v2(normal.x,normal.y):normal};
  },
  refOf:ref,worldOf,setWorld,
  /** A field set in the Inspector to an object id becomes a reference of the field's type. @param {string} type @param {any} value */
  objectField(type,value){if(value===null||value===undefined||value===0)return null;if(isNative(value))return value;
   if(typeof value==='object'){if(typeof value.$prefab!=='string')return null;const asset=env.scripts?.prefab?.(value.$prefab);return asset?type==='GameObject'||type==='Transform'?ref(type,asset):component(asset,type):null}
   if(!Number.isSafeInteger(value))throw Error(type+' : identifiant d’objet attendu.');const o=byId(value);if(!o)return null;return type==='GameObject'||type==='Transform'?ref(type,o):component(o,type)}
 };
}
