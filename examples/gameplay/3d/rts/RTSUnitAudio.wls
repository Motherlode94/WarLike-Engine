// RTSUnitAudio — sons de combat et voix d'unité.
//
// À attacher à l'unité, à côté d'une Audio Source de scène
// (visible/modifiable avant Play : Spatial Blend 3D, Min
// Distance, Range, groupe Audio Mixer). Le script ne crée
// aucun émetteur au Play : il déclenche PlayOneShot sur
// l'Audio Source de l'entité, donc spatialisation, mixer et
// volume maître restent ceux du moteur.
//
// Clips : noms du catalogue existant par défaut (procéduraux
// shot / explosion / hurt / impact). Remplacer dans
// l'Inspector par n'importe quel clip du catalogue ou importé
// (voix enregistrées comprises) sans toucher au code : pour un
// clip importé sur l'Audio Source de l'unité, écrire « imported »
// ou le nom du fichier importé (ex. voiceOrderClip = ordre.wav),
// PlayOneShot route alors vers le buffer importé de l'entité.
// Aucune voix n'existe encore au catalogue : les voix par
// défaut sont des bips procéduraux signalés, à remplacer par
// de vraies voix quand elles seront enregistrées.
//
// Déclenchement : méthodes publiques appelées par le combat,
// les ordres et le moral (deux factions, mêmes règles), ou
// Notify* depuis les scripts santé/moral existants.
// Polyphonie et volumes bornés par catégorie, anti-rafale
// par intervalle minimal et fenêtre de voix.
using UnityEngine;

public class RTSUnitAudio : MonoBehaviour
{
    [Header("Weapon")]
    public string weaponType = "rifle";
    public string shotClip = "shot";
    public string heavyShotClip = "shot";
    public string explosionClip = "explosion";
    public string impactClip = "impact";
    [Range(0f, 1f)] public float shotVolume = 0.8f;
    [Range(0f, 1f)] public float explosionVolume = 1f;
    public float minShotInterval = 0.05f;
    public int maxShotsPerSecond = 12;

    [Header("Voices (clips configurables)")]
    public string voiceOrderClip = "switch";
    public string voiceContactClip = "click";
    public string voiceHurtClip = "hurt";
    public string voicePanicClip = "hurt";
    public string voiceDownClip = "hurt";
    [Range(0f, 1f)] public float voiceVolume = 0.9f;
    public float voiceCooldown = 2.5f;
    [Tooltip("Durée minimale de fermeture de la porte voix si la durée du clip est inconnue (s).")]
    [Min(0f)] public float voiceMinDuration = 1.2f;
    public bool voicesEnabled = true;

    [Header("State (published)")]
    public int shotsPlayed = 0;
    public int explosionsPlayed = 0;
    public int voicesPlayed = 0;
    public int suppressedCount = 0;
    public string lastClip = "";
    public string lastVoice = "";
    public float lastVoiceDuration = 0f;
    public float voiceGateSeconds = 0f;

    private AudioSource source;
    private float shotTimer = 0f;
    private float shotWindow = 0f;
    private int shotsInWindow = 0;
    private float voiceTimer = 0f;

    void Start()
    {
        source = GetComponent<AudioSource>();
    }

    private AudioSource Source()
    {
        if (source == null)
            source = GetComponent<AudioSource>();
        return source;
    }

    private bool Play(string clip, float volume)
    {
        AudioSource a = Source();
        if (a == null || clip == null || clip == "")
        {
            suppressedCount++;
            return false;
        }
        float v = Mathf.Clamp01(volume);
        if (v <= 0f)
        {
            suppressedCount++;
            return false;
        }
        a.PlayOneShot(clip, v);
        lastClip = clip;
        return true;
    }

    // Tir de l'arme portée : clip selon le type d'arme
    // (lourd = mitrailleuse/antichar/MANPADS/grenadier),
    // borné en rafale pour ne pas saturer la polyphonie.
    public bool PlayShot()
    {
        if (shotTimer > 0f || shotsInWindow >= maxShotsPerSecond)
        {
            suppressedCount++;
            return false;
        }
        bool heavy = weaponType == "machinegun"
            || weaponType == "antitank" || weaponType == "manpads"
            || weaponType == "grenadier" || weaponType == "sniper";
        string clip = heavy ? heavyShotClip : shotClip;
        if (!Play(clip, shotVolume))
            return false;
        shotTimer = Mathf.Max(0f, minShotInterval);
        shotsInWindow++;
        shotsPlayed++;
        return true;
    }

    public bool PlayExplosion()
    {
        if (!Play(explosionClip, explosionVolume))
            return false;
        explosionsPlayed++;
        return true;
    }

    public bool PlayImpact()
    {
        return Play(impactClip, shotVolume * 0.6f);
    }

    // Voix d'unité : une à la fois par soldat. La porte reste
    // fermée jusqu'à la fin de lecture : max(cooldown, durée
    // connue du clip via ClipDuration, voiceMinDuration si la
    // durée est inconnue) — un cooldown court ne laisse plus
    // deux PlayOneShot se superposer.
    public bool PlayVoice(string kind)
    {
        if (!voicesEnabled || voiceTimer > 0f)
        {
            suppressedCount++;
            return false;
        }
        string clip = voiceOrderClip;
        if (kind == "contact")
            clip = voiceContactClip;
        else if (kind == "hurt")
            clip = voiceHurtClip;
        else if (kind == "panic")
            clip = voicePanicClip;
        else if (kind == "down")
            clip = voiceDownClip;
        AudioSource a = Source();
        float known = (a != null) ? a.ClipDuration(clip) : 0f;
        if (!Play(clip, voiceVolume))
            return false;
        lastVoiceDuration = known;
        voiceGateSeconds = Mathf.Max(0f, voiceCooldown);
        voiceGateSeconds = Mathf.Max(voiceGateSeconds, known);
        voiceGateSeconds = Mathf.Max(voiceGateSeconds,
            Mathf.Max(0f, voiceMinDuration));
        voiceTimer = voiceGateSeconds;
        voicesPlayed++;
        lastVoice = kind;
        return true;
    }

    // Branchements événements (combat / ordres / moral).
    public void NotifyOrder() { PlayVoice("order"); }
    public void NotifyContact() { PlayVoice("contact"); }
    public void NotifyHurt() { PlayVoice("hurt"); }
    public void NotifyPanic() { PlayVoice("panic"); }
    public void NotifyDown() { PlayVoice("down"); }
    public void NotifyFired() { PlayShot(); }
    public void NotifyExplosion() { PlayExplosion(); }

    void Update()
    {
        float dt = Time.deltaTime;
        if (shotTimer > 0f)
            shotTimer -= dt;
        if (voiceTimer > 0f)
            voiceTimer -= dt;
        shotWindow += dt;
        if (shotWindow >= 1f)
        {
            shotWindow = 0f;
            shotsInWindow = 0;
        }
    }
}
