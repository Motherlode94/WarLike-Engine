// Optional example (RPG / adventure, 2D or 3D): talk to a character with a key when close; each press shows
// the next line in a UI Text, then the dialogue closes. Lines are written in the Inspector, separated by « | ».
using UnityEngine;
using UnityEngine.UI;
public class DialogueNPC : MonoBehaviour {
 public string speaker = "Garde";
 [TextArea] public string lines = "Halte !|Le pont est fermé la nuit.|Reviens au lever du jour.";
 public GameObject textObject;
 public KeyCode talkKey = KeyCode.E;
 [Min(0)] public float talkDistance = 2.5f;
 private GameObject player;
 private int line = -1;
 private string[] parts;
 void Start(){ player = GameObject.FindWithTag("Player"); parts = lines.Split('|'); if(textObject != null) textObject.SetActive(false); }
 void Update(){
  if(player == null || textObject == null) return;
  bool near = Vector3.Distance(transform.position,player.transform.position) <= talkDistance;
  if(!near && line >= 0){ line = -1; textObject.SetActive(false); return; }
  if(!near || !Input.GetKeyDown(talkKey)) return;
  line = line + 1;
  if(line >= parts.Length){ line = -1; textObject.SetActive(false); return; }
  textObject.SetActive(true);
  Text label = textObject.GetComponent<Text>();
  if(label != null) label.text = speaker + " : " + parts[line];
 }
}
