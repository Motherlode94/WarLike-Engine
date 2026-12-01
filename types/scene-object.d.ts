/**
 * Shared JSDoc types for the `// @ts-check` engine modules (js/core/*.js).
 * A scene object is an open record: components are optional properties added
 * by many systems (rigidbody2d, collider3d, ai, combat…). The well-known fields
 * are typed; every other component stays reachable through the index signature
 * so that old saves with unknown components keep loading (rule WL-COMPAT-001).
 */
export interface SceneObject {
 id:number;
 name?:string;
 type?:string;
 x:number;
 y:number;
 w?:number;
 h?:number;
 rotation?:number;
 enabled?:boolean;
 visible?:boolean;
 parentId?:number|null;
 assetId?:string;
 [component:string]:any;
}

export interface SceneCamera2D { x:number; y:number; zoom:number }

export interface EditorState {
 entities:SceneObject[];
 selected:number[];
 nextId:number;
 playing:boolean;
 playBackup:any;
 keys:Set<string>;
 keyPresses:Set<string>;
 camera:SceneCamera2D;
 [key:string]:any;
}

/** 2D axis-aligned box used by the physics helpers. */
export interface Box2D { x:number; y:number; w:number; h:number }

export interface Vec3Like { x:number; y:number; z:number }

/** Entry of the 2D/prefab asset catalog (js/assets/catalog.js). */
export interface CatalogAsset { id:string; name:string; width:number; height:number; category?:string; kind?:string; hp?:number; [key:string]:any }
