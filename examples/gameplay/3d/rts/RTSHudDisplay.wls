using UnityEngine;
using UnityEngine.UI;

// RTSHudDisplay.wls
// Affiche les valeurs de RTSCommandHUD, RTSGameManager et de l'unite selectionnee dans le Canvas,
// et contient les actions des boutons qui n'existaient pas dans RTSCommandHUD.
public class RTSHudDisplay : MonoBehaviour
{
    [Header("Managers")]
    public RTSCommandHUD commandHUD;
    public RTSGameManager gameManager;
    public RTSGroupOrders groupOrders;
    public string unitTag = "RTSUnit";

    [Header("Top Bar")]
    public Text resourcesText;
    public Text clockText;
    public Text armyText;

    [Header("Selected Unit")]
    public Text unitTitle;
    public Text unitDetails;
    public Text healthText;
    public Image healthBar;
    public Text fuelText;
    public Image fuelBar;
    public Text squadText;
    public Text messageText;

    [Header("Formation")]
    public float infantrySpacing = 2.5f;
    public float vehicleSpacing = 8f;
    public float spacingFactor = 1f;

    private float timer = 1f;
    private float messageTime = 0f;

    void Update()
    {
        if (messageTime > 0f)
        {
            messageTime -= Time.deltaTime;
            if (messageTime <= 0f)
                messageText.text = "";
        }
        timer += Time.deltaTime;
        if (timer < 0.25f)
            return;
        timer = 0f;
        RefreshTopBar();
        RefreshSelection();
    }

    public void Say(string message)
    {
        messageText.text = message;
        messageTime = 4f;
    }

    private void RefreshTopBar()
    {
        if (gameManager != null)
        {
            resourcesText.text = gameManager.credits + " cr. · " + gameManager.supplies + " mun. · " + gameManager.fuel + " carb.";
            int total = Mathf.FloorToInt(gameManager.matchTime);
            int minutes = Mathf.FloorToInt(total / 60f);
            int seconds = total % 60;
            string pad = seconds < 10 ? "0" : "";
            clockText.text = minutes + ":" + pad + seconds;
        }
        if (commandHUD != null)
        {
            armyText.text = commandHUD.playerUnits + " unités";
            squadText.text = "Escouade : " + commandHUD.activeSquadName + " (" + commandHUD.squadMembers + ")";
        }
    }

    private void RefreshSelection()
    {
        GameObject first = null;
        int count = 0;
        bool vehicles = false;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null || !orders.selected)
                continue;
            count++;
            if (first == null)
                first = unit;
            if (!vehicles && unit.GetComponent<RTSVehicleController>() != null)
                vehicles = true;
        }
        if (groupOrders != null)
            groupOrders.spacing = (vehicles ? vehicleSpacing : infantrySpacing) * spacingFactor;
        if (first == null)
        {
            unitTitle.text = "Aucune unite selectionnee";
            unitDetails.text = "Clique sur une unite, puis clic droit sur le sol.";
            healthText.text = "";
            fuelText.text = "";
            healthBar.fillAmount = 0f;
            fuelBar.fillAmount = 0f;
            return;
        }
        RTSUnitOrders firstOrders = first.GetComponent<RTSUnitOrders>();
        RTSUnitHealth health = first.GetComponent<RTSUnitHealth>();
        RTSUnitStance stance = first.GetComponent<RTSUnitStance>();
        RTSVehicleController vehicle = first.GetComponent<RTSVehicleController>();
        RTSVehicleTransport carrier = first.GetComponent<RTSVehicleTransport>();
        unitTitle.text = count > 1 ? first.name + "  +" + (count - 1) : first.name;
        string details = "Ordre : " + firstOrders.currentOrder;
        if (stance != null)
            details += "    Posture : " + stance.stanceName;
        if (carrier != null)
            details += "    A bord : " + carrier.passengerCount + "/" + carrier.maxPassengers;
        unitDetails.text = details;
        if (health != null)
        {
            healthBar.fillAmount = health.GetHealthRatio();
            healthText.text = "Vie " + Mathf.RoundToInt(health.currentHealth) + "/" + Mathf.RoundToInt(health.maxHealth);
        }
        if (vehicle != null)
        {
            fuelBar.fillAmount = vehicle.fuelPercent / 100f;
            fuelText.text = "Carburant " + Mathf.RoundToInt(vehicle.fuelPercent) + " %";
        }
        else
        {
            fuelBar.fillAmount = 0f;
            fuelText.text = "";
        }
    }

    // BUTTONS

    // 0 = agressif, 1 = defensif, 2 = passif, 3 = tenir, 5 = embuscade (numeros de RTSUnitStance)
    public void SetStance(int value)
    {
        int count = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null || !orders.selected)
                continue;
            count++;
            if (value == 0) orders.SetAggressive();
            else if (value == 1) orders.SetDefensive();
            else if (value == 2) orders.SetPassive();
            else if (value == 3) orders.SetHoldPosition();
            else if (value == 5) orders.SetAmbush();
        }
        Say(count == 0 ? "Selectionne d'abord une unite" : "Posture appliquee a " + count + " unite(s)");
        timer = 1f;
    }

    // 0 = colonne, 1 = ligne, 2 = bloc
    public void SetFormation(int value)
    {
        if (value == 0) commandHUD.FormationColumn();
        else if (value == 1) commandHUD.FormationLine();
        else commandHUD.FormationBlock();
        if (groupOrders != null)
            groupOrders.columns = commandHUD.squadManager.formationColumns;
        Say(value == 0 ? "Formation : colonne" : value == 1 ? "Formation : ligne" : "Formation : bloc");
    }

    // 0 = serre, 1 = normal, 2 = large
    public void SetSpacing(int value)
    {
        if (value == 0) { commandHUD.FormationCompact(); spacingFactor = 0.8f; }
        else if (value == 1) { commandHUD.FormationNormal(); spacingFactor = 1f; }
        else { commandHUD.FormationSpread(); spacingFactor = 1.8f; }
        timer = 1f;
        Say(value == 0 ? "Ecart serre" : value == 1 ? "Ecart normal" : "Ecart large");
    }

    public void BoardSelected()
    {
        int before = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSTransportControl control = unit.GetComponent<RTSTransportControl>();
            if (control == null)
                continue;
            control.CallSelectedInfantry();
            before += control.waitingUnits;
        }
        Say(before == 0 ? "Selectionne des soldats a embarquer" : before + " soldat(s) vont embarquer");
    }

    public void UnloadSelected()
    {
        int count = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSTransportControl control = unit.GetComponent<RTSTransportControl>();
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (control == null || orders == null || !orders.selected)
                continue;
            count++;
            control.Unload();
        }
        Say(count == 0 ? "Selectionne un transport" : "Ordre de debarquement");
    }

    public void Duplicate(int amount)
    {
        if (amount == 1) commandHUD.DuplicateOne();
        else if (amount == 5) commandHUD.DuplicateFive();
        else if (amount == 10) commandHUD.DuplicateTen();
        else commandHUD.DuplicateTwenty();
        Say(commandHUD.lastDuplicatedUnits == 0 ? "Selectionne un soldat a renforcer" : "Renforts : +" + commandHUD.lastDuplicatedUnits);
    }
}
