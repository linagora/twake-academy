# Séance laptop et mobile

Captures que le studio ne peut pas faire sur le VPS : Thunderbird sur le Mac de Michel, Outlook classique dans Windows 11 (Parallels), le simulateur iOS de Xcode et le Pixel de Michel. Je pilote le Mac par VNC et le Pixel par ADB, à travers un tunnel SSH ouvert depuis le Mac vers athena. Michel reste devant son écran : il tape lui-même ses mots de passe et peut reprendre la main à tout moment.

Pages servies : les guides `synchroniser-outlook`, `synchroniser-thunderbird`, `synchroniser-android`, `synchroniser-iphone`, et la page `modules/chat/chat-sur-mobile`, en FR et en EN. À confirmer selon les rapports des agents : Twake Desktop (`modules/drive`, synchroniser sur l'ordinateur) et OnlyOffice Desktop sur le Mac.

Durée estimée : 2 h 30, divisible en deux séances (ordinateur, puis mobile).

## État vérifié le 2026-11-28 (tunnel d'essai)

- SSH vers le Mac : fonctionne (macOS 27.2.1, utilisateur `mmaudet`, alias de clé d'hôte `mac-michel`).
- ADB à travers le tunnel : fonctionne. Le Mac a adb 37.0.1, athena 37.0.3 : même protocole (1.0.41), compatibles. Le téléphone est un **Pixel 10 Pro Fold** (Android 17) : captures sur l'écran extérieur, téléphone plié (1080 × 2364, recadré en 1080 × 2140 comme les aperçus mobiles de Mail et Drive).
- Xcode 27.2 installé (simulateur : voir plus bas).
- Parallels Desktop 27.1, `prlctl` présent.
- Thunderbird 160.0 installé.
- Le Mac a deux écrans (Retina 3024 × 1964 et un écran externe vertical 1080 × 1920) : ouvrir les logiciels sur l'écran intégré.
- **VNC** : le Partage d'écran de macOS 27 ne propose que les authentifications Apple (types 30, 33, 35, 36), pas le mot de passe VNC (type 2), alors que le fichier de mot de passe existe. Soit la case « Les utilisateurs VNC peuvent contrôler l'écran avec un mot de passe » n'est pas cochée, soit macOS 27 ne l'offre plus. `vncdo-mac` (dans `~/.local/bin`) force le type 2 dès que le Mac le propose (vncdotool choisirait sinon le type 30, qui demande le mot de passe du compte macOS : à refuser).
- **Pilotage par SSH, sans VNC** : `screencapture -x -D 1` donne une capture native de l'écran intégré (3024 × 1964) ; `prlctl capture "Windows 11" --file …` celle de la VM (3024 × 1700) ; `cliclick` 5.1 est installé (`/opt/homebrew/bin/cliclick`) pour la souris et le clavier. Souris et clavier par SSH demandent l'autorisation « Accessibilité » pour `sshd-keygen-wrapper` (Réglages Système › Confidentialité et sécurité), le temps de la séance.
- **Pilotage par SSH validé le 2026-11-28** : Michel a autorisé `/usr/libexec/sshd-keygen-wrapper` dans « Accessibilité » et dans « Enregistrement de l'écran et de l'audio système ». Ouvrir ces panneaux depuis athena : `open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"` (ou `?Privacy_ScreenCapture`). Test sur la Calculette : `cliclick t:12+30 kp:enter` a affiché 42, `cliclick c:x,y` sur la touche 7 a affiché 7, et `screencapture -x -R x,y,l,h` capture la seule fenêtre, avec son contenu. Positions des fenêtres et des boutons (en points, comme cliclick et screencapture) par System Events : `osascript -e 'tell application "System Events" to tell (first process whose bundle identifier is "<id>") to get {position, size} of window 1'`. La saisie `cliclick t:` ne dépend pas du clavier AZERTY.
- **VM à utiliser** : « Windows 11 » (lancée), Outlook classique présent (`C:\Program Files\Microsoft Office\root\Office16\OUTLOOK.EXE`). Commandes dans la VM : `prlctl exec "Windows 11" --current-user cmd /c …`.
- **Simulateur iOS 27.2** installé le 2026-11-28 (`xcodebuild -downloadPlatform iOS`, 8,32 Go). Deux iPhone 18 Pro créés et configurés sans ouvrir Simulator (premier démarrage fait, langue et région, apparence claire) :
  - « Twake Academy FR » `FF4DAC78-0FCF-4029-B99F-F56E3BE45520` (fr-FR, fr_FR) ;
  - « Twake Academy EN » `A661B344-BF62-417F-BD63-58DF7368860C` (en-US, en_US).

  La barre d'état ne survit pas à un redémarrage : la fixer au début de la séance, iPhone démarré.
  ```bash
  xcrun simctl boot <UDID> && open -a Simulator
  xcrun simctl status_bar <UDID> override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100 --operatorName ''
  xcrun simctl io <UDID> screenshot capture.png
  ```

## 1. À préparer avant (Michel)

### Mac

- **Partage d'écran par VNC** : Réglages Système › Général › Partage › Partage d'écran › (i) › activer « Les utilisateurs VNC peuvent contrôler l'écran avec un mot de passe ». Mot de passe propre à la séance, désactivé à la fin.
- **Session à distance (SSH)**, accord de Michel du 2026-11-28 pour la durée de la séance : Réglages Système › Général › Partage › Session à distance, accès limité à son utilisateur, sans « accès complet au disque pour les utilisateurs distants ». Avec SSH, je fais les captures du simulateur iOS (`xcrun simctl io … screenshot`) et de la machine virtuelle (`prlctl capture`) à leur pleine résolution, au lieu de les prendre à travers l'image VNC. Connexion par une clé propre à la séance (`~/.ssh/twake-academy-mac` sur athena), acceptée seulement à travers le tunnel (`from="127.0.0.1,::1"`), ajoutée par Michel à son `authorized_keys` le 2026-11-28 :
  ```bash
  echo 'from="127.0.0.1,::1",no-agent-forwarding,no-X11-forwarding ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAO+/b+x/VX1GcxWA2jK6RbI7Ye8Flg/EKCr5y58O5If athena-twake-academy-seance' >> ~/.ssh/authorized_keys
  ```
  Une capture d'écran du Mac par SSH (`screencapture`) demande l'autorisation « Enregistrement de l'écran » : macOS l'affiche à l'écran la première fois, Michel l'accorde ou on passe par VNC.
- **Écran propre** : Concentration « Ne pas déranger », Messages, Mail, Slack et le client Twake Chat fermés, rien de personnel sur le bureau. Une résolution fixe pour toute la séance (Réglages Système › Moniteurs, la valeur par défaut).
- **ADB à jour** : `brew install --cask android-platform-tools` (ou `brew upgrade`). Sa version doit être celle d'athena (37.0.3) : sinon le client d'athena arrête le serveur ADB du Mac et tente d'en démarrer un autre. Vérifier avec `adb version`.

### Thunderbird (Mac)

- Un **profil neuf « Twake Academy »** (`about:profiles` › Créer un nouveau profil), sans le lancer : le profil habituel n'apparaît jamais à l'écran.
- La langue anglaise téléchargée d'avance : Paramètres › Général › Langue › Choisir les langues alternatives › English (US).

### Windows 11 (Parallels)

- **Outlook classique** installé et activé, pas le nouvel Outlook : CalDav Synchronizer ne fonctionne qu'avec le classique.
- Un **profil Outlook neuf « Twake Academy »** : Panneau de configuration › Courrier › Afficher les profils › Ajouter, puis « Demander un profil à utiliser ».
- La **langue d'affichage anglaise d'Office** ajoutée d'avance : Fichier › Options › Langue.
- Windows à jour (pas de redémarrage pendant la séance), notifications coupées, fenêtre de la VM à résolution fixe.
- Facultatif (Parallels Pro ou Business) : le VNC propre à la VM donne des captures à la résolution de Windows, `prlctl set "<VM>" --vnc-mode manual --vnc-port 5905 --vnc-passwd <mot de passe>`.

### Simulateur iOS

- **Xcode** depuis le Mac App Store (environ 15 Go), puis le simulateur iOS (Xcode › Settings › Components). C'est le plus long : la veille.
- Deux iPhone simulés, un par langue (le nom du modèle dépend de la version de Xcode, voir `xcrun simctl list devicetypes`) :
  ```bash
  xcrun simctl create "Academy FR" "iPhone 16"
  xcrun simctl create "Academy EN" "iPhone 16"
  ```
- Limites du simulateur : ni App Store ni Mail. L'application Twake Mail ne s'y installe pas, la page iPhone la décrit sans capture.

### Pixel

- Options pour les développeurs › Débogage USB activé. Brancher au Mac, accepter la clé (« Toujours autoriser ») : `adb devices` doit afficher `device`.
- Ne pas déranger, batterie chargée.

### Mot de passe

À LINAGORA, les logiciels se connectent avec le mot de passe LINAGORA habituel : il n'y a pas de mot de passe applicatif sur l'instance (Michel, 2026-11-28 ; le guide « Créer un mot de passe applicatif » est mis de côté). Michel le tape lui-même dans chaque logiciel ; je ne le vois ni ne le saisis. Comme ce mot de passe reste enregistré dans les profils de test, ils sont tous supprimés à la fin de la séance.

## 2. Ouvrir la séance

Sur le Mac, dans un onglet de Terminal :

```bash
adb start-server
ssh -N -R 5902:localhost:5900 -R 5037:localhost:5037 -R 2222:localhost:22 mmaudet@athena
# avec le VNC de la VM : ajouter -R 5905:localhost:5905
```

Depuis athena, le Mac répond alors en SSH : `ssh -p 2222 -i ~/.ssh/twake-academy-mac mmaudet@localhost`.

Le mot de passe VNC passe par un fichier sur athena, jamais par le chat. Dans sa propre session SSH :

```bash
read -rs p && printf '%s' "$p" > ~/.config/twake-academy-studio/mac-vnc.password && chmod 600 ~/.config/twake-academy-studio/mac-vnc.password; unset p
```

Vérifications sur athena (aucun serveur ADB local ne doit tourner avant le tunnel : `adb kill-server`) :

```bash
vncdo -s localhost::5902 -p "$(cat ~/.config/twake-academy-studio/mac-vnc.password)" capture mac.png
adb devices
```

Outils sur athena : `vncdo` (vncdotool 1.4.2, environnement `~/.local/opt/vncdotool-venv`) et `adb` (platform-tools 37.0.3, `~/.local/opt/platform-tools`). Avec `vncdo` : `capture`, `move x y`, `click 1`, `type "texte"`, `key cmd-space`. Le clavier du Mac est en AZERTY : vérifier la saisie dès le début et, si elle déforme le texte, coller par le presse-papiers ou laisser Michel taper.

Barre d'état propre sur le Pixel (mode démo d'Android), à retirer à la fin :

```bash
adb shell settings put global sysui_demo_allowed 1
adb shell am broadcast -a com.android.systemui.demo -e command enter
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0930
adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false
adb shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4
adb shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false
```

Captures du Pixel : `adb exec-out screencap -p > ecran.png` ; position des éléments : `adb shell uiautomator dump /sdcard/ui.xml && adb pull /sdcard/ui.xml`.

## 3. Serveurs de l'instance LINAGORA

Relevés le 2026-11-28 par le DNS public et des connexions TLS :

| Service | Serveur | Port, sécurité |
|---|---|---|
| IMAP | `imap.linagora.com` | 993, SSL/TLS |
| SMTP | `smtp.linagora.com` | 587, STARTTLS |
| CalDAV, CardDAV | `dav.linagora.com` (SRV `_caldavs`, `_carddavs` ; `/.well-known/caldav` › `/calendars`, `/.well-known/carddav` › `/addressbooks`) | 443, HTTPS |

Pas de configuration automatique de la messagerie (ni SRV IMAP, ni autoconfig, ni ISPDB) : Thunderbird demandera la saisie manuelle.

## 4. Déroulé

Pour chaque logiciel : le français d'abord, puis l'anglais. Pour refaire en anglais les écrans d'ajout de compte, on supprime le compte, on change la langue, on recommence. Michel tape lui-même son mot de passe partout.

1. **Thunderbird** (profil « Twake Academy ») :
   1. menu d'ajout d'un compte existant ;
   2. formulaire nom, adresse, mot de passe ;
   3. configuration manuelle (serveurs ci-dessus) ;
   4. compte créé ;
   5. proposition de connecter agendas et carnets, si elle apparaît ;
   6. agenda réseau CalDAV, en ne cochant que l'agenda de démo ;
   7. carnet CardDAV, en ne cochant que le carnet de démo ;
   8. résultat : semaine du 30 novembre dans l'agenda, contacts de démo dans le carnet.
2. **Outlook classique** (profil « Twake Academy ») :
   1. Fichier › Ajouter un compte, Options avancées, configuration manuelle IMAP, serveurs, compte créé ;
   2. téléchargement de CalDav Synchronizer 4.7.1, extraction, `setup.exe`, installation « Just me », redémarrage d'Outlook ;
   3. onglet CalDav Synchronizer › Synchronization Profiles › Generic CalDAV/CardDAV, création du dossier d'agenda, DAV URL, Test or discover settings, synchronisation, agenda de démo visible ;
   4. même parcours pour le profil CardDAV et les contacts de démo.
3. **Simulateur iOS**, iPhone « Academy FR » puis « Academy EN » :
   1. Réglages › Apps › Calendrier › Comptes Calendrier › Ajouter un compte › Autre › Ajouter un compte CalDAV (`dav.linagora.com`, adresse e-mail, mot de passe tapé par Michel), Calendriers activé, Enregistrer ;
   2. app Calendrier avec le seul agenda de démo affiché ;
   3. Réglages › Apps › Contacts › Comptes Contacts › Ajouter un compte › Autre › Ajouter un compte CardDAV ;
   4. app Contacts avec les seuls contacts de démo.
4. **Pixel**, en français puis en anglais (langue du système dans Réglages › Système › Langues, ou `adb shell cmd locale set-app-locales <paquet> --locales en-US` pour une seule application) :
   1. **Twake Sync** : fiche Google Play, installation, autorisations, synchronisation périodique, ajout du compte, choix du seul carnet et du seul agenda de démo, synchronisation, résultat dans Contacts et Agenda ;
   2. **Twake Mail** : connexion ;
   3. **Twake Chat** : fiche Google Play, connexion, salon de démo ouvert (page `chat-sur-mobile`, et aperçu mobile de la page module Chat).

## 5. Confidentialité

- Chaque logiciel synchronise le vrai compte de Michel : ses vrais mails, agendas et contacts arrivent sur l'appareil. On ne capture que les écrans de configuration et les données de démo (dossier, agenda et carnet « Démo Academy »). Jamais la boîte de réception, jamais une liste d'agendas, de salons ou de contacts réels : recadrer ou masquer.
- La souris sort du cadre avant chaque capture. Chaque image est relue avant d'entrer dans le dépôt.
- Les rushes restent dans `studio/out/seances/` (jamais commités).

## 6. Fermer la séance

- Le mot de passe de Michel est enregistré dans chaque profil de test : leur suppression ci-dessous n'est pas facultative.
- Supprimer le profil Thunderbird « Twake Academy », le profil Outlook « Twake Academy » et les deux iPhone simulés (`xcrun simctl delete`). Sur le Pixel, demander à Michel s'il garde le compte Twake Sync.
- Pixel : `adb shell am broadcast -a com.android.systemui.demo -e command exit`, débogage USB coupé.
- Mac : retirer la clé de la séance (`sed -i '' '/athena-twake-academy-seance/d' ~/.ssh/authorized_keys`), Partage d'écran par VNC et Session à distance désactivés, tunnel fermé, autorisations « Enregistrement de l'écran » et « Accessibilité » de `sshd-keygen-wrapper` retirées si elles ont été accordées.
- Athena : `rm ~/.config/twake-academy-studio/mac-vnc.password`, `adb kill-server`.

## 7. Après la séance

Recadrer, encadrer la cible dans le style du studio, retirer les métadonnées (`npm run check:images`), placer les captures dans les pages FR et EN à la place des `[À COMPLÉTER : capture]`, puis `npm run check`, commit et déploiement.
