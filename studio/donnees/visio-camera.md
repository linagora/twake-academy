# Webcam factice de Twake Visio

La vidéo « Premiers pas avec Twake Visio » est filmée avec une webcam factice : Chromium lit une vidéo à la place
d'une caméra (`camera_factice` du scénario, options `--use-fake-device-for-media-stream`,
`--use-fake-ui-for-media-stream`, `--use-file-for-fake-video-capture`). Demande de Michel le 2026-11-21 : une vidéo
de webcam fictive trouvée sur un site comme Pexels.

- Source : Pexels, vidéo n° 5941020 « Casual businesswoman looking at camera and talking »
  (https://www.pexels.com/video/casual-businesswoman-looking-at-camera-and-talking-5941020/), licence Pexels
  (utilisation libre et gratuite, sans attribution obligatoire).
- Le fichier converti n'est pas versionné (`studio/out/camera/webcam-visio.mjpeg`, dossier ignoré par Git). Pour le recréer :

```bash
curl -L -o /tmp/5941020.mp4 https://www.pexels.com/download/video/5941020/
ffmpeg -i /tmp/5941020.mp4 -t 30 -an -vf "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=15" \
  -q:v 5 -f mjpeg studio/out/camera/webcam-visio.mjpeg
```

Visio suit sa propre langue (paramètres d'une réunion › Général › Langue de l'application), pas celle du compte Twake :
avant la prise anglaise, la passer en anglais ; après, la remettre en français.

## Compte de démo

Rien à créer dans le compte : la même webcam factice sert. Le 2026-11-28, Twake Visio s'affiche en anglais sur le compte
de démo (sa propre langue, page d'accueil « Create a meeting ») : la passer en français avant une prise française.
