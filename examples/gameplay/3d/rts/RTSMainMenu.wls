using UnityEngine;
using UnityEngine.UI;

// RTSMainMenu.wls
// Menu principal d'Iron Defiance. Le jeu attend derriere tant que le menu est ouvert.
// Echap pendant la partie : rouvre le menu en pause.
public class RTSMainMenu : MonoBehaviour
{
    [Header("Ecrans")]
    public GameObject menuScreen;
    public GameObject controlsScreen;

    [Header("Boutons")]
    public Button playButton;
    public Button restartButton;
    public Button controlsButton;
    public Button backButton;
    public Text playLabel;
    public Text statusText;

    [Header("Jeu")]
    public RTSGameManager gameManager;
    public RTSPointerOrders pointerOrders;
    public RTSUnitSelection unitSelection;
    public RTSBuildingHUD buildingHUD;

    [Header("HUD masque sous le menu")]
    public GameObject topBar;
    public GameObject miniMap;
    public GameObject unitPanel;
    public GameObject ordersPanel;
    public GameObject buildingsBar;

    [Header("Etat")]
    public bool menuOpen = true;
    public bool matchRunning = false;

    void Start()
    {
        playButton.onClick.AddListener(Play);
        restartButton.onClick.AddListener(Restart);
        controlsButton.onClick.AddListener(ShowControls);
        backButton.onClick.AddListener(ShowMenu);
        OpenMenu();
    }

    void Update()
    {
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            if (!menuOpen)
                OpenMenu();
            else if (controlsScreen.activeSelf)
                ShowMenu();
            else if (matchRunning)
                CloseMenu();
        }

        // Le GameManager lance la partie dans son Start : elle reste en pause sous le menu.
        if (menuOpen && gameManager != null)
            gameManager.gamePaused = true;
    }

    // BOUTONS

    public void Play()
    {
        if (!matchRunning && gameManager != null)
            gameManager.StartMatch();

        matchRunning = true;
        CloseMenu();
    }

    public void Restart()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }

    public void ShowControls()
    {
        menuScreen.SetActive(false);
        controlsScreen.SetActive(true);
    }

    public void ShowMenu()
    {
        controlsScreen.SetActive(false);
        menuScreen.SetActive(true);
    }

    // MENU

    public void OpenMenu()
    {
        menuOpen = true;
        Time.timeScale = 0f;

        buildingHUD.Show(null);
        SetGameInterface(false);

        restartButton.gameObject.SetActive(matchRunning);
        playLabel.text = matchRunning ? "REPRENDRE" : "NOUVELLE PARTIE";
        statusText.text = matchRunning ? "PARTIE EN PAUSE" : "SECTEUR CENDRE-01";
        ShowMenu();
    }

    public void CloseMenu()
    {
        menuOpen = false;
        menuScreen.SetActive(false);
        controlsScreen.SetActive(false);
        Time.timeScale = 1f;

        if (gameManager != null)
            gameManager.ResumeMatch();

        SetGameInterface(true);
    }

    // Sous le menu : ni HUD, ni selection, ni ordre. En jeu, seuls
    // les éléments permanents reviennent ; les panneaux contextuels
    // (unité, ordres, bâtiments) sont pilotés par la sélection,
    // jamais forcés visibles ici (HUD allégé).
    private void SetGameInterface(bool value)
    {
        topBar.SetActive(value);
        miniMap.SetActive(value);
        if (!value)
        {
            unitPanel.SetActive(false);
            ordersPanel.SetActive(false);
            buildingsBar.SetActive(false);
        }
        pointerOrders.enabled = value;
        unitSelection.enabled = value;
        buildingHUD.enabled = value;
    }
}
