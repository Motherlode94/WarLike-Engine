// RTSMissionController — conclut une mission RTS et publie son objectif.
//
// Script de jeu réutilisable (le gameplay vit dans les scripts du projet,
// pas dans le moteur). À attacher à un manager de la scène, à côté de
// RTSMatchObjectives (secteurs capturés + limite de temps) ; les zones
// sont des entités statiques de la scène portant RTSObjectiveZone et le
// tag objectiveTag. Ce contrôleur ne crée rien au Play : il lit l'état,
// publie le texte d'objectif dans la variable globale lue par le HUD
// (liaison variable, comme selectedId/ammo), émet les alertes et active
// l'écran de fin statique déjà présent dans la scène.
//
// Victoire : secteurs requis capturés (RTSMatchObjectives.won) ou camp
// ennemi éliminé. Défaite : limite de temps écoulée
// (RTSMatchObjectives.lost) ou camp joueur éliminé. Les camps sont lus
// par tag (friendlyTag / enemyTag) et l'état vivant sur RTSUnitHealth :
// aucun tag ni aucune valeur de scène n'est codé en dur, tout est
// réglable dans l'Inspector.
using UnityEngine;

public class RTSMissionController : MonoBehaviour
{
    [Header("Objectif")]
    [Tooltip("Texte d'objectif affiché dans le HUD.")]
    public string objectiveLabel = "Capturer la zone";
    [Tooltip("Variable globale lue par l'affichage d'objectif du HUD.")]
    public string objectiveKey = "missionObjective";
    [Tooltip("Tag des zones d'objectif (RTSObjectiveZone).")]
    public string objectiveTag = "Objective";
    [Tooltip("Tag des unités du camp joueur.")]
    public string friendlyTag = "PlayerUnit";
    [Tooltip("Tag des unités du camp ennemi.")]
    public string enemyTag = "EnemyUnit";

    [Header("Références (scène)")]
    [Tooltip("Manager de partie à conclure (optionnel).")]
    public RTSGameManager gameManager;
    [Tooltip("Écran de victoire statique de la scène (optionnel).")]
    public GameObject victoryScreen;
    [Tooltip("Écran de défaite statique de la scène (optionnel).")]
    public GameObject defeatScreen;

    [Header("État (lecture)")]
    public int friendlyAlive = 0;
    public int enemyAlive = 0;
    public int capturedSectors = 0;
    public int requiredSectors = 1;
    public float elapsed = 0f;
    public bool finished = false;
    public bool won = false;
    public bool lost = false;

    private RTSMatchObjectives matchObjectives;
    private int friendlyInitial = 0;
    private int enemyInitial = 0;

    void Start()
    {
        matchObjectives = GetComponent<RTSMatchObjectives>();
        if (matchObjectives != null)
            requiredSectors = matchObjectives.requiredSectors;
        friendlyInitial = CountAlive(friendlyTag);
        enemyInitial = CountAlive(enemyTag);
        friendlyAlive = friendlyInitial;
        enemyAlive = enemyInitial;
        Publish();
        Hud.Alert(objectiveLabel);
    }

    void Update()
    {
        if (finished)
            return;
        elapsed += Time.deltaTime;
        friendlyAlive = CountAlive(friendlyTag);
        enemyAlive = CountAlive(enemyTag);
        capturedSectors = CountCaptured();
        if (matchObjectives != null)
        {
            requiredSectors = matchObjectives.requiredSectors;
            capturedSectors = matchObjectives.capturedSectors;
            if (matchObjectives.won)
            {
                Finish(true);
                return;
            }
            if (matchObjectives.lost)
            {
                Finish(false);
                return;
            }
        }
        if (enemyInitial > 0 && enemyAlive == 0)
        {
            Finish(true);
            return;
        }
        if (friendlyInitial > 0 && friendlyAlive == 0)
        {
            Finish(false);
            return;
        }
        Publish();
    }

    private int CountAlive(string group)
    {
        int count = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(group);
        foreach (GameObject unit in units)
        {
            RTSUnitHealth health = unit.GetComponent<RTSUnitHealth>();
            RTSUnitIdentity identity = unit.GetComponent<RTSUnitIdentity>();
            if (health != null && !health.IsAlive())
                continue;
            if (identity != null && !identity.alive)
                continue;
            count++;
        }
        return count;
    }

    private int CountCaptured()
    {
        int count = 0;
        GameObject[] zones = GameObject.FindGameObjectsWithTag(objectiveTag);
        foreach (GameObject zoneObject in zones)
        {
            RTSObjectiveZone zone = zoneObject.GetComponent<RTSObjectiveZone>();
            if (zone != null && zone.captured)
                count++;
        }
        return count;
    }

    private void Publish()
    {
        Set(objectiveKey, objectiveLabel + " (" + capturedSectors + "/" + requiredSectors + ")");
        Set("missionState", finished ? (won ? "won" : "lost") : "playing");
    }

    private void Finish(bool victory)
    {
        finished = true;
        won = victory;
        lost = !victory;
        Set(objectiveKey, victory ? "VICTOIRE — " + objectiveLabel : "DÉFAITE — " + objectiveLabel);
        Set("missionState", victory ? "won" : "lost");
        Hud.Alert(victory ? "Victoire !" : "Défaite");
        if (victoryScreen != null)
            victoryScreen.SetActive(victory);
        if (defeatScreen != null)
            defeatScreen.SetActive(!victory);
        if (gameManager != null && !gameManager.gameOver)
        {
            if (victory)
                gameManager.WinMatch();
            else
                gameManager.LoseMatch();
        }
    }
}
