# AUTH.03a — Isolation des sessions Engine

Contrat lu sur WarLike Server : `lib/engine-pairing.ts` (code à usage unique de 120 s, jeton de 8 h), routes Engine authorize/exchange/me/revoke/projects. Aucun endpoint de renouvellement n'est actuellement exposé. La reconnexion reste une association PKCE explicite sur le Server (qui peut déjà avoir une session), sans copier ni prolonger le jeton Engine, sans partage de cookie entre origines.

Correctifs : invalidation des réponses tardives lors d'une notification inter-onglets, re-vérification après une opération déjà en cours, fermeture locale possible même si la dernière vérification a échoué. Les requêtes déjà transmises ne peuvent pas être annulées rétroactivement ; le serveur contrôle le compte associé au jeton. Les projets locaux restent intacts. Aucun jeton ni donnée de projet ne transite dans BroadcastChannel.

Validation prévue : simulation de changements de compte et de réponses tardives, refus des accès sans cookie ou sans preuve de compte, refus des écritures cross-origin, maintien des tests de PKCE. Tests non exécutés localement. Certification navigateur réel, expiration réelle, renouvellement sécurisé, déconnexion globale multi-applications et SSO automatique restent à traiter avec WarLike Server. Ne pas déclarer la certification complète tant que ces points ne sont pas validés.
