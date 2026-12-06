// Optional fictional RTS gameplay component; abstract inventory.
using UnityEngine;
public class RTSUnitAmmo : MonoBehaviour {
 [Min(1)] public int capacity = 20;
 public int rounds;
 public bool empty;
 void Start(){ rounds = Mathf.Max(1,capacity); empty = false; }
 public bool Consume(int amount){
  if(amount <= 0 || rounds < amount) return false;
  rounds -= amount;
  empty = rounds == 0;
  return true;
 }
 public int Refill(int amount){
  int added = Mathf.Min(Mathf.Max(0,amount),Mathf.Max(0,capacity-rounds));
  rounds += added;
  empty = rounds == 0;
  return added;
 }
}
