using UnityEngine;
public class RTSReserveCard : MonoBehaviour {
 public GameObject commandPoints;
 public GameObject reserveUnit;
 [Min(0)] public int cost = 100;
 public bool deployed;
 public bool RequestDeployment(){
  if(deployed || commandPoints == null || reserveUnit == null) return false;
  RTSCommandPoints economy = commandPoints.GetComponent<RTSCommandPoints>();
  if(economy == null || !economy.Spend(cost)) return false;
  reserveUnit.SetActive(true);
  deployed = true;
  return true;
 }
}